from datetime import datetime, timedelta, timezone
import random

from pydantic import BaseModel, EmailStr, Field
from fastapi import APIRouter, HTTPException, Request
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from bson import ObjectId

from models import UserSignup, UserLogin
from utils.jwt_handler import create_access_token
from config import settings
from limiter import limiter
from utils.email_service import send_email

router = APIRouter(prefix="/auth", tags=["auth"])
pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str = Field(pattern=r"^\d{6}$")
    new_password: str = Field(min_length=6, max_length=72)


class SendSignupOtpRequest(BaseModel):
    full_name: str
    email: EmailStr
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    password: str = Field(min_length=6, max_length=72)


class VerifySignupOtpRequest(BaseModel):
    email: EmailStr
    otp: str = Field(pattern=r"^\d{6}$")


def _user_name(user: dict) -> str:
    return str(user.get("name") or user.get("full_name") or "").strip()


def _user_response(user: dict) -> dict:
    email = str(user.get("email", "")).strip().lower()
    role = user.get("role") or ("admin" if settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL.lower() else "customer")
    return {
        "id": str(user["_id"]),
        "_id": str(user["_id"]),
        "email": email,
        "phone": user.get("phone", ""),
        "name": _user_name(user),
        "full_name": _user_name(user),
        "picture": user.get("picture", user.get("avatar", "")),
        "is_admin": role == "admin" or (bool(settings.ADMIN_EMAIL) and email == settings.ADMIN_EMAIL.lower()),
        "role": role,
    }


def _token_for(user: dict) -> str:
    data = _user_response(user)
    return create_access_token({"sub": data["id"], "email": data["email"], "role": data["role"]})


def _verify_existing_password(user: dict, password: str) -> bool:
    # Website accounts use password_hash; password is read only for legacy app-created accounts.
    stored_hash = user.get("password_hash") or user.get("password")
    if not stored_hash:
        return False
    try:
        return pwd.verify(password, stored_hash)
    except Exception:
        return False


def _website_user(name: str, email: str, phone: str, password_hash: str | None = None, provider: str = "email", picture: str = "") -> dict:
    now = datetime.now(timezone.utc)
    user = {
        "name": name.strip(),
        "email": email.strip().lower(),
        "phone": phone.strip(),
        "role": "admin" if settings.ADMIN_EMAIL and email.strip().lower() == settings.ADMIN_EMAIL.lower() else "customer",
        "provider": provider,
        "email_verified": provider == "google",
        "email_verified_at": now if provider == "google" else None,
        "phone_verified": False,
        "phone_verified_at": None,
        "marketing_opt_in": False,
        "created_at": now,
        "last_login": now,
    }
    if password_hash:
        user["password_hash"] = password_hash
    if picture:
        user["picture"] = picture
    return user


@router.post("/signup")
@limiter.limit("5/minute")
async def signup(request: Request, body: UserSignup):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email already registered")
    user = _website_user(body.full_name, email, body.phone, pwd.hash(body.password))
    result = await db.users.insert_one(user)
    user["_id"] = result.inserted_id
    send_email(email, "Welcome to Amma Home Foods", f"Hi {body.full_name},\n\nYour account has been created successfully.")
    return {"access_token": _token_for(user), "user": _user_response(user)}


@router.post("/login")
@limiter.limit("5/minute")
async def login(request: Request, body: UserLogin):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not _verify_existing_password(user, body.password):
        raise HTTPException(401, "Invalid credentials")
    if user.get("role") == "admin":
        raise HTTPException(403, "Administrator sign-in must use the website admin security verification.")

    if settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL.lower() and user.get("role") != "admin":
        await db.users.update_one({"_id": user["_id"]}, {"$set": {"role": "admin"}})
        user["role"] = "admin"

    await db.users.update_one({"_id": user["_id"]}, {"$set": {"last_login": datetime.now(timezone.utc)}})
    user = await db.users.find_one({"_id": user["_id"]})
    send_email(email, "Login Alert - Amma Home Foods", f"Hi {_user_name(user) or 'Customer'},\n\nYou logged in successfully.")
    return {"access_token": _token_for(user), "user": _user_response(user)}


@router.post("/google")
@limiter.limit("5/minute")
async def google_login(request: Request, body: dict):
    credential = body.get("credential") or body.get("id_token")
    if not credential or not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(400, "A verified Google ID token is required")
    try:
        info = id_token.verify_oauth2_token(credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID)
    except Exception:
        raise HTTPException(401, "Google token verification failed")
    if info.get("email_verified") is not True:
        raise HTTPException(401, "Google email is not verified")

    email = str(info.get("email", "")).strip().lower()
    if not email:
        raise HTTPException(400, "Google account email missing")

    user = await db.users.find_one({"email": email})
    if user and user.get("role") == "admin":
        raise HTTPException(403, "Administrator sign-in must use the website admin security verification.")
    now = datetime.now(timezone.utc)
    if not user:
        user = _website_user(
            str(info.get("name") or email.split("@")[0]),
            email,
            "",
            pwd.hash(random.randbytes(24).hex()),
            provider="google",
            picture=str(info.get("picture") or ""),
        )
        result = await db.users.insert_one(user)
        user["_id"] = result.inserted_id
    else:
        updates = {"last_login": now, "email_verified": True}
        if not user.get("provider"):
            updates["provider"] = "google"
        if info.get("picture") and not user.get("picture"):
            updates["picture"] = info["picture"]
        if settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL.lower():
            updates["role"] = "admin"
        await db.users.update_one({"_id": user["_id"]}, {"$set": updates})
        user.update(updates)

    return {"access_token": _token_for(user), "user": _user_response(user)}


@router.post("/send-signup-otp")
@limiter.limit("5/minute")
async def send_signup_otp(request: Request, body: SendSignupOtpRequest):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email already registered")
    otp = str(random.randint(100000, 999999))
    now = datetime.now(timezone.utc)
    await db.signup_otps.delete_many({"email": email})
    await db.signup_otps.insert_one({
        "name": body.full_name.strip(), "full_name": body.full_name.strip(),
        "email": email, "phone": body.phone,
        "password_hash": pwd.hash(body.password), "otp": otp,
        "expires_at": now + timedelta(minutes=10), "used": False, "created_at": now,
    })
    send_email(email, "Verify your Amma Home Foods account", f"Your signup OTP is {otp}. It expires in 10 minutes.")
    return {"message": "OTP sent to email"}


@router.post("/verify-signup-otp")
@limiter.limit("5/minute")
async def verify_signup_otp(request: Request, body: VerifySignupOtpRequest):
    email = body.email.lower()
    now = datetime.now(timezone.utc)
    record = await db.signup_otps.find_one({"email": email, "otp": body.otp, "used": False})
    if not record:
        raise HTTPException(400, "Invalid OTP")
    expires = record.get("expires_at")
    if not expires or (expires.replace(tzinfo=timezone.utc) if expires.tzinfo is None else expires) < now:
        raise HTTPException(400, "OTP expired")
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email already registered")

    user = _website_user(
        str(record.get("name") or record.get("full_name") or email.split("@")[0]),
        email,
        str(record.get("phone") or ""),
        str(record.get("password_hash") or record.get("password") or ""),
    )
    user["email_verified"] = True
    user["email_verified_at"] = now
    result = await db.users.insert_one(user)
    user["_id"] = result.inserted_id
    await db.signup_otps.update_one({"_id": record["_id"]}, {"$set": {"used": True, "used_at": now}})
    send_email(email, "Welcome to Amma Home Foods", "Your account has been verified successfully.")
    return {"message": "Account verified and created", "access_token": _token_for(user), "user": _user_response(user)}


@router.post("/forgot-password")
@limiter.limit("5/minute")
async def forgot_password(request: Request, body: ForgotPasswordRequest):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(404, "Email not registered")
    otp = str(random.randint(100000, 999999))
    now = datetime.now(timezone.utc)
    await db.password_otps.delete_many({"email": email})
    await db.password_otps.insert_one({"email": email, "otp": otp, "expires_at": now + timedelta(minutes=10), "used": False, "created_at": now})
    send_email(email, "Password Reset OTP - Amma Home Foods", f"Your password reset OTP is {otp}. It expires in 10 minutes.")
    return {"message": "Password reset OTP sent"}


@router.post("/reset-password")
@limiter.limit("5/minute")
async def reset_password(request: Request, body: ResetPasswordRequest):
    email = body.email.lower()
    now = datetime.now(timezone.utc)
    record = await db.password_otps.find_one({"email": email, "otp": body.otp, "used": False})
    if not record:
        raise HTTPException(400, "Invalid OTP")
    expires = record.get("expires_at")
    if not expires or (expires.replace(tzinfo=timezone.utc) if expires.tzinfo is None else expires) < now:
        raise HTTPException(400, "OTP expired")
    result = await db.users.update_one({"email": email}, {"$set": {"password_hash": pwd.hash(body.new_password), "provider": "email"}})
    if not result.matched_count:
        raise HTTPException(404, "Account not found")
    await db.password_otps.update_one({"_id": record["_id"]}, {"$set": {"used": True, "used_at": now}})
    send_email(email, "Password changed - Amma Home Foods", "Your password has been changed successfully.")
    return {"message": "Password updated successfully"}

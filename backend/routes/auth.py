from datetime import datetime, timedelta, timezone
import random
from pydantic import BaseModel, EmailStr, Field
from fastapi import APIRouter, HTTPException, Request
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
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


def _user_response(user: dict) -> dict:
    email = str(user.get("email", "")).lower()
    role = user.get("role") or ("admin" if settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL else "customer")
    return {
        "id": str(user["_id"]),
        "email": email,
        "phone": user.get("phone", ""),
        "full_name": user.get("full_name", ""),
        "picture": user.get("picture", ""),
        "is_admin": role == "admin" or (settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL),
        "role": role,
    }


def _token_for(user: dict) -> str:
    data = _user_response(user)
    return create_access_token({"sub": data["id"], "email": data["email"], "role": data["role"]})


@router.post("/signup")
@limiter.limit("5/minute")
async def signup(request: Request, body: UserSignup):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email already registered")
    role = "admin" if settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL else "customer"
    user = {
        "full_name": body.full_name.strip(), "email": email, "phone": body.phone,
        "password": pwd.hash(body.password), "is_verified": True, "role": role,
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.users.insert_one(user); user["_id"] = result.inserted_id
    send_email(email, "Welcome to Amma Home Foods", f"Hi {body.full_name},\n\nYour account has been created successfully.")
    return {"access_token": _token_for(user), "user": _user_response(user)}


@router.post("/login")
@limiter.limit("5/minute")
async def login(request: Request, body: UserLogin):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not user.get("password") or not pwd.verify(body.password, user["password"]):
        raise HTTPException(401, "Invalid credentials")
    if user.get("role") != "admin" and settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL:
        await db.users.update_one({"_id": user["_id"]}, {"$set": {"role": "admin"}})
        user["role"] = "admin"
    send_email(email, "Login Alert - Amma Home Foods", f"Hi {user.get('full_name', 'User')},\n\nYou logged in successfully.")
    return {"access_token": _token_for(user), "user": _user_response(user)}


@router.post("/google")
@limiter.limit("5/minute")
async def google_login(request: Request, body: dict):
    credential = body.get("credential") or body.get("id_token")
    if not credential or not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(400, "A verified Google ID token is required")
    try:
        info = id_token.verify_oauth2_token(credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID)
    except Exception as exc:
        print("Google verification error:", exc)
        raise HTTPException(401, "Google token verification failed")
    if not info.get("email_verified"):
        raise HTTPException(401, "Google email is not verified")
    email = str(info.get("email", "")).lower()
    if not email:
        raise HTTPException(400, "Google account email missing")
    user = await db.users.find_one({"email": email})
    role = "admin" if settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL else "customer"
    if not user:
        user = {
            "email": email, "full_name": info.get("name") or email.split("@")[0], "phone": "",
            "password": "", "google": True, "picture": info.get("picture", ""),
            "is_verified": True, "role": role, "created_at": datetime.now(timezone.utc),
        }
        result = await db.users.insert_one(user); user["_id"] = result.inserted_id
    else:
        updates = {"google": True, "is_verified": True}
        if role == "admin": updates["role"] = "admin"
        if info.get("picture"): updates["picture"] = info["picture"]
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
        "full_name": body.full_name.strip(), "email": email, "phone": body.phone,
        "password": pwd.hash(body.password), "otp": otp,
        "expires_at": now + timedelta(minutes=10), "used": False, "created_at": now,
    })
    send_email(email, "Verify your Amma Home Foods account", f"Your signup OTP is {otp}. It expires in 10 minutes.")
    return {"message": "OTP sent to email"}


@router.post("/verify-signup-otp")
@limiter.limit("5/minute")
async def verify_signup_otp(request: Request, body: VerifySignupOtpRequest):
    email = body.email.lower(); now = datetime.now(timezone.utc)
    record = await db.signup_otps.find_one({"email": email, "otp": body.otp, "used": False})
    if not record: raise HTTPException(400, "Invalid OTP")
    if record["expires_at"] < now: raise HTTPException(400, "OTP expired")
    if await db.users.find_one({"email": email}): raise HTTPException(400, "Email already registered")
    role = "admin" if settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL else "customer"
    user = {"full_name": record["full_name"], "email": email, "phone": record["phone"], "password": record["password"], "is_verified": True, "role": role, "created_at": now}
    result = await db.users.insert_one(user); user["_id"] = result.inserted_id
    await db.signup_otps.update_one({"_id": record["_id"]}, {"$set": {"used": True}})
    send_email(email, "Welcome to Amma Home Foods", "Your account has been verified successfully.")
    return {"message": "Account verified and created", "access_token": _token_for(user), "user": _user_response(user)}


@router.post("/forgot-password")
@limiter.limit("5/minute")
async def forgot_password(request: Request, body: ForgotPasswordRequest):
    email = body.email.lower(); user = await db.users.find_one({"email": email})
    if not user: raise HTTPException(404, "Email not registered")
    otp = str(random.randint(100000, 999999)); now = datetime.now(timezone.utc)
    await db.password_otps.delete_many({"email": email})
    await db.password_otps.insert_one({"email": email, "otp": otp, "expires_at": now + timedelta(minutes=10), "used": False, "created_at": now})
    send_email(email, "Password Reset OTP - Amma Home Foods", f"Your password reset OTP is {otp}. It expires in 10 minutes.")
    return {"message": "Password reset OTP sent"}


@router.post("/reset-password")
@limiter.limit("5/minute")
async def reset_password(request: Request, body: ResetPasswordRequest):
    email = body.email.lower(); now = datetime.now(timezone.utc)
    record = await db.password_otps.find_one({"email": email, "otp": body.otp, "used": False})
    if not record: raise HTTPException(400, "Invalid OTP")
    if record["expires_at"] < now: raise HTTPException(400, "OTP expired")
    await db.users.update_one({"email": email}, {"$set": {"password": pwd.hash(body.new_password)}})
    await db.password_otps.update_one({"_id": record["_id"]}, {"$set": {"used": True}})
    send_email(email, "Password changed - Amma Home Foods", "Your password has been changed successfully.")
    return {"message": "Password updated successfully"}

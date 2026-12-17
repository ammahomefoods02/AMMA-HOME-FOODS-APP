from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import uuid
import secrets
import re
from pydantic import BaseModel, EmailStr, Field
from bson import ObjectId
from fastapi import APIRouter, HTTPException, Request, Header, Depends
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ReturnDocument
from passlib.context import CryptContext
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from models import UserSignup, UserLogin
from utils.jwt_handler import create_access_token, decode_access_token
from config import settings
from limiter import limiter
from middleware.auth_middleware import get_current_user
from utils.email_service import send_email

router = APIRouter(prefix="/auth", tags=["auth"])
pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")
db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str = Field(pattern=r"^\d{6}$")
    new_password: str = Field(min_length=8, max_length=72)


class SendSignupOtpRequest(BaseModel):
    full_name: str
    email: EmailStr
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    password: str = Field(min_length=8, max_length=72)


class VerifySignupOtpRequest(BaseModel):
    email: EmailStr
    otp: str = Field(pattern=r"^\d{6}$")

class UpdatePhoneRequest(BaseModel):
    phone: str = Field(pattern=r"^[6-9]\d{9}$")


def _otp_digest(email: str, otp: str) -> str:
    secret = str(settings.SECRET_KEY or "")
    if len(secret) < 32:
        raise RuntimeError("SECRET_KEY must be at least 32 characters to protect OTPs")
    return hmac.new(secret.encode(), f"{email.lower()}:{otp}".encode(), hashlib.sha256).hexdigest()


def _user_response(user: dict) -> dict:
    email = str(user.get("email", "")).strip().lower()
    role = str(user.get("role") or "customer").strip().lower()
    return {
        "id": str(user["_id"]),
        "email": email,
        "phone": user.get("phone", ""),
        "full_name": user.get("full_name") or user.get("name") or "",
        "picture": user.get("picture", ""),
        "is_admin": role == "admin",
        "role": role,
    }


def _require_customer(user: dict) -> None:
    role = str(user.get("role") or "customer").strip().lower()
    email = str(user.get("email") or "").strip().lower()
    admin_email = str(settings.ADMIN_EMAIL or "").strip().lower()
    if (
        role == "admin"
        or user.get("is_admin") is True
        or (admin_email and email == admin_email)
    ):
        raise HTTPException(
            status_code=403,
            detail="Admin accounts must use the website admin login with 2FA.",
        )


def _token_for(user: dict) -> str:
    data = _user_response(user)
    return create_access_token({
        "sub": data["id"],
        "email": data["email"],
        "role": data["role"],
        "jti": uuid.uuid4().hex,
    })


@router.put("/phone")
async def update_customer_phone(
    body: UpdatePhoneRequest,
    user: dict = Depends(get_current_user),
):
    account_id = str(user.get("sub") or "").strip()
    if not account_id:
        raise HTTPException(401, "Invalid account identity")
    result = await db.users.update_one(
        {"_id": ObjectId(account_id)},
        {"$set": {"phone": body.phone}},
    )
    if result.matched_count == 0:
        raise HTTPException(404, "Customer account not found")
    return {"phone": body.phone}


@router.get("/me")
async def current_customer_profile(user: dict = Depends(get_current_user)):
    """Return the authenticated customer's current MongoDB profile."""
    account_id = str(user.get("sub") or "").strip()
    if not account_id:
        raise HTTPException(401, "Invalid account identity")
    account = await db.users.find_one({"_id": ObjectId(account_id)})
    if not account:
        raise HTTPException(404, "Customer account not found")
    _require_customer(account)
    return _user_response(account)


@router.post("/logout")
async def logout(authorization: str | None = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        return {"message": "Signed out"}

    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = decode_access_token(token)
    except Exception:
        return {"message": "Signed out"}

    token_id = str(payload.get("jti") or "").strip()
    expires_at = payload.get("exp")
    if token_id and expires_at:
        from datetime import datetime, timezone

        await db.revoked_tokens.create_index("expires_at", expireAfterSeconds=0)
        await db.revoked_tokens.update_one(
            {"jti": token_id},
            {
                "$setOnInsert": {
                    "jti": token_id,
                    "expires_at": datetime.fromtimestamp(int(expires_at), timezone.utc),
                    "created_at": datetime.now(timezone.utc),
                }
            },
            upsert=True,
        )
    return {"message": "Signed out"}


@router.post("/signup", include_in_schema=False)
@limiter.limit("5/minute")
async def signup(request: Request, body: UserSignup):
    raise HTTPException(410, "Direct signup is disabled. Verify your email using /auth/send-signup-otp and /auth/verify-signup-otp.")


@router.post("/login")
@limiter.limit("5/minute")
async def login(request: Request, body: UserLogin):
    email = body.email.lower()
    user = await db.users.find_one({"email": email}) or await db.users.find_one(
        {"email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}}
    )
    stored_hash = (user or {}).get("password_hash") or (user or {}).get("password")
    if not user or not stored_hash:
        raise HTTPException(401, "Invalid credentials")
    try:
        valid_password = pwd.verify(body.password, stored_hash)
    except Exception:
        valid_password = False
    if not valid_password:
        raise HTTPException(401, "Invalid credentials")

    _require_customer(user)
    display_name = user.get("name") or user.get("full_name") or "User"
    send_email(email, "Login Alert - Amma Home Foods", f"Hi {display_name},\n\nYou logged in successfully.")
    return {"access_token": _token_for(user), "user": _user_response(user)}


@router.post("/google")
@limiter.limit("5/minute")
async def google_login(request: Request, body: dict):
    credential = body.get("credential") or body.get("id_token")
    allowed_client_ids = set(settings.GOOGLE_CLIENT_IDS or [])
    if settings.GOOGLE_CLIENT_ID:
        allowed_client_ids.add(settings.GOOGLE_CLIENT_ID.strip())

    if not credential or not allowed_client_ids:
        raise HTTPException(400, "Google Sign-In is not configured")

    try:
        # Verify signature, issuer and expiry first. Audience is then checked
        # against the explicit server-side allow-list (web and/or Android IDs).
        info = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            audience=None,
        )
        raw_audience = info.get("aud")
        audiences = (
            set(raw_audience)
            if isinstance(raw_audience, list)
            else {str(raw_audience or "")}
        )
        if not audiences.intersection(allowed_client_ids):
            raise ValueError("Unapproved Google OAuth audience")

        authorized_party = str(info.get("azp") or "").strip()
        if authorized_party and authorized_party not in allowed_client_ids:
            raise ValueError("Unapproved Google authorized party")
        if len(audiences) > 1 and authorized_party not in allowed_client_ids:
            raise ValueError("Google token is missing an approved authorized party")
    except Exception as exc:
        print("Google verification error:", type(exc).__name__)
        raise HTTPException(401, "Google token verification failed")
    if not info.get("email_verified"):
        raise HTTPException(401, "Google email is not verified")
    email = str(info.get("email", "")).strip().lower()
    if not email:
        raise HTTPException(400, "Google account email missing")
    user = await db.users.find_one({"email": email}) or await db.users.find_one(
        {"email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}}
    )
    if user:
        _require_customer(user)
        updates = {"google": True, "is_verified": True, "email_verified": True}
        if info.get("picture"):
            updates["picture"] = info["picture"]
        if not user.get("name") and info.get("name"):
            updates["name"] = info["name"]
        await db.users.update_one({"_id": user["_id"]}, {"$set": updates})
        user.update(updates)
    else:
        display_name = info.get("name") or email.split("@")[0]
        random_hash = pwd.hash(secrets.token_urlsafe(32))
        user = {
            "email": email,
            "name": display_name,
            "full_name": display_name,
            "phone": "",
            "password_hash": random_hash,
            "password": "",
            "provider": "google",
            "google": True,
            "picture": info.get("picture", ""),
            "is_verified": True,
            "email_verified": True,
            "role": "customer",
            "created_at": datetime.now(timezone.utc),
        }
        result = await db.users.insert_one(user)
        user["_id"] = result.inserted_id
    return {"access_token": _token_for(user), "user": _user_response(user)}


@router.post("/send-signup-otp")
@limiter.limit("5/minute")
async def send_signup_otp(request: Request, body: SendSignupOtpRequest):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email already registered")
    otp = f"{secrets.randbelow(1_000_000):06d}"
    now = datetime.now(timezone.utc)
    await db.signup_otps.delete_many({"email": email})
    await db.signup_otps.insert_one({
        "full_name": body.full_name.strip(), "email": email, "phone": body.phone,
        "password": pwd.hash(body.password), "otp_hash": _otp_digest(email, otp), "attempts": 0,
        "expires_at": now + timedelta(minutes=10), "used": False, "created_at": now,
    })
    send_email(email, "Verify your Amma Home Foods account", f"Your signup OTP is {otp}. It expires in 10 minutes.")
    return {"message": "OTP sent to email"}


@router.post("/verify-signup-otp")
@limiter.limit("5/minute")
async def verify_signup_otp(request: Request, body: VerifySignupOtpRequest):
    email = body.email.lower(); now = datetime.now(timezone.utc)
    record = await db.signup_otps.find_one({"email": email, "used": False, "expires_at": {"$gt": now}})
    if not record:
        raise HTTPException(400, "Invalid or expired OTP")
    attempt = await db.signup_otps.find_one_and_update(
        {"_id": record["_id"], "used": False, "expires_at": {"$gt": now}, "attempts": {"$lt": 5}},
        {"$inc": {"attempts": 1}},
        return_document=ReturnDocument.AFTER,
    )
    if not attempt:
        raise HTTPException(429, "Too many incorrect OTP attempts. Request a new code.")
    if not hmac.compare_digest(str(attempt.get("otp_hash", "")), _otp_digest(email, body.otp)):
        raise HTTPException(400, "Invalid or expired OTP")
    consumed = await db.signup_otps.find_one_and_update(
        {"_id": record["_id"], "used": False, "expires_at": {"$gt": now}, "otp_hash": _otp_digest(email, body.otp)},
        {"$set": {"used": True, "consumed_at": now}},
    )
    if not consumed:
        raise HTTPException(400, "OTP already used or expired")
    if await db.users.find_one({"email": email}): raise HTTPException(400, "Email already registered")
    user = {
        "name": record["full_name"],
        "full_name": record["full_name"],
        "email": email,
        "phone": record["phone"],
        "password_hash": record["password"],
        "password": record["password"],
        "provider": "email",
        "is_verified": True,
        "email_verified": True,
        "role": "customer",
        "created_at": now,
    }
    result = await db.users.insert_one(user); user["_id"] = result.inserted_id
    send_email(email, "Welcome to Amma Home Foods", "Your account has been verified successfully.")
    return {"message": "Account verified and created", "access_token": _token_for(user), "user": _user_response(user)}


@router.post("/forgot-password")
@limiter.limit("5/minute")
async def forgot_password(request: Request, body: ForgotPasswordRequest):
    email = body.email.strip().lower(); user = await db.users.find_one({"email": email})
    if not user: raise HTTPException(404, "Email not registered")
    _require_customer(user)
    otp = f"{secrets.randbelow(1_000_000):06d}"; now = datetime.now(timezone.utc)
    await db.password_otps.delete_many({"email": email})
    await db.password_otps.insert_one({"email": email, "otp_hash": _otp_digest(email, otp), "attempts": 0, "expires_at": now + timedelta(minutes=10), "used": False, "created_at": now})
    send_email(email, "Password Reset OTP - Amma Home Foods", f"Your password reset OTP is {otp}. It expires in 10 minutes.")
    return {"message": "Password reset OTP sent"}


@router.post("/reset-password")
@limiter.limit("5/minute")
async def reset_password(request: Request, body: ResetPasswordRequest):
    email = body.email.lower(); now = datetime.now(timezone.utc)
    record = await db.password_otps.find_one({"email": email, "used": False, "expires_at": {"$gt": now}})
    if not record:
        raise HTTPException(400, "Invalid or expired OTP")
    attempt = await db.password_otps.find_one_and_update(
        {"_id": record["_id"], "used": False, "expires_at": {"$gt": now}, "attempts": {"$lt": 5}},
        {"$inc": {"attempts": 1}},
        return_document=ReturnDocument.AFTER,
    )
    if not attempt:
        raise HTTPException(429, "Too many incorrect OTP attempts. Request a new code.")
    if not hmac.compare_digest(str(attempt.get("otp_hash", "")), _otp_digest(email, body.otp)):
        raise HTTPException(400, "Invalid or expired OTP")
    consumed = await db.password_otps.find_one_and_update(
        {"_id": record["_id"], "used": False, "expires_at": {"$gt": now}, "otp_hash": _otp_digest(email, body.otp)},
        {"$set": {"used": True, "consumed_at": now}},
    )
    if not consumed:
        raise HTTPException(400, "OTP already used or expired")
    account = await db.users.find_one({"email": email})
    if not account:
        raise HTTPException(400, "Invalid password reset request")
    _require_customer(account)
    new_hash = pwd.hash(body.new_password)
    await db.users.update_one(
        {"email": email},
        {"$set": {"password_hash": new_hash, "password": new_hash}},
    )
    send_email(email, "Password changed - Amma Home Foods", "Your password has been changed successfully.")
    return {"message": "Password updated successfully"}

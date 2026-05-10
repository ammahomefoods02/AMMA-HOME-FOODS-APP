from pydantic import BaseModel, EmailStr
from datetime import datetime, timedelta
import random
import smtplib
import requests
from email.mime.text import MIMEText

from fastapi import APIRouter, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext

from models import UserSignup, UserLogin
from utils.jwt_handler import create_access_token
from config import settings


router = APIRouter(prefix="/auth", tags=["auth"])

pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")

client = AsyncIOMotorClient(settings.MONGODB_URL)
db = client[settings.DATABASE_NAME]


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str
    new_password: str


class SendSignupOtpRequest(BaseModel):
    full_name: str
    email: EmailStr
    phone: str
    password: str


class VerifySignupOtpRequest(BaseModel):
    email: EmailStr
    otp: str


def safe_send_email(msg: MIMEText) -> None:
    try:
        with smtplib.SMTP(
            settings.SMTP_SERVER,
            settings.SMTP_PORT,
            timeout=10,
        ) as server:
            server.starttls()
            server.login(settings.SMTP_EMAIL, settings.SMTP_PASS)
            server.send_message(msg)

        print("Email sent successfully")

    except Exception as e:
        print("SMTP skipped:", e)


def send_email(to_email: str, subject: str, body: str) -> None:
    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = to_email

    safe_send_email(msg)


def send_welcome_sms(phone: str, name: str) -> None:
    if not settings.MSG91_AUTH_KEY or not settings.MSG91_WELCOME_FLOW_ID:
        print("MSG91 not configured")
        return

    phone = phone.strip()

    if not phone.startswith("91"):
        phone = "91" + phone

    url = "https://api.msg91.com/api/v5/flow/"

    payload = {
        "flow_id": settings.MSG91_WELCOME_FLOW_ID,
        "sender": settings.MSG91_SENDER,
        "recipients": [
            {
                "mobiles": phone,
                "name": name,
            }
        ],
    }

    headers = {
        "authkey": settings.MSG91_AUTH_KEY,
        "Content-Type": "application/json",
    }

    try:
        res = requests.post(url, json=payload, headers=headers, timeout=10)
        print("MSG91 SMS:", res.status_code, res.text)
    except Exception as e:
        print("MSG91 skipped:", e)


@router.post("/signup")
async def signup(body: UserSignup):
    existing_user = await db.users.find_one({"email": body.email})

    if existing_user:
        raise HTTPException(400, "Email already registered")

    doc = {
        "full_name": body.full_name,
        "email": body.email,
        "phone": body.phone,
        "password": pwd.hash(body.password),
        "is_verified": True,
        "created_at": datetime.utcnow(),
    }

    res = await db.users.insert_one(doc)

    send_email(
        body.email,
        "Welcome to Amma Home Pickles 🎉",
        f"Hi {body.full_name},\n\n"
        "Welcome to Amma Home Pickles!\n\n"
        "Your account has been created successfully.\n\n"
        "- Amma Home Pickles Team",
    )

    token = create_access_token(
        {
            "sub": str(res.inserted_id),
            "email": body.email,
        }
    )

    return {
        "access_token": token,
        "user": {
            "id": str(res.inserted_id),
            "email": body.email,
            "phone": body.phone,
            "full_name": body.full_name,
            "is_admin": body.email == settings.ADMIN_EMAIL,
        },
    }


@router.post("/login")
async def login(body: UserLogin):
    user = await db.users.find_one({"email": body.email})

    if not user or not pwd.verify(body.password, user.get("password", "")):
        raise HTTPException(401, "Invalid credentials")

    token = create_access_token(
        {
            "sub": str(user["_id"]),
            "email": user["email"],
        }
    )

    send_email(
        user["email"],
        "Login Alert - Amma Home Pickles",
        f"Hi {user.get('full_name', 'User')},\n\n"
        "You logged into Amma Home Pickles successfully.\n\n"
        "If this wasn't you, please secure your account.",
    )

    return {
        "access_token": token,
        "user": {
            "id": str(user["_id"]),
            "email": user["email"],
            "full_name": user.get("full_name", ""),
            "phone": user.get("phone", ""),
            "is_admin": user["email"] == settings.ADMIN_EMAIL,
        },
    }


@router.post("/google")
async def google_login(body: dict):
    email = body.get("email")
    name = body.get("name", "")
    phone = body.get("phone", "")

    if not email:
        raise HTTPException(400, "email required")

    user = await db.users.find_one({"email": email})

    if not user:
        res = await db.users.insert_one(
            {
                "email": email,
                "full_name": name,
                "phone": phone,
                "password": "",
                "google": True,
                "is_verified": True,
                "created_at": datetime.utcnow(),
            }
        )

        uid = str(res.inserted_id)
        full_name = name

    else:
        uid = str(user["_id"])
        full_name = user.get("full_name", name)
        phone = user.get("phone", "")

    token = create_access_token(
        {
            "sub": uid,
            "email": email,
        }
    )

    send_email(
        email,
        "Google Login Alert - Amma Home Pickles",
        f"Hi {full_name or 'User'},\n\n"
        "You logged into Amma Home Pickles using Google successfully.",
    )

    return {
        "access_token": token,
        "user": {
            "id": uid,
            "email": email,
            "full_name": full_name,
            "phone": phone,
            "is_admin": email == settings.ADMIN_EMAIL,
        },
    }


@router.post("/send-signup-otp")
async def send_signup_otp(body: SendSignupOtpRequest):
    existing_user = await db.users.find_one({"email": body.email})

    if existing_user:
        raise HTTPException(400, "Email already registered")

    otp = str(random.randint(100000, 999999))
    expires_at = datetime.utcnow() + timedelta(minutes=10)

    await db.signup_otps.delete_many({"email": body.email})

    await db.signup_otps.insert_one(
        {
            "full_name": body.full_name,
            "email": body.email,
            "phone": body.phone,
            "password": pwd.hash(body.password),
            "otp": otp,
            "expires_at": expires_at,
            "used": False,
            "created_at": datetime.utcnow(),
        }
    )

    send_email(
        body.email,
        "Verify your Amma Home Foods Account",
        f"Your Amma Home Foods signup OTP is: {otp}\n\n"
        "This OTP expires in 10 minutes.",
    )

    return {"message": "OTP sent to email"}


@router.post("/verify-signup-otp")
async def verify_signup_otp(body: VerifySignupOtpRequest):
    record = await db.signup_otps.find_one(
        {
            "email": body.email,
            "otp": body.otp,
            "used": False,
        }
    )

    if not record:
        raise HTTPException(400, "Invalid OTP")

    if record["expires_at"] < datetime.utcnow():
        raise HTTPException(400, "OTP expired")

    existing_user = await db.users.find_one({"email": body.email})

    if existing_user:
        raise HTTPException(400, "Email already registered")

    user_doc = {
        "full_name": record["full_name"],
        "email": record["email"],
        "phone": record["phone"],
        "password": record["password"],
        "is_verified": True,
        "created_at": datetime.utcnow(),
    }

    res = await db.users.insert_one(user_doc)

    await db.signup_otps.update_one(
        {"_id": record["_id"]},
        {"$set": {"used": True}},
    )

    send_email(
        record["email"],
        "Welcome to Amma Home Pickles 🎉",
        f"Hi {record['full_name']},\n\n"
        "Your Amma Home Pickles account has been verified successfully.",
    )

    token = create_access_token(
        {
            "sub": str(res.inserted_id),
            "email": record["email"],
        }
    )

    return {
        "message": "Account verified and created",
        "access_token": token,
        "user": {
            "id": str(res.inserted_id),
            "email": record["email"],
            "phone": record["phone"],
            "full_name": record["full_name"],
            "is_admin": record["email"] == settings.ADMIN_EMAIL,
        },
    }


@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest):
    user = await db.users.find_one({"email": body.email})

    if not user:
        raise HTTPException(404, "Email not registered")

    otp = str(random.randint(100000, 999999))
    expires_at = datetime.utcnow() + timedelta(minutes=10)

    await db.password_otps.delete_many({"email": body.email})

    await db.password_otps.insert_one(
        {
            "email": body.email,
            "otp": otp,
            "expires_at": expires_at,
            "used": False,
            "created_at": datetime.utcnow(),
        }
    )

    send_email(
        body.email,
        "Password Reset OTP - Amma Home Pickles",
        f"Your Amma Home Pickles password reset OTP is: {otp}\n\n"
        "This OTP expires in 10 minutes.",
    )

    return {"message": "OTP sent to email"}


@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest):
    record = await db.password_otps.find_one(
        {
            "email": body.email,
            "otp": body.otp,
            "used": False,
        }
    )

    if not record:
        raise HTTPException(400, "Invalid OTP")

    if record["expires_at"] < datetime.utcnow():
        raise HTTPException(400, "OTP expired")

    await db.users.update_one(
        {"email": body.email},
        {"$set": {"password": pwd.hash(body.new_password)}},
    )

    await db.password_otps.update_one(
        {"_id": record["_id"]},
        {"$set": {"used": True}},
    )

    send_email(
        body.email,
        "Password Reset Successful - Amma Home Pickles",
        "Your Amma Home Pickles account password has been reset successfully.\n\n"
        "If this wasn't you, please contact support immediately.",
    )

    return {"message": "Password reset successful"}


@router.post("/logout")
async def logout(body: dict):
    email = body.get("email")
    name = body.get("name", "User")

    if email:
        send_email(
            email,
            "Logout Alert - Amma Home Pickles",
            f"Hi {name},\n\nYou logged out from Amma Home Pickles successfully.",
        )

    return {"message": "Logout successful"}
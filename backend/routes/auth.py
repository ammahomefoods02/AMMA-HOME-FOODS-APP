from pydantic import BaseModel, EmailStr
from datetime import datetime, timedelta
import random
import smtplib
from email.mime.text import MIMEText
from fastapi import APIRouter, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from bson import ObjectId
from models import UserSignup, UserLogin
from utils.jwt_handler import create_access_token
from config import settings
import requests

router = APIRouter(prefix="/auth", tags=["auth"])
pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")
client = AsyncIOMotorClient(settings.MONGODB_URL)
db = client[settings.DATABASE_NAME]

@router.post("/signup")
async def signup(body: UserSignup):
    if await db.users.find_one({"email": body.email}):
        raise HTTPException(400, "Email already registered")

    doc = {
        "full_name": body.full_name,
        "email": body.email,
        "phone": body.phone,
        "password": pwd.hash(body.password),
    }

    res = await db.users.insert_one(doc)

    msg = MIMEText(
        f"Hi {body.full_name},\n\nWelcome to Amma Home Pickles! 🎉\n\nYour account has been created successfully.\n\nWe're happy to have you with us.\n\n-Amma Home Pickles Team"
    )

    msg["Subject"] = "Welcome to Amma Home Pickles 🎉"
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = body.email

    with smtplib.SMTP(settings.SMTP_SERVER, settings.SMTP_PORT) as server:
        server.starttls()
        server.login(settings.SMTP_EMAIL, settings.SMTP_PASS)
        server.send_message(msg)

    token = create_access_token({
        "sub": str(res.inserted_id),
        "email": body.email
    })

    return {
        "access_token": token,
        "user": {
            "id": str(res.inserted_id),
            "email": body.email,
            "phone": body.phone,
            "full_name": body.full_name,
            "is_admin": body.email == settings.ADMIN_EMAIL
        }
    }
    
@router.post("/login")
async def login(body: UserLogin):
    u = await db.users.find_one({"email": body.email})

    if not u or not pwd.verify(body.password, u["password"]):
        raise HTTPException(401, "Invalid credentials")

    token = create_access_token({
        "sub": str(u["_id"]),
        "email": u["email"]
    })

    msg = MIMEText(
        f"Hi {u['full_name']},\n\nYou logged into Amma Home Pickles successfully.\n\nIf this wasn't you, please secure your account."
    )

    msg["Subject"] = "Login Alert - Amma Home Pickles"
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = u["email"]

    with smtplib.SMTP(settings.SMTP_SERVER, settings.SMTP_PORT) as server:
        server.starttls()
        server.login(settings.SMTP_EMAIL, settings.SMTP_PASS)
        server.send_message(msg)

    return {
        "access_token": token,
        "user": {
            "id": str(u["_id"]),
            "email": u["email"],
            "full_name": u["full_name"],
            "phone": u["phone"],
            "is_admin": u["email"] == settings.ADMIN_EMAIL
        }
    }

@router.post("/google")
async def google_login(body: dict):
    email = body.get("email")
    name = body.get("name", "")
    phone = body.get("phone", "")

    if not email:
        raise HTTPException(400, "email required")

    u = await db.users.find_one({"email": email})

    if not u:
        res = await db.users.insert_one({
            "email": email,
            "full_name": name,
            "phone": phone,
            "password": "",
            "google": True
        })

        uid = str(res.inserted_id)

    else:
        uid = str(u["_id"])
        phone = u.get("phone", "")

    token = create_access_token({
        "sub": uid,
        "email": email
    })

    msg = MIMEText(
        f"Hi {name},\n\nYou logged into Amma Home Pickles using Google successfully."
    )

    msg["Subject"] = "Google Login Alert - Amma Home Pickles"
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = email

    with smtplib.SMTP(settings.SMTP_SERVER, settings.SMTP_PORT) as server:
        server.starttls()
        server.login(settings.SMTP_EMAIL, settings.SMTP_PASS)
        server.send_message(msg)

    return {
        "access_token": token,
        "user": {
            "id": uid,
            "email": email,
            "full_name": name,
            "phone": phone,
            "is_admin": email == settings.ADMIN_EMAIL
        }
    }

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

def send_email_otp(to_email: str, otp: str):
    msg = MIMEText(f"Your Amma Home Pickles password reset OTP is: {otp}\n\nThis OTP expires in 10 minutes.")
    msg["Subject"] = "Password Reset OTP"
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = to_email

    with smtplib.SMTP(settings.SMTP_SERVER, settings.SMTP_PORT) as server:
        server.starttls()

        print("SMTP_EMAIL:", settings.SMTP_EMAIL)
        print("SMTP_PASS length:", len(settings.SMTP_PASS))

        server.login(settings.SMTP_EMAIL, settings.SMTP_PASS)
        server.send_message(msg)
        
def send_welcome_sms(phone: str, name: str):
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
                "name": name
            }
        ]
    }

    headers = {
        "authkey": settings.MSG91_AUTH_KEY,
        "Content-Type": "application/json"
    }

    res = requests.post(url, json=payload, headers=headers)
    print("MSG91 SMS:", res.status_code, res.text)

@router.post("/send-signup-otp")
async def send_signup_otp(body: SendSignupOtpRequest):
    if await db.users.find_one({"email": body.email}):
        raise HTTPException(400, "Email already registered")

    otp = str(random.randint(100000, 999999))
    expires_at = datetime.utcnow() + timedelta(minutes=10)

    await db.signup_otps.delete_many({"email": body.email})

    await db.signup_otps.insert_one({
        "full_name": body.full_name,
        "email": body.email,
        "phone": body.phone,
        "password": pwd.hash(body.password),
        "otp": otp,
        "expires_at": expires_at,
        "used": False
    })

    msg = MIMEText(f"Your Amma Home Foods signup OTP is: {otp}\n\nThis OTP expires in 10 minutes.")
    msg["Subject"] = "Verify your Amma Home Foods Account"
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = body.email

    with smtplib.SMTP(settings.SMTP_SERVER, settings.SMTP_PORT) as server:
        server.starttls()
        server.login(settings.SMTP_EMAIL, settings.SMTP_PASS)
        server.send_message(msg)

    return {"message": "OTP sent to email"}

@router.post("/verify-signup-otp")
async def verify_signup_otp(body: VerifySignupOtpRequest):
    record = await db.signup_otps.find_one({
        "email": body.email,
        "otp": body.otp,
        "used": False
    })

    if not record:
        raise HTTPException(400, "Invalid OTP")

    if record["expires_at"] < datetime.utcnow():
        raise HTTPException(400, "OTP expired")

    if await db.users.find_one({"email": body.email}):
        raise HTTPException(400, "Email already registered")

    user_doc = {
        "full_name": record["full_name"],
        "email": record["email"],
        "phone": record["phone"],
        "password": record["password"],
        "is_verified": True
    }

    await db.users.insert_one(user_doc)

    await db.signup_otps.update_one(
        {"_id": record["_id"]},
        {"$set": {"used": True}}
    )

    return {"message": "Account verified and created"}

@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest):
    user = await db.users.find_one({"email": body.email})
    if not user:
        raise HTTPException(404, "Email not registered")

    otp = str(random.randint(100000, 999999))
    expires_at = datetime.utcnow() + timedelta(minutes=10)

    await db.password_otps.insert_one({
        "email": body.email,
        "otp": otp,
        "expires_at": expires_at,
        "used": False
    })

    send_email_otp(body.email, otp)

    return {"message": "OTP sent to email"}

@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest):
    record = await db.password_otps.find_one({
        "email": body.email,
        "otp": body.otp,
        "used": False
    })

    if not record:
        raise HTTPException(400, "Invalid OTP")

    if record["expires_at"] < datetime.utcnow():
        raise HTTPException(400, "OTP expired")

    await db.users.update_one(
        {"email": body.email},
        {"$set": {"password": pwd.hash(body.new_password)}}
    )

    msg = MIMEText(
        "Your Amma Home Pickles account password has been reset successfully.\n\nIf this wasn't you, please contact support immediately."
    )
    msg["Subject"] = "Password Reset Successful"
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = body.email

    with smtplib.SMTP(settings.SMTP_SERVER, settings.SMTP_PORT) as server:
        server.starttls()
        server.login(settings.SMTP_EMAIL, settings.SMTP_PASS)
        server.send_message(msg)

    await db.password_otps.update_one(
        {"_id": record["_id"]},
        {"$set": {"used": True}}
    )

    return {"message": "Password reset successful"}

@router.post("/logout")
async def logout(body: dict):
    email = body.get("email")
    name = body.get("name", "User")

    msg = MIMEText(
        f"Hi {name},\n\nYou logged out from Amma Home Pickles successfully."
    )

    msg["Subject"] = "Logout Alert - Amma Home Pickles"
    msg["From"] = settings.SMTP_EMAIL
    msg["To"] = email

    with smtplib.SMTP(settings.SMTP_SERVER, settings.SMTP_PORT) as server:
        server.starttls()
        server.login(settings.SMTP_EMAIL, settings.SMTP_PASS)
        server.send_message(msg)

    return {"message": "Logout successful"}    
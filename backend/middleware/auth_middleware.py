from bson import ObjectId
from fastapi import Header, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient

from config import settings
from utils.jwt_handler import decode_access_token


db = AsyncIOMotorClient(settings.MONGODB_URL)[settings.DATABASE_NAME]


async def get_current_user(authorization: str | None = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing token")

    try:
        payload = decode_access_token(token)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    token_id = str(payload.get("jti") or "").strip()
    if token_id:
        try:
            revoked = await db.revoked_tokens.find_one({"jti": token_id})
        except Exception:
            raise HTTPException(status_code=503, detail="Session service temporarily unavailable")
        if revoked:
            raise HTTPException(status_code=401, detail="Session has been signed out")

    raw_user_id = str(payload.get("sub") or "").strip()
    if not ObjectId.is_valid(raw_user_id):
        raise HTTPException(status_code=401, detail="Invalid account identity")

    try:
        account = await db.users.find_one(
            {"_id": ObjectId(raw_user_id)},
            {
                "email": 1,
                "name": 1,
                "full_name": 1,
                "phone": 1,
                "role": 1,
                "is_admin": 1,
                "token_version": 1,
            },
        )
    except Exception:
        raise HTTPException(status_code=503, detail="Account service temporarily unavailable")

    if not account:
        raise HTTPException(status_code=401, detail="Account no longer exists")

    # Password reset increments the account version, invalidating every older JWT.
    from utils.session_version import token_version_matches
    if not token_version_matches(payload.get("token_version", 0), account.get("token_version", 0)):
        raise HTTPException(status_code=401, detail="Session has been invalidated. Please sign in again.")

    email = str(account.get("email") or payload.get("email") or "").strip().lower()
    role = str(account.get("role") or payload.get("role") or "customer").strip().lower()
    configured_admin_email = str(settings.ADMIN_EMAIL or "").strip().lower()

    if (
        role == "admin"
        or account.get("is_admin") is True
        or (configured_admin_email and email == configured_admin_email)
    ):
        raise HTTPException(
            status_code=403,
            detail="Admin accounts must use the website admin login with 2FA.",
        )

    # Use current MongoDB profile fields rather than stale client/JWT values.
    payload["sub"] = raw_user_id
    payload["email"] = email
    payload["role"] = role
    payload["name"] = account.get("name") or account.get("full_name") or ""
    payload["full_name"] = account.get("full_name") or account.get("name") or ""
    payload["phone"] = account.get("phone") or ""
    return payload

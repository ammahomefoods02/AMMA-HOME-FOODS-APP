from fastapi import Header, HTTPException, Depends
from utils.jwt_handler import decode_access_token
from config import settings

async def get_current_user(authorization: str | None = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Missing token")
    try:
        payload = decode_access_token(authorization.split(" ", 1)[1])
        return payload
    except Exception:
        raise HTTPException(401, "Invalid token")

async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("email") != settings.ADMIN_EMAIL:
        raise HTTPException(403, "Admin only")
    return user

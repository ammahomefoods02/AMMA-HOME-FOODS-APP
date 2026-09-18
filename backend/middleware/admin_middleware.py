from fastapi import Depends, HTTPException
from middleware.auth_middleware import get_current_user
from config import settings


async def get_admin_user(user: dict = Depends(get_current_user)):
    email = str(user.get("email", "")).strip().lower()
    role = str(user.get("role", "")).strip().lower()
    if role == "admin" or (settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL):
        return user
    raise HTTPException(status_code=403, detail="Admin access only")

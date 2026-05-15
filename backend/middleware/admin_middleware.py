from fastapi import Depends, HTTPException
from middleware.auth_middleware import get_current_user
from config import settings


async def get_admin_user(user: dict = Depends(get_current_user)):
    if user.get("email") != settings.ADMIN_EMAIL:
        raise HTTPException(status_code=403, detail="Admin access only")

    return user
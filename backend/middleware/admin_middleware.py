from fastapi import Depends, HTTPException
from middleware.auth_middleware import get_current_user
from config import settings


async def get_admin_user(user: dict = Depends(get_current_user)):
    # Authorization must come from the verified account role, never an email match.
    # The app's customer authentication flow must not bypass website admin verification.
    role = str(user.get("role", "")).strip().lower()
    if role == "admin":
        return user
    raise HTTPException(status_code=403, detail="Admin access only")

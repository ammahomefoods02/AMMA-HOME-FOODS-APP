from fastapi import Depends, HTTPException
from middleware.auth_middleware import get_current_user


async def get_admin_user(user: dict = Depends(get_current_user)):
    raise HTTPException(
        status_code=403,
        detail="Android admin access is temporarily disabled. Use the website admin login with 2FA.",
    )

from fastapi import Depends, Header, HTTPException
from utils.jwt_handler import decode_access_token


async def get_current_user(authorization: str | None = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing token")
    try:
        payload = decode_access_token(token)
        if not payload.get("sub"):
            raise ValueError("missing subject")
        return payload
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

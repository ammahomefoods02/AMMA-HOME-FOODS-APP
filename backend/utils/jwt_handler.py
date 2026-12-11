import jwt
from datetime import datetime, timedelta, timezone
from config import settings


def _signing_key() -> str:
    key = str(settings.SECRET_KEY or "")
    if len(key) < 32:
        raise RuntimeError("Render SECRET_KEY must be configured with at least 32 characters before app authentication can be used.")
    return key


def create_access_token(data: dict) -> str:
    payload = data.copy()
    payload["iat"] = datetime.now(timezone.utc)
    payload["exp"] = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(payload, _signing_key(), algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, _signing_key(), algorithms=[settings.ALGORITHM])

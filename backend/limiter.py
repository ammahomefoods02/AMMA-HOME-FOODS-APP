import os
from slowapi import Limiter
from slowapi.util import get_remote_address

# Shared across API replicas when REDIS_URL is configured. Memory fallback is single-instance only.
_storage_uri = os.getenv("REDIS_URL", "").strip() or "memory://"
limiter = Limiter(key_func=get_remote_address, storage_uri=_storage_uri, headers_enabled=True)

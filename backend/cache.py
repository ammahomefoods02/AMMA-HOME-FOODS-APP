"""Best-effort Redis cache for public, non-personal API data.
MongoDB remains the source of truth. Cache outages fall back to MongoDB.
"""
import logging
import os
from typing import Any
from bson import json_util

logger = logging.getLogger(__name__)
_client = None
_url = os.getenv("REDIS_URL", "").strip()
if _url:
    try:
        from redis.asyncio import Redis
        _client = Redis.from_url(
            _url, decode_responses=True, socket_connect_timeout=1,
            socket_timeout=1, health_check_interval=30,
        )
    except Exception as exc:
        logger.warning("Redis cache initialization failed: %s", type(exc).__name__)

async def get_cached_json(key: str):
    if _client is None:
        return None
    try:
        raw = await _client.get(key)
        return json_util.loads(raw) if raw else None
    except Exception as exc:
        logger.warning("Redis cache read failed: %s", type(exc).__name__)
        return None

async def set_cached_json(key: str, value: Any, ttl_seconds: int = 180) -> None:
    if _client is None:
        return
    try:
        ttl = max(15, min(int(ttl_seconds), 900))
        await _client.setex(key, ttl, json_util.dumps(value))
    except Exception as exc:
        logger.warning("Redis cache write failed: %s", type(exc).__name__)

async def invalidate_public_products() -> None:
    if _client is None:
        return
    try:
        keys = [key async for key in _client.scan_iter(match="ahf:app:products:*", count=100)]
        if keys:
            await _client.delete(*keys)
    except Exception as exc:
        logger.warning("Redis cache invalidation failed: %s", type(exc).__name__)

async def close_cache() -> None:
    if _client is not None:
        await _client.aclose()

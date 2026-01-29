import redis
import json
from typing import Optional, Any
from app.core.config import settings

redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)


def get_cache(key: str) -> Optional[Any]:
    """Get value from cache"""
    try:
        value = redis_client.get(key)
        if value:
            return json.loads(value)
    except Exception:
        return None
    return None


def set_cache(key: str, value: Any, ttl: int = settings.CACHE_TTL) -> bool:
    """Set value in cache with TTL"""
    try:
        redis_client.setex(key, ttl, json.dumps(value))
        return True
    except Exception:
        return False


def delete_cache(key: str) -> bool:
    """Delete key from cache"""
    try:
        redis_client.delete(key)
        return True
    except Exception:
        return False


def clear_cache_pattern(pattern: str) -> int:
    """Clear all keys matching pattern"""
    try:
        keys = redis_client.keys(pattern)
        if keys:
            return redis_client.delete(*keys)
    except Exception:
        return 0
    return 0

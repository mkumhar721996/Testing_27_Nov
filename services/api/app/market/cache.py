import time
from collections.abc import Callable
from typing import Any, Protocol

import redis

from app.config import settings


class Cache(Protocol):
    def get(self, key: str) -> str | None: ...

    def set(self, key: str, value: str, ttl: int | None) -> None:
        """Store value for ttl seconds; ttl=None keeps it with no expiry."""
        ...


class InMemoryCache:
    def __init__(self, now: Callable[[], float] = time.monotonic):
        self._now = now
        self._items: dict[str, tuple[str, float | None]] = {}

    def get(self, key: str) -> str | None:
        item = self._items.get(key)
        if item is None:
            return None
        value, expires_at = item
        if expires_at is not None and self._now() >= expires_at:
            del self._items[key]
            return None
        return value

    def set(self, key: str, value: str, ttl: int | None) -> None:
        self._items[key] = (value, None if ttl is None else self._now() + ttl)

    def expire_fresh(self) -> None:
        """Drop every key that has a TTL (test helper), keeping the no-expiry ones."""
        self._items = {k: v for k, v in self._items.items() if v[1] is None}


class RedisCache:
    """Redis-backed cache. An unreachable Redis reads as a miss: the page degrades, not fails."""

    def __init__(self, client: Any):
        self._client = client

    @classmethod
    def from_settings(cls) -> "RedisCache":
        return cls(redis.Redis.from_url(settings.redis_url, decode_responses=True))

    def get(self, key: str) -> str | None:
        try:
            return self._client.get(key)
        except (redis.RedisError, OSError):
            return None

    def set(self, key: str, value: str, ttl: int | None) -> None:
        try:
            self._client.set(key, value, ex=ttl)
        except (redis.RedisError, OSError):
            pass

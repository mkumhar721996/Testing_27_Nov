import time
from collections.abc import Callable
from typing import Any, Protocol

import redis

from app.config import settings


class Cache(Protocol):
    def get(self, key: str) -> str | None: ...

    def set(self, key: str, value: str, ttl: int | None) -> None:
        """Store value; ttl in seconds, or None to keep it until replaced."""
        ...


class InMemoryCache:
    def __init__(self, clock: Callable[[], float] = time.monotonic):
        self._clock = clock
        self._data: dict[str, tuple[str, float | None]] = {}

    def get(self, key: str) -> str | None:
        entry = self._data.get(key)
        if entry is None:
            return None
        value, expires_at = entry
        if expires_at is not None and self._clock() >= expires_at:
            del self._data[key]
            return None
        return value

    def set(self, key: str, value: str, ttl: int | None) -> None:
        self._data[key] = (value, None if ttl is None else self._clock() + ttl)

    def expire_fresh(self) -> None:
        """Drop every entry that has a ttl, keeping the no-expiry ones."""
        self._data = {k: v for k, v in self._data.items() if v[1] is None}


class RedisCache:
    def __init__(self, client: Any):
        self._client = client

    @classmethod
    def from_settings(cls) -> "RedisCache":
        return cls(redis.Redis.from_url(settings.redis_url, socket_timeout=2))

    # A Redis outage is a cache miss, so the page degrades instead of failing.
    def get(self, key: str) -> str | None:
        try:
            value = self._client.get(key)
        except redis.RedisError:
            return None
        return value.decode() if isinstance(value, bytes) else value

    def set(self, key: str, value: str, ttl: int | None) -> None:
        try:
            self._client.set(key, value, ex=ttl)
        except redis.RedisError:
            pass

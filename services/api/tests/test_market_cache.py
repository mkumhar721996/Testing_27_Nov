from app.market.cache import InMemoryCache, RedisCache


class FakeRedis:
    def __init__(self):
        self.store: dict[str, tuple[str, int | None]] = {}

    def get(self, name):
        item = self.store.get(name)
        return item[0] if item else None

    def set(self, name, value, ex=None):
        self.store[name] = (value, ex)


class TestMarketCache:
    def test_in_memory_returns_value_until_ttl(self):
        now = [100.0]
        cache = InMemoryCache(now=lambda: now[0])
        cache.set("k", "v", ttl=60)
        assert cache.get("k") == "v"
        now[0] = 160.0
        assert cache.get("k") is None

    def test_in_memory_without_ttl_never_expires(self):
        now = [0.0]
        cache = InMemoryCache(now=lambda: now[0])
        cache.set("last", "v", ttl=None)
        now[0] = 10**9
        assert cache.get("last") == "v"

    def test_in_memory_missing_key(self):
        assert InMemoryCache().get("nope") is None

    def test_in_memory_expire_fresh_keeps_ttl_less_keys(self):
        cache = InMemoryCache()
        cache.set("fresh", "a", ttl=60)
        cache.set("last", "b", ttl=None)
        cache.expire_fresh()
        assert cache.get("fresh") is None
        assert cache.get("last") == "b"

    def test_redis_sets_expiry_for_ttl_and_none_for_last_known(self):
        client = FakeRedis()
        cache = RedisCache(client)
        cache.set("quote:fresh:AAPL", "x", ttl=60)
        cache.set("quote:last:AAPL", "y", ttl=None)
        assert client.store["quote:fresh:AAPL"] == ("x", 60)
        assert client.store["quote:last:AAPL"] == ("y", None)
        assert cache.get("quote:last:AAPL") == "y"
        assert cache.get("missing") is None

    def test_redis_failure_reads_as_miss_and_write_is_ignored(self):
        class Broken:
            def get(self, name):
                raise OSError("down")

            def set(self, name, value, ex=None):
                raise OSError("down")

        cache = RedisCache(Broken())
        assert cache.get("k") is None
        cache.set("k", "v", ttl=1)

import redis

from app.market.cache import InMemoryCache, RedisCache


class FakeRedis:
    def __init__(self):
        self.data: dict[str, str] = {}
        self.ttls: dict[str, int | None] = {}

    def get(self, key):
        return self.data.get(key)

    def set(self, key, value, ex=None):
        self.data[key] = value
        self.ttls[key] = ex


class TestMarketCache:
    def test_in_memory_value_expires_after_ttl(self):
        now = [100.0]
        cache = InMemoryCache(clock=lambda: now[0])
        cache.set("k", "v", ttl=60)
        assert cache.get("k") == "v"
        now[0] += 61
        assert cache.get("k") is None

    def test_in_memory_value_without_ttl_never_expires(self):
        now = [100.0]
        cache = InMemoryCache(clock=lambda: now[0])
        cache.set("last", "v", ttl=None)
        now[0] += 10**9
        assert cache.get("last") == "v"

    def test_in_memory_expire_fresh_drops_only_ttl_entries(self):
        cache = InMemoryCache()
        cache.set("fresh", "a", ttl=60)
        cache.set("last", "b", ttl=None)
        cache.expire_fresh()
        assert cache.get("fresh") is None
        assert cache.get("last") == "b"

    def test_redis_cache_passes_ttl_as_expiry(self):
        client = FakeRedis()
        cache = RedisCache(client)
        cache.set("k", "v", ttl=60)
        assert client.ttls["k"] == 60
        assert cache.get("k") == "v"

    def test_redis_cache_last_known_has_no_expiry(self):
        client = FakeRedis()
        cache = RedisCache(client)
        cache.set("last", "v", ttl=None)
        assert client.ttls["last"] is None

    def test_redis_outage_behaves_as_a_miss_instead_of_raising(self):
        class Down:
            def get(self, key):
                raise redis.ConnectionError("down")

            def set(self, key, value, ex=None):
                raise redis.ConnectionError("down")

        cache = RedisCache(Down())
        cache.set("k", "v", ttl=60)
        assert cache.get("k") is None

    def test_redis_cache_decodes_bytes_and_misses_are_none(self):
        client = FakeRedis()
        client.data["k"] = b"v"
        cache = RedisCache(client)
        assert cache.get("k") == "v"
        assert cache.get("missing") is None

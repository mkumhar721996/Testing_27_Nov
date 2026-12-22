# comp_application_api

FastAPI service backed by PostgreSQL, managed with uv (Python 3.12).

- Run: `uv run uvicorn app.main:app --reload`
- Test: `uv run pytest`
- Build: `sh scripts/build.sh`

Configure the database with `DATABASE_URL`.

## Authentication settings

Every route except `/health` needs an Auth0 access token (`Authorization: Bearer`). Settings:

- `AUTH0_DOMAIN` (default empty): Auth0 tenant domain; empty means every token is rejected.
- `AUTH0_AUDIENCE` (default empty): expected token audience.
- `AUTH0_ROLES_CLAIM` (default `https://bnts.example/roles`): claim holding the user's role, one of `wfc_admin`, `fundraising_consultant`, `org_admin`, `org_staff`.

`GET /me` returns the signed-in user's `sub` and `role`.

## Market data settings

`GET /stocks/{symbol}/quote` and `GET /stocks/{symbol}/history?range=1D|1W|1M|1Y|5Y` need a token too.
A provider outage is still HTTP 200 (`freshness` is `stale` or `unavailable`); only an unknown symbol is 404.

- `REDIS_URL` (default `redis://localhost:6379/0`): cache for fresh quotes and the last known quote.
- `MARKET_DATA_PROVIDER` (default empty): `alpha_vantage`; empty means every price is `unavailable`.
- `MARKET_DATA_API_KEY` (default empty): the provider key, from the environment only.
- `MARKET_DATA_STALE_AFTER_MINUTES` (default 30): tolerance beyond the 15-minute delay before a quote is `stale`.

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

## Loading securities

`GET /securities/search?q=` and `GET /securities/{ticker}` read the `securities` table. Only NYSE and Nasdaq common stocks and ETFs are ever returned; other rows (OTC, preferred) may be stored but are filtered out in SQL. The table starts empty.

- Create it: `psql "$DATABASE_URL" -f migrations/001_securities.sql`
- Load a normalised CSV (`ticker,name,security_type,exchange`; types `common_stock|etf|preferred|other`, exchanges `NYSE|Nasdaq|OTC|other`): `PYTHONPATH=. uv run python scripts/load_securities.py securities.csv`. Re-running is safe (upsert on `ticker`); an unknown type or exchange is rejected with a non-zero exit.

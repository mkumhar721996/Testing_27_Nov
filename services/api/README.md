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

Stock search reads the `securities` table. Create it, then load a normalised CSV
(`ticker,name,security_type,exchange`; `security_type` is one of `common_stock`, `etf`, `preferred`,
`other`; `exchange` is one of `NYSE`, `Nasdaq`, `OTC`, `other`):

- `psql "$DATABASE_URL" -f migrations/001_securities.sql`
- `uv run python scripts/load_securities.py securities.csv`

The loader upserts on `ticker`, so it is safe to re-run, and rejects an unknown type or exchange.
All rows are stored; the API only returns NYSE/Nasdaq common stocks and ETFs. Search returns nothing
until a CSV is loaded.

`GET /securities/search?q=` and `GET /securities/{ticker}` need a signed-in user (any role).

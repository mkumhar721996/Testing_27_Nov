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
- `AUTH0_ROLES_CLAIM` (default `https://bnts.example/roles`): claim holding the user's role, one of the roles listed below.

The role is one of `wfc_admin`, `fundraising_consultant`, `org_admin`, `org_staff`, `provider` or `operations`.

## Database

Apply the schema with `uv run python scripts/migrate.py`. It runs `migrations/*.sql` in order and records each in `schema_migrations`, so running it again applies nothing twice. The contract tests in `tests/test_listings_contract.py` also run against PostgreSQL when `DATABASE_URL` is reachable.

`GET /me` returns the signed-in user's `sub` and `role`.

# comp_application_api

FastAPI service backed by PostgreSQL, managed with uv (Python 3.12).

- Run: `uv run uvicorn app.main:app --reload`
- Test: `uv run pytest`
- Build: `sh scripts/build.sh`

Configure the database with `DATABASE_URL`, then create the schema (idempotent, safe to re-run):
`uv run python -m app.migrate`. Run it before deploying the API and the web app.

The web app's provider profile page (`/providers/{id}`) reads `GET /providers/{provider_id}` through
`API_BASE_URL`, so that variable must point at this service.

## Authentication settings

Every route except `/health` and `GET /providers/{provider_id}` (a public, read-only profile) needs an Auth0 access token (`Authorization: Bearer`). Settings:

- `AUTH0_DOMAIN` (default empty): Auth0 tenant domain; empty means every token is rejected.
- `AUTH0_AUDIENCE` (default empty): expected token audience.
- `AUTH0_ROLES_CLAIM` (default `https://bnts.example/roles`): claim holding the user's role, one of `wfc_admin`, `fundraising_consultant`, `org_admin`, `org_staff`.

`GET /me` returns the signed-in user's `sub` and `role`.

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
- `AUTH0_ROLES_CLAIM` (default `https://bnts.example/roles`): claim holding the user's role, one of `wfc_admin`, `fundraising_consultant`, `org_admin`, `org_staff`, `end_user`, `agent`, `admin`. A token with several roles resolves to the first in that order, so the least privileged of `end_user`, `agent`, `admin` wins.

`GET /me` returns the signed-in user's `sub` and `role`.

## Policies, payments and customers (read-only)

Apply the schema with `psql "$DATABASE_URL" -f db/schema.sql` (idempotent).

- `GET /policies`, `GET /policies/{policy_id}`, `GET /payments`: an `end_user` sees their own, an `agent` the policies currently assigned to them (`policies.agent_sub`) and their payments, an `admin` everything. Other roles get 403. An end user with no policy gets 403 `No policy found for this account`; agents and admins never do.
- `GET /customers`: admin only.
- There are no write routes. Scoping is in the SQL, read on every request, so reassignment applies immediately.
- `tests/test_repository_pg.py` runs against a real database when `TEST_DATABASE_URL` is set.

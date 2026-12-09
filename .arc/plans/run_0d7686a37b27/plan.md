summary: |
  Add stock search for signed-in users. The Application API gains an authenticated `GET /securities/search?q=` that returns only NYSE/Nasdaq common stocks and ETFs (matched by ticker prefix or company-name substring) from a new `securities` table in PostgreSQL, plus `GET /securities/{ticker}` for the detail stub. The Web App gains a "Search stocks" page (`/stocks`) built from the approved design (search form, default / loading / results / empty / error states, result rows with exchange and type badges), a stub "Stock detail" page (`/stocks/[ticker]`) that opens from a result, and a signed-out view that shows no search field. Eligibility (exchange and security type) is enforced server-side in the query, so OTC stocks and preferred shares can never reach the client. Nothing in the repo yet provides sign-in, a session, a security master list or a data provider, so the plan adds the minimal seams for each (JWT validation in the API, a session seam in the web app, a loader for the `securities` table) and lists what only a person can settle as open questions.
scope:
  - description: |
      Load the design system into the web app once. Add imports of `../../design/tokens.css` and `../../design/prototype-utils.css` to `apps/web/src/app/globals.css` after `@import "tailwindcss";`. `prototype-utils.css` is where `.input`, `.btn`, `.btn-primary`, `.btn-secondary`, `.chip`, `.badge`, `.empty-state`, `.skeleton`, `.card`, `.alert-danger`, `.field`, `.page`, `.page-header`, `.page-body`, `.stack`, `.cluster` are defined (found by grep in apps/web/design); the app loads none of them today (globals.css is only the Tailwind import, apps/web/src/app/globals.css line 1, pulled in by layout.tsx).
    files:
      - apps/web/src/app/globals.css
    rationale: |
      The design's classes only exist in the design folder's stylesheets, so they must be imported once next to the tokens before any UI step uses them.
  - description: |
      API: `securities` table and loader. Add `services/api/migrations/001_securities.sql` creating `securities(id bigserial primary key, ticker text not null, name text not null, security_type text not null check (security_type in ('common_stock','etf','preferred','other')), exchange text not null check (exchange in ('NYSE','Nasdaq','OTC','other')), unique (ticker))` with indexes on `lower(ticker) text_pattern_ops` and `lower(name)`. Add `services/api/scripts/load_securities.py`, an idempotent upsert (`insert ... on conflict (ticker) do update`) from a normalised CSV (`ticker,name,security_type,exchange`) passed as an argument. All rows are stored, including OTC and preferred, so eligibility is a query rule, not a data-loading rule. `app/db.py` holds the psycopg connection helper built from `settings.database_url`.
    files:
      - services/api/migrations/001_securities.sql
      - services/api/scripts/load_securities.py
      - services/api/app/db.py
    rationale: |
      Only the Application API reads or writes PostgreSQL (ADR-0003). No provider is chosen, so the loader takes a file rather than calling a vendor.
  - description: |
      API: search and detail endpoints. Add `app/securities/models.py` (pydantic `Security` with `ticker`, `name`, `security_type: Literal["common_stock","etf"]`, `exchange: Literal["NYSE","Nasdaq"]`), `app/securities/repository.py` (a `SecurityRepository` Protocol with `search(query: str, limit: int) -> list[Security]` and `get(ticker: str) -> Security | None`, a `PostgresSecurityRepository` that applies the eligibility filter `exchange in ('NYSE','Nasdaq') and security_type in ('common_stock','etf')` in SQL, escapes `%`, `_` and `\` in the term, matches `lower(ticker) like term||'%' or lower(name) like '%'||term||'%'`, orders exact ticker, then ticker prefix, then name, then ticker, and limits to 25) and `app/routers/securities.py` with `GET /securities/search` (`q: str = Query(min_length=1, max_length=64)`, trimmed; a blank value after trimming is a 422) and `GET /securities/{ticker}` (404 when absent or ineligible). Register in `app/main.py` next to the existing `health` router. The repository is supplied through a FastAPI dependency `get_security_repository` so tests override it.
    files:
      - services/api/app/securities/__init__.py
      - services/api/app/securities/models.py
      - services/api/app/securities/repository.py
      - services/api/app/routers/securities.py
      - services/api/app/main.py
    rationale: |
      Search is the story's core behaviour (ACs 1, 2, 5, 6, 7 server side); the detail endpoint lets the stub detail page (AC 4) show the stock that was selected from the server's own record.
  - description: |
      API: authentication. Add `app/auth.py` with `get_current_user` (HTTP Bearer; validates an Auth0 RS256 JWT against the tenant JWKS, checking `iss`, `aud`, `exp`) and make the securities router depend on it, so an unauthenticated call is 401 (ADR-0005, ADR-0007). Add settings `auth0_domain: str = ""` and `auth0_audience: str = ""` to `app/config.py`; when unset every authenticated request is rejected (fail closed). Add dependency `pyjwt[crypto]`.
    files:
      - services/api/app/auth.py
      - services/api/app/config.py
      - services/api/pyproject.toml
      - services/api/README.md
    rationale: |
      ADR-0007 requires every API request to carry a valid JWT; this is the first endpoint, so the validator is introduced here. Token issuing and sign-in remain the Identity Provider's job and the App Shell epic.
  - description: |
      Web: typed API client and session seam. Add `src/lib/securities.ts` with `type Security = { ticker: string; name: string; securityType: "common_stock" | "etf"; exchange: "NYSE" | "Nasdaq" }`, `searchSecurities(q: string, token: string, signal?: AbortSignal): Promise<Security[]>` and `getSecurity(ticker: string, token: string): Promise<Security | null>` calling `${NEXT_PUBLIC_API_BASE_URL}/securities/...` with `Authorization: Bearer` (mapping the API's snake_case fields to camelCase). Add `src/lib/session.ts` exporting `useSession(): { status: "signed-in"; accessToken: string } | { status: "signed-out" }` as the single seam the App Shell epic replaces with the Auth0 session; until then it reads no session and returns signed-out. Document `NEXT_PUBLIC_API_BASE_URL` in `apps/web/README.md`.
    files:
      - apps/web/src/lib/securities.ts
      - apps/web/src/lib/session.ts
      - apps/web/README.md
    rationale: |
      All Web App reads go through the Application API (ADR-0002). The web app has no session today (read apps/web/src: only hero, page, layout and globals.css exist), so a seam keeps this story independent of the App Shell epic.
  - description: |
      Web: Stock search page. Add `src/app/stocks/page.tsx` (page template `table`: `.page`, `.page-header` with `<h1 class="page-title">Search stocks</h1>` and the muted line from the design, `.page-body stack`) rendering a client component `StockSearch` in `src/components/stock-search.tsx`, and the new `StockResultRow` in `src/components/stock-result-row.tsx` (no catalogue component covers it; the only existing one is `hero`). A full-width button grid `minmax(5rem,7rem) 1fr auto` with mono ticker, name, `.badge-primary` exchange and `.badge` type; hover `--color-surface-subtle`, focus ring `--focus-ring-width` in `--color-primary`; min height `--density-row-height`. Selecting a row navigates with `router.push(`/stocks/${ticker}`)`. States from the design: default (`.empty-state` "Search for a stock" with chips AAPL / Coca-Cola / SPY that run a search), loading (`role="status"` "Searching stocks…" with three `.skeleton` rows and `aria-busy`), results (count line "N stocks matched “term”", `.card-flush` list, caption about coverage), empty ("No stocks matched your search" with "Clear search"), error (`.alert-danger` "Search is unavailable right now." with "Try again", search text kept). Form is `role="search"` with label "Ticker or company name", `.input` type search, `.btn-primary` with the `search` glyph from `design/icons.svg` (`aria-hidden`). Signed-out: render the design's "Sign in to find stocks" `.empty-state` and no search form. Styling uses only tokens by name (`--space-1`, `--space-2`, `--density-row-height`, `--density-padding`, `--border-width`, `--color-border`, `--color-fg`, `--color-surface-subtle`, `--color-primary`, `--motion-duration-fast`, `--motion-easing-standard`, `--font-family-mono`, `--font-weight-semibold`, `--focus-ring-width`, `--focus-ring-offset`, `--control-height-md`); the design's own result-row, search-form and signed-out CSS is added to `globals.css` on those tokens.
    files:
      - apps/web/src/app/stocks/page.tsx
      - apps/web/src/components/stock-search.tsx
      - apps/web/src/components/stock-result-row.tsx
      - apps/web/src/app/globals.css
    rationale: |
      Builds the approved "Stock search" and "Signed out" screens (ACs 1, 3, 5, 7 in the UI; ACs 2 and 6 are guaranteed by the API and only the absence of such rows is checked in the UI).
  - description: |
      Web: Stock detail stub. Add `src/app/stocks/[ticker]/page.tsx` (page template `table`) with the design's "Back to search" ghost button (`search` glyph) linking to `/stocks`, `<h1 class="page-title">` company name, mono ticker, `.badge-primary` exchange and `.badge` type, and a `.card` holding the muted line "Delayed price and price chart load here." with two `.skeleton` rows. Loads the stock through `getSecurity`; shows a not-found `.empty-state` on null and the error `.alert-danger` on failure. Price and chart belong to STORY-042 and are not built here.
    files:
      - apps/web/src/app/stocks/[ticker]/page.tsx
    rationale: |
      AC 4 requires the detail page to open for the selected stock; the design draws it as a stub owned by STORY-042.
tests:
  - |
    AC1 (API, write first) in `services/api/tests/test_securities_search.py`, with `get_current_user` and `get_security_repository` overridden (in-memory repository):
    ```python
    def test_search_returns_listed_common_stock_and_etf(client):
        r = client.get("/securities/search", params={"q": "spy"})
        assert r.status_code == 200
        assert [s["ticker"] for s in r.json()] == ["SPY"]
        assert r.json()[0] == {"ticker": "SPY", "name": "SPDR S&P 500 ETF Trust",
                               "security_type": "etf", "exchange": "NYSE"}
    ```
    Minimal code: router, models, repository dependency. Narrow command: `(cd services/api && uv run --no-sync --offline pytest tests/test_securities_search.py)`.
  - |
    AC2 (API): OTC stocks never returned, using the in-memory repository's rule and a PostgreSQL-level assertion on the generated SQL.
    ```python
    def test_otc_stock_not_returned(client):
        assert client.get("/securities/search", params={"q": "TCEHY"}).json() == []
        assert client.get("/securities/search", params={"q": "Tencent"}).json() == []

    def test_postgres_repository_filters_in_sql():
        sql = PostgresSecurityRepository.SEARCH_SQL
        assert "exchange in ('NYSE', 'Nasdaq')" in sql
        assert "security_type in ('common_stock', 'etf')" in sql
    ```
  - |
    AC3 (web) in `apps/web/src/components/stock-search.test.tsx` and `src/app/page.test.tsx`: with `useSession` mocked to signed-out, no search field on `/stocks` or on the home page.
    ```tsx
    render(<StocksPage />);
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Ticker or company name")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sign in to find stocks" })).toBeInTheDocument();
    ```
    API side: `assert client_without_auth.get("/securities/search", params={"q": "aapl"}).status_code == 401` in `services/api/tests/test_securities_auth.py`, plus an invalid-signature token and a missing `auth0_domain` setting both giving 401.
  - |
    AC4 (web): selecting a result opens that stock's detail page. In `stock-search.test.tsx` with `next/navigation` `useRouter` mocked and `searchSecurities` resolving AAPL:
    ```tsx
    await user.type(screen.getByLabelText("Ticker or company name"), "AAPL{enter}");
    await user.click(await screen.findByRole("button", { name: /AAPL/ }));
    expect(push).toHaveBeenCalledWith("/stocks/AAPL");
    ```
    Detail page test `src/app/stocks/[ticker]/page.test.tsx`: with `getSecurity` resolving Apple Inc., `expect(screen.getByRole("heading", { name: "Apple Inc." })).toBeInTheDocument()` and `expect(screen.getByText("AAPL")).toBeInTheDocument()`; API test `assert client.get("/securities/AAPL").json()["name"] == "Apple Inc."` and `assert client.get("/securities/TCEHY").status_code == 404`.
  - |
    AC5 (API): match by ticker or by company name, case-insensitive.
    ```python
    def test_search_by_ticker_and_by_name(client):
        assert [s["ticker"] for s in client.get("/securities/search", params={"q": "aapl"}).json()][0] == "AAPL"
        assert "KO" in [s["ticker"] for s in client.get("/securities/search", params={"q": "coca-cola"}).json()]
    ```
    Also a ranking test (exact ticker first) and a wildcard-escape test (`q="%"` returns `[]`, not everything). A repository integration test against real PostgreSQL is skipped when `DATABASE_URL` is unreachable (`pytest.mark.skipif`), so the offline suite still passes.
  - |
    AC6 (API): preferred share excluded.
    ```python
    def test_preferred_share_not_returned(client):
        assert client.get("/securities/search", params={"q": "BAC-PL"}).json() == []
        assert client.get("/securities/search", params={"q": "Preferred Series L"}).json() == []
    ```
    Web: a results list never renders a row the API did not return (component test renders only the rows given).
  - |
    AC7 (web): empty state message.
    ```tsx
    vi.mocked(searchSecurities).mockResolvedValue([]);
    await user.type(screen.getByLabelText("Ticker or company name"), "zzzz{enter}");
    expect(await screen.findByText("No stocks matched your search")).toBeInTheDocument();
    ```
    API: `assert client.get("/securities/search", params={"q": "zzzz"}).json() == []` with status 200.
  - |
    Remaining design states (web, `stock-search.test.tsx`): default prompt and chips run a search; loading shows `Searching stocks…` and three skeletons; error shows `Search is unavailable right now.` with search text kept and "Try again" repeating the call; blank submit calls nothing (`expect(searchSecurities).not.toHaveBeenCalled()`); results header uses singular "1 stock matched". API: blank `q` gives 422, `q` over 64 characters gives 422.
  - |
    Loader (`services/api/tests/test_load_securities.py`): parsing a CSV with an unknown `security_type` or `exchange` is rejected with a non-zero exit, and running the same CSV twice yields the same rows (idempotent upsert, tested with a fake connection).
  - |
    E2E (`apps/web/e2e/stock-search.spec.ts`, Playwright): signed-out visit to `/stocks` shows "Sign in to find stocks" and no `role=search`. The signed-in flow is added once the App Shell supplies a test sign-in (see open questions).
assumptions_or_open_questions:
  - |
    There is no sign-in or session in the Web App yet (App Shell epic). The plan adds a `useSession` seam that returns signed-out until that epic replaces it, so in production the search is not reachable until the App Shell lands; tests inject a signed-in session.
  - |
    No data source for the list of US securities exists (no provider chosen, STORY-042 settled this as open). The plan stores securities in PostgreSQL and loads a normalised CSV with a script. Who supplies that CSV and how often it is refreshed (for example from the public Nasdaq and NYSE symbol directories, whose type flags do not cleanly separate preferred shares from common stock) is not decided; nothing is seeded by this story.
  - |
    Search result ordering and limit (25) and the matching rule (ticker prefix or name substring, as in the prototype) are not specified by the item; the plan follows the prototype.
  - |
    The prototype's sample securities (Apple, SPY, BAC-PL, TCEHY and so on) are test fixtures only and are not shipped as data.
  - |
    Design pack advisory: result chips and "Back to search" render 28px tall on phone, under the 36px (`--control-height-md`) minimum. The plan sets `min-height: var(--control-height-md)` on the chips and the back button.
  - |
    Project-wide questions listed (history retention, launch volume) do not affect this story and are not addressed here. The design's header Search icon belongs to the shell and is not changed.
  - |
    The design's sidebar shell (Overview, Boards, My tasks, Settings) has no stock entry and the app has no shell yet; the pages are reachable by URL only until the App Shell epic adds navigation.
decisions:
  - decision: Enforce NYSE/Nasdaq and common stock/ETF eligibility in the API query, not in the web client.
    rationale: ACs 2 and 6 are correctness rules; a client filter would still ship OTC and preferred rows over the wire and could be bypassed.
    alternatives:
      - Filter in the browser after fetching all matches
      - Load only eligible rows into the table
    durable: true
    evidence:
      - services/api/app/securities/repository.py
    scope: api
    status: proposed
  - decision: Store the securities master in PostgreSQL behind a repository dependency read only by the Application API.
    rationale: ADR-0003 keeps database access in the API; the repository Protocol lets tests run offline without a database.
    alternatives:
      - Call a market-data provider per search
      - Cache-only list in Redis
    durable: false
    evidence: []
    scope: api
    status: follows
    follows_adr:
      - ADR-0003
      - ADR-0004
  - decision: Validate Auth0 JWTs in a `get_current_user` dependency that fails closed when Auth0 settings are unset.
    rationale: Every API request must carry a valid JWT and the API only validates tokens.
    alternatives:
      - Leave the endpoint open until the App Shell lands
    durable: false
    evidence: []
    scope: api
    status: follows
    follows_adr:
      - ADR-0005
      - ADR-0007
  - decision: Hide the search through a `useSession` seam in the web app, signed-out by default.
    rationale: Sign-in belongs to the App Shell epic; the seam avoids building auth twice.
    alternatives:
      - Implement Auth0 sign-in here
    durable: true
    evidence:
      - apps/web/src/lib/session.ts
    scope: web
    status: proposed
  - decision: Add plain SQL migration files under services/api/migrations applied by a documented command rather than introducing a migration framework.
    rationale: The API has no migration tooling yet; one table does not justify a new dependency.
    alternatives:
      - Alembic
    durable: false
    evidence: []
    scope: api
    status: proposed
open_questions:
  - question: Where does the list of NYSE and Nasdaq securities (with common stock / ETF / preferred classification) come from, and who loads it?
    options:
      - Operator-supplied normalised CSV loaded by script
      - Market-data provider listing endpoint once STORY-042 picks one
    recommendation: Operator-supplied normalised CSV loaded by script
    rationale: No provider is chosen; a CSV loader keeps this story unblocked and can later be fed by the provider.
    durable: true
estimated_points: 8
package_dependencies:
  - name: pyjwt
    version: ">=2.9,<3"
    ecosystem: pip
    rationale: Validate Auth0 RS256 access tokens (the `crypto` extra is needed for RSA keys and JWKS key handling).
    component_id: comp_application_api
  - name: "@testing-library/user-event"
    version: "^14.5.0"
    ecosystem: npm
    rationale: The web component tests type into the search field and click results (`userEvent.setup()`); it is not in apps/web/package.json, which has only @testing-library/react and jest-dom.
    component_id: comp_web_app
notes: |
  ### Data & rollout

  - **Existing data**: the migration only creates a new `securities` table; no existing rows or tables change.
  - **Backfill / seed**: the table starts empty and search returns "no match" until it is loaded. `scripts/load_securities.py <csv>` is an idempotent upsert on `ticker` and is safe to re-run.
  - **Settings**: `AUTH0_DOMAIN` and `AUTH0_AUDIENCE` (API, default empty, which rejects every request) documented in `services/api/README.md`; `NEXT_PUBLIC_API_BASE_URL` (web, default `http://localhost:8000`) documented in `apps/web/README.md`.
  - **Provisioning**: an Auth0 API (audience) and tenant domain, and a source CSV of securities, must exist before the feature works once deployed.
  - **Order and rollback**: run `001_securities.sql` first, then deploy the API, then the web app, then load the CSV. Rollback is `drop table securities;` and removing the routes; nothing else reads the table.

  Re-verified this run against the worktree: apps/web/src still holds only hero, page, layout, globals.css; services/api/app only config, main and the health router; no migrations directory or securities code exists yet (services/api/scripts holds only build.sh). The design pack is unchanged.

  Design reading: Stock search, Stock detail and Signed out screens in the approved prototype; the prototype's `.result-row`, `.search-form`, `.detail-head` and `.signed-out` rules are its own inline CSS and are defined in the app's `globals.css` on tokens. Generic classes come from `apps/web/design/prototype-utils.css`. The prototype's 300 ms artificial wait, in-page data and toast are prototype shortcuts and are not carried over.

  ```mermaid
  flowchart TD
    classDef touched fill:#f96,color:#000
    layout[app/layout.tsx]
    globals[globals.css]:::touched
    stocks[app/stocks/page.tsx]:::touched
    search[components/stock-search.tsx]:::touched
    row[components/stock-result-row.tsx]:::touched
    detail[app/stocks/ticker/page.tsx]:::touched
    session[lib/session.ts]:::touched
    client[lib/securities.ts]:::touched
    main[app/main.py]:::touched
    router[routers/securities.py]:::touched
    auth[app/auth.py]:::touched
    repo[securities/repository.py]:::touched
    db[(PostgreSQL securities)]
    layout --> globals
    stocks --> search
    search --> row
    search --> session
    search --> client
    detail --> client
    client -->|Bearer JWT| router
    main --> router
    router --> auth
    router --> repo
    repo --> db
  ```
review_focus: |
  IN: authenticated search and detail endpoints, server-side eligibility filtering (NYSE/Nasdaq, common stock/ETF), the `securities` table and its loader, the Search stocks page with all five design states, the stub detail page, and the signed-out view. OUT: sign-in/session (a seam only), the data provider, prices and charts (STORY-042), shell navigation. Riskiest: the SQL eligibility filter and LIKE-wildcard escaping, and the JWT validator failing closed. The empty `securities` table until someone loads a CSV is deliberate.

summary: |
  Add stock search for signed-in users. The Application API gains `GET /securities/search?q=` and `GET /securities/{ticker}`, both behind the existing `get_current_user` JWT dependency (services/api/app/auth.py), reading a new `securities` table in PostgreSQL. The query itself keeps only NYSE/Nasdaq common stocks and ETFs, so OTC stocks and preferred shares never leave the API. The Web App gains a "Search stocks" page (`/stocks`) built from the approved design (search form, default / loading / results / empty / error states, result rows with exchange and type badges), a stub "Stock detail" page (`/stocks/[ticker]`) opened from a result, and a Search icon link in the existing top bar. The browser never holds the access token: the search page calls same-origin Next route handlers that attach the Auth0 access token and forward to the API, exactly as `/api/session` already does. Signed-out visitors are already redirected to `/signin` by `middleware.ts`, so AC 3 is held by that middleware plus a test that the sign-in page and top bar-less pages show no search field. This plan was re-derived after the sign-in story (ac3c2e5) landed; it reuses that work instead of adding its own auth or session seam. What only a person can settle (where the securities list comes from) is an open question.
scope:
  - description: |
      API: `securities` table and loader. Add `services/api/migrations/001_securities.sql` creating `securities(id bigserial primary key, ticker text not null, name text not null, security_type text not null check (security_type in ('common_stock','etf','preferred','other')), exchange text not null check (exchange in ('NYSE','Nasdaq','OTC','other')), unique (ticker))` with indexes on `lower(ticker) text_pattern_ops` and `lower(name)`. Add `services/api/scripts/load_securities.py`, an idempotent upsert (`insert ... on conflict (ticker) do update`) from a normalised CSV (`ticker,name,security_type,exchange`) passed as an argument; it rejects an unknown `security_type` or `exchange` with a non-zero exit. All rows are stored, including OTC and preferred, so eligibility is a query rule, not a loading rule. `app/db.py` holds a psycopg connection helper built from `settings.database_url` (already in app/config.py; no code uses it yet).
    files:
      - services/api/migrations/001_securities.sql
      - services/api/scripts/load_securities.py
      - services/api/app/db.py
      - services/api/README.md
    rationale: |
      Only the Application API reads or writes PostgreSQL (ADR-0003). No provider is chosen, so the loader takes a file rather than calling a vendor.
  - description: |
      API: search and detail endpoints. Add `app/securities/models.py` (pydantic `Security` with `ticker`, `name`, `security_type: Literal["common_stock","etf"]`, `exchange: Literal["NYSE","Nasdaq"]`) and `app/securities/repository.py`:
      ```python
      class SecurityRepository(Protocol):
          def search(self, query: str, limit: int) -> list[Security]: ...
          def get(self, ticker: str) -> Security | None: ...
      ```
      `PostgresSecurityRepository` applies `exchange in ('NYSE', 'Nasdaq') and security_type in ('common_stock', 'etf')` in SQL (a class constant `SEARCH_SQL`), escapes `%`, `_` and `\` in the term, matches `lower(ticker) like term || '%' or lower(name) like '%' || term || '%'`, orders exact ticker, ticker prefix, name match, then ticker, and limits to 25. `app/routers/securities.py` adds `GET /securities/search` (`q: str = Query(min_length=1, max_length=64)`, trimmed; blank after trimming is 422) and `GET /securities/{ticker}` (404 when absent or ineligible), both with `user: Annotated[CurrentUser, Depends(get_current_user)]` as `app/routers/me.py` does. Any of the four existing roles may search. Register the router in `app/main.py` after `me.router`. The repository comes from a FastAPI dependency `get_security_repository` so tests override it.
    files:
      - services/api/app/securities/__init__.py
      - services/api/app/securities/models.py
      - services/api/app/securities/repository.py
      - services/api/app/routers/securities.py
      - services/api/app/main.py
    rationale: |
      Core behaviour for ACs 1, 2, 5, 6, 7 on the server; the detail endpoint lets the stub detail page (AC 4) show the selected stock from the server's own record. ADR-0007 is met by reusing `get_current_user`.
  - description: |
      Web: server-side API helper and route handlers. Add `src/lib/api.ts` exporting `apiGet(path: string): Promise<Response>` that calls `auth0.getAccessToken()` and fetches `${process.env.API_BASE_URL}${path}` with `Authorization: Bearer` and `cache: "no-store"` (the pattern in `src/app/api/session/route.ts`); it throws when no token can be obtained. Add `src/lib/securities.ts` with `type Security = { ticker: string; name: string; securityType: "common_stock" | "etf"; exchange: "NYSE" | "Nasdaq" }` and `toSecurity(raw)` mapping the API's snake_case. Add route handlers `src/app/api/securities/search/route.ts` (`GET(request: Request)`, forwards `q`) and `src/app/api/securities/[ticker]/route.ts`; both return 401 when no token (mirroring `/api/session`), pass 4xx through, and return 502 when the API is unreachable. `middleware.ts` already answers 401 for unauthenticated `/api/` paths, so no middleware change.
    files:
      - apps/web/src/lib/api.ts
      - apps/web/src/lib/securities.ts
      - apps/web/src/app/api/securities/search/route.ts
      - apps/web/src/app/api/securities/[ticker]/route.ts
    rationale: |
      All Web App reads go through the Application API (ADR-0002) and the access token stays on the server, as the sign-in story established.
  - description: |
      Web: Stock search page (design screen "Stock search", page template `table`). Add `src/app/stocks/page.tsx` mirroring `src/app/organizations/page.tsx`: `<TopBar />` then `<main className="container page">` with `.page-header` (`<h1 className="page-title">Search stocks</h1>` and the muted line "Find a US common stock or ETF on NYSE or Nasdaq by ticker symbol or company name.") and `.page-body stack` holding a client component `StockSearch` (`src/components/stock-search.tsx`) and the new `StockResultRow` (`src/components/stock-result-row.tsx`; the catalogue has no result-row component, and `hero`, `icon`, `top-bar` and the rest do not fit). `StockSearch` fetches `/api/securities/search?q=` and renders the design's states: default (`.empty-state` "Search for a stock" with chips AAPL / Coca-Cola / SPY that run a search), loading (`role="status"` "Searching stocks…" with three `.skeleton` rows, `aria-busy`), results (count line "N stocks matched “term”", `.card .card-flush` with `ul` of rows, caption "Search covers common stocks and ETFs on NYSE and Nasdaq. OTC stocks and other security types are not included."), empty (`.empty-state` "No stocks matched your search", hint, "Clear search" `.btn-secondary`), error (`.alert .alert-danger` "Search is unavailable right now." with "Try again" `.btn-secondary .btn-sm`, text kept). The form is `role="search"` with label "Ticker or company name", `.input` type search, placeholder "For example AAPL or Coca-Cola", hint "Press Enter to search.", and a `.btn .btn-primary` "Search" with the `search` glyph via the `Icon` component. `StockResultRow` is a full-width button (grid `minmax(5rem, 7rem) minmax(0, 1fr) auto`, mono ticker, name, `.badge .badge-primary` exchange, `.badge` type) calling `router.push(`/stocks/${ticker}`)`. Extend `Icon` (src/components/icon.tsx) `IconName` with `"search"`; the glyph exists in public/icons.svg. Styling uses only tokens (`--space-1`, `--space-2`, `--density-row-height`, `--density-padding`, `--border-width`, `--color-border`, `--color-fg`, `--color-surface-subtle`, `--color-primary`, `--motion-duration-fast`, `--motion-easing-standard`, `--font-family-mono`, `--font-weight-semibold`, `--focus-ring-width`, `--focus-ring-offset`, `--control-height-md`); the prototype's own `.result-row`, `.result-list`, `.search-form`, `.ticker` rules go in `globals.css` on these tokens, next to the existing `.signin-*` rules. The tokens and `prototype-utils.css` are already imported at globals.css lines 2 and 3 (from the sign-in story), so no new import.
    files:
      - apps/web/src/app/stocks/page.tsx
      - apps/web/src/components/stock-search.tsx
      - apps/web/src/components/stock-result-row.tsx
      - apps/web/src/components/icon.tsx
      - apps/web/src/app/globals.css
    rationale: |
      Builds the approved "Stock search" screen (ACs 1, 4, 5, 7 in the UI; ACs 2 and 6 are guaranteed by the API query). The `Icon` change only adds `"search"` to the `IconName` union; `sign-in-panel.tsx` and `top-bar-menu.tsx` use `Icon` with the existing names (clock, check, flag, user) and render exactly as before, so they are unchanged.
  - description: |
      Web: header entry point and stub detail page. In `src/components/top-bar.tsx` add, between the logo and `TopBarMenu`, a `.btn .btn-ghost` link to `/stocks` with `Icon name="search"` and visible text "Search stocks" (the UI guidelines put Search in the header; the design's own shell had it, this app's top bar does not). Add `src/app/stocks/[ticker]/page.tsx` (async server component, template `table`): `<TopBar />`, a "Back to search" `.btn .btn-ghost .btn-sm` link to `/stocks` with the `search` glyph, `<h1 className="page-title">` company name, mono ticker, `.badge-primary` exchange and `.badge` type, and a `.card` with the muted line "Delayed price and price chart load here." and two `.skeleton` rows. It loads the stock with `apiGet(`/securities/${ticker}`)`; 401 redirects to `/signin`, 404 shows an `.empty-state` "We could not find that stock" with a link back to search, other failures show the `.alert-danger` error. Price and chart belong to STORY-042 and are not built here.
    files:
      - apps/web/src/components/top-bar.tsx
      - apps/web/src/app/stocks/[ticker]/page.tsx
    rationale: |
      AC 4 needs a detail page for the selected stock; the design draws it as a stub owned by STORY-042. Without an entry point the signed-in user could not reach search at all. `TopBar` is also used by `apps/web/src/app/organizations/page.tsx` (unchanged), which needs no edit: it renders `<TopBar />` without props, so it simply gains the link, and its existing test (which mocks only `session-watcher`) still passes because the link needs no session.
tests:
  - |
    AC1 (API, write first) `services/api/tests/test_securities_search.py`. Reuse the token fixtures style of `tests/test_me.py` (stub `auth._jwk_client`) or override `get_current_user`; override `get_security_repository` with an in-memory repository holding AAPL, SPY, KO, BAC-PL (preferred, NYSE), TCEHY (OTC):
    ```python
    def test_search_returns_listed_common_stock_and_etf(client):
        r = client.get("/securities/search", params={"q": "spy"})
        assert r.status_code == 200
        assert r.json() == [{"ticker": "SPY", "name": "SPDR S&P 500 ETF Trust",
                             "security_type": "etf", "exchange": "NYSE"}]
    ```
    Narrow command: `(cd services/api && uv run --no-sync --offline pytest tests/test_securities_search.py)`.
  - |
    AC2 (API): OTC never returned, plus a SQL-level guard so the real repository cannot regress.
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
    AC3 (web and API). Signed-out users never reach a page with a search field: in `apps/web/src/lib/session-guard.test.ts` (extend the existing file) pin that the new paths are protected:
    ```ts
    expect(resolveAccess({ pathname: "/stocks", hasSession: false, hasMarker: false }))
      .toEqual({ action: "redirect", to: "/signin", clearMarker: false });
    expect(resolveAccess({ pathname: "/api/securities/search", hasSession: false, hasMarker: false }))
      .toEqual({ action: "unauthorized", clearMarker: false });
    ```
    In `signin/page.test.tsx` (extend) assert the sign-in page has no search field: `expect(screen.queryByRole("search")).not.toBeInTheDocument()`. API: `assert client.get("/securities/search", params={"q": "aapl"}).status_code == 401` with no token in `tests/test_securities_search.py`, and a token with no known role gives 403.
  - |
    AC4 (web): selecting a result opens that stock's detail page. In `src/components/stock-search.test.tsx` with `next/navigation` `useRouter` mocked and `fetch` stubbed to return AAPL:
    ```tsx
    await user.type(screen.getByLabelText("Ticker or company name"), "AAPL{enter}");
    await user.click(await screen.findByRole("button", { name: /AAPL/ }));
    expect(push).toHaveBeenCalledWith("/stocks/AAPL");
    ```
    Detail page test `src/app/stocks/[ticker]/page.test.tsx` (mock `@/lib/api` and `@/components/session-watcher` as `organizations/page.test.tsx` does):
    ```tsx
    render(await StockPage({ params: Promise.resolve({ ticker: "AAPL" }) }));
    expect(screen.getByRole("heading", { name: "Apple Inc." })).toBeInTheDocument();
    expect(screen.getByText("AAPL")).toBeInTheDocument();
    ```
    API: `assert client.get("/securities/AAPL").json()["name"] == "Apple Inc."` and `assert client.get("/securities/TCEHY").status_code == 404`.
  - |
    AC5 (API): match by ticker or by company name, case-insensitive.
    ```python
    def test_search_by_ticker_and_by_name(client):
        assert client.get("/securities/search", params={"q": "aapl"}).json()[0]["ticker"] == "AAPL"
        assert "KO" in [s["ticker"] for s in client.get("/securities/search", params={"q": "coca-cola"}).json()]
    ```
    Also an ordering test (exact ticker first) and a wildcard test (`q="%"` returns `[]`, not everything). A repository integration test against real PostgreSQL is skipped when the database is unreachable (`pytest.mark.skipif`), so the offline suite still passes.
  - |
    AC6 (API): preferred share excluded.
    ```python
    def test_preferred_share_not_returned(client):
        assert client.get("/securities/search", params={"q": "BAC-PL"}).json() == []
        assert client.get("/securities/search", params={"q": "Preferred Series L"}).json() == []
    ```
  - |
    AC7 (web): empty state message.
    ```tsx
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([])));
    await user.type(screen.getByLabelText("Ticker or company name"), "zzzz{enter}");
    expect(await screen.findByText("No stocks matched your search")).toBeInTheDocument();
    ```
    API: `assert client.get("/securities/search", params={"q": "zzzz"}).json() == []` with status 200.
  - |
    Route handlers (`src/app/api/securities/search/route.test.ts`, same mocking as `api/session/route.test.ts`):
    ```ts
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await GET(new Request("http://x/api/securities/search?q=aapl"))).status).toBe(401);
    // with a token, the call is forwarded with the bearer token
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/securities/search?q=aapl", {
      headers: { Authorization: "Bearer fake-token" }, cache: "no-store" });
    ```
    plus 502 when the API is unreachable and 422 passed through for a blank query.
  - |
    Remaining design states (web, `stock-search.test.tsx`): default prompt and chips run a search; loading shows `Searching stocks…` and three skeletons; error shows `Search is unavailable right now.` with the text kept and "Try again" repeating the call; blank submit calls no fetch (`expect(fetchMock).not.toHaveBeenCalled()`); header uses singular "1 stock matched". `top-bar.test.tsx` (new, mock `session-watcher`): `expect(screen.getByRole("link", { name: /Search stocks/ })).toHaveAttribute("href", "/stocks")`. API: blank `q` and `q` over 64 characters give 422.
  - |
    Loader (`services/api/tests/test_load_securities.py`): a CSV with an unknown `security_type` or `exchange` is rejected with a non-zero exit, and loading the same CSV twice yields the same rows (idempotent upsert, with a fake connection).
  - |
    E2E (`apps/web/e2e/stock-search.spec.ts`, Playwright, in the style of `e2e/signin.spec.ts`): a signed-out visit to `/stocks` lands on `/signin` and shows no `role=search`. A signed-in flow is not added because the e2e run has no Auth0 test login (see open questions).
assumptions_or_open_questions:
  - |
    No data source for the list of US securities exists (no provider chosen; STORY-042 settled that as open). The plan stores securities in PostgreSQL and loads a normalised CSV with a script. Who supplies that CSV and how often it is refreshed (for example from the public Nasdaq and NYSE symbol directories, whose type flags do not cleanly separate preferred shares from common stock) is not decided; nothing is seeded by this story, so search returns no match until it is loaded.
  - |
    The existing roles (wfc_admin, fundraising_consultant, org_admin, org_staff) all come with sign-in; the plan lets every one of them search and does not add a role check, because the item says only "signed-in user".
  - |
    The approved design assumed a shell whose header already has a Search icon. This app's top bar (`top-bar.tsx`) has only the logo and the Account menu, so the plan adds a "Search stocks" link there (see decisions). It is not a sidebar item: the UI guidelines' sidebar shell is not built in this app.
  - |
    Search ordering, the limit of 25 and the matching rule (ticker prefix or name substring) are not in the item; the plan follows the prototype's matching rule.
  - |
    The prototype's sample securities (Apple, SPY, BAC-PL, TCEHY and so on) are test fixtures only and are never shipped as data.
  - |
    Design pack advisory: chips and "Back to search" render 28px tall on phone, under the 36px minimum. The plan sets `min-height: var(--control-height-md)` on them.
  - |
    The Playwright run has no Auth0 test login, so a signed-in end-to-end search is not covered; component and route-handler tests carry ACs 1 to 7 on the web side.
  - |
    The project-wide questions listed (history retention, launch volume) do not affect this story.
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
  - decision: Store the securities master in PostgreSQL behind a repository dependency used only by the Application API.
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
  - decision: Protect the new endpoints with the existing get_current_user dependency and allow any known role.
    rationale: Every API request needs a valid JWT; the item only says "signed-in", and the dependency already fails closed.
    alternatives:
      - Restrict search to some roles
    durable: false
    evidence: []
    scope: api
    status: follows
    follows_adr:
      - ADR-0005
      - ADR-0007
  - decision: The browser calls same-origin Next route handlers under /api/securities that add the Auth0 access token and forward to the API.
    rationale: It matches the existing /api/session handler, keeps the token off the client, and lets middleware answer 401 for signed-out callers.
    alternatives:
      - Expose the access token to the browser and call the API directly
    durable: true
    evidence:
      - apps/web/src/app/api/session/route.ts
      - apps/web/src/lib/session-guard.ts
    scope: web
    status: follows
    follows_adr:
      - ADR-0002
      - ADR-0005
  - decision: Add a Search stocks link to the existing top bar as the entry point to search.
    rationale: The UI guidelines put Search in the header, and without it no screen links to /stocks.
    alternatives:
      - Leave the page reachable by URL only
      - Build the sidebar shell here
    durable: true
    evidence:
      - apps/web/src/components/top-bar.tsx
    scope: web
    status: proposed
  - decision: Add plain SQL migration files under services/api/migrations rather than a migration framework.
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
  - name: "@testing-library/user-event"
    version: "^14.5.0"
    ecosystem: npm
    rationale: The component tests type into the search field and click results (userEvent.setup()); it is not in apps/web/package.json, which has only @testing-library/react and jest-dom.
    component_id: comp_web_app
notes: |
  ### Data & rollout

  - **Existing data**: the migration only creates a new `securities` table; no existing rows or tables change.
  - **Backfill / seed**: the table starts empty and search returns "no match" until it is loaded. `scripts/load_securities.py <csv>` is an idempotent upsert on `ticker` and is safe to re-run.
  - **Settings**: none new. The API already has `auth0_domain`, `auth0_audience`, `database_url`; the web app already uses `API_BASE_URL` and the Auth0 variables documented in `apps/web/README.md`. A short "Loading securities" section is added to `services/api/README.md` (migration and loader commands).
  - **Provisioning**: the Auth0 API and roles from the sign-in story, a PostgreSQL database reachable through `database_url`, and a source CSV of securities must exist before search returns anything.
  - **Order and rollback**: run `001_securities.sql`, deploy the API, deploy the web app, then load the CSV. Rollback is `drop table securities;` plus removing the routes; nothing else reads the table.

  Re-verified this run against the worktree (sign-in story ac3c2e5 merged since the last run): `services/api/app/auth.py` already has `get_current_user`, `CurrentUser`, the role check and pyjwt (so no new API dependency); `apps/web` already has Auth0 (`lib/auth0.ts`), `middleware.ts` with `resolveAccess` (every non-public page redirects to `/signin`, `/api/` paths get 401), `TopBar`, `Icon` (names clock, check, flag, user only) and tokens loaded at `globals.css` lines 2-3. The earlier plan's session seam, JWT validator and design-system import steps are dropped because that work exists.

  Design reading: Stock search, Stock detail and Signed out screens of the approved prototype. The "Signed out" screen is a stand-in for sign-in, which now exists as `/signin`, so it is not rebuilt. The prototype's 300 ms wait, in-page data and toast are prototype shortcuts and are not carried over.

  ```mermaid
  flowchart TD
    classDef touched fill:#f96,color:#000
    mw[middleware.ts]
    guard[lib/session-guard.ts]
    topbar[components/top-bar.tsx]:::touched
    icon[components/icon.tsx]:::touched
    stocks[app/stocks/page.tsx]:::touched
    search[components/stock-search.tsx]:::touched
    row[components/stock-result-row.tsx]:::touched
    detail[app/stocks/ticker/page.tsx]:::touched
    routes[app/api/securities routes]:::touched
    apilib[lib/api.ts]:::touched
    auth0[lib/auth0.ts]
    apimain[app/main.py]:::touched
    router[routers/securities.py]:::touched
    authpy[app/auth.py]
    repo[securities/repository.py]:::touched
    db[(PostgreSQL securities)]
    mw --> guard
    stocks --> topbar
    topbar --> icon
    stocks --> search
    search --> row
    search -->|fetch| routes
    detail --> apilib
    routes --> apilib
    apilib --> auth0
    apilib -->|Bearer JWT| router
    apimain --> router
    router --> authpy
    router --> repo
    repo --> db
  ```
review_focus: |
  IN: the authenticated search and detail endpoints with server-side eligibility filtering (NYSE/Nasdaq, common stock/ETF), the `securities` table and loader, the Search stocks page with the design's five states, the stub detail page, the Search link in the top bar and the same-origin route handlers. OUT: sign-in and session (already built, reused unchanged), the data provider, prices and charts (STORY-042). Riskiest: the SQL eligibility filter and LIKE-wildcard escaping, and keeping the access token on the server. The empty `securities` table until someone loads a CSV is deliberate.

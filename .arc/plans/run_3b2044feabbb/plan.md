summary: |
  Let a signed-in person upload a PNG, JPEG or WebP image (up to 10 MB) on a new Sketch page and see a line drawing of it, then download that drawing as a PNG. The Application API (FastAPI) does the work: a new authenticated `POST /sketch` endpoint validates size, type and readability (in that order), converts the image to a pencil-style line drawing with Pillow and returns PNG bytes, or a coded error (`too_large`, `unsupported_type`, `unreadable`). The Web App (Next.js) adds a `/sketch` page and a same-origin proxy route (the pattern `/api/session` already uses) that attaches the Auth0 access token. Nothing is stored anywhere: the sketch lives only in page memory as a blob URL, so a new session (sign-out and sign-in, reload, new tab) shows nothing from the earlier one.
scope:
  - description: |
      API sketch engine: pure function `make_sketch(data: bytes) -> bytes` in a new module, plus the size and type rules.

      ```python
      MAX_BYTES = 10 * 1024 * 1024
      class SketchError(Exception):
          code: str   # "too_large" | "unsupported_type" | "unreadable"
      def make_sketch(data: bytes, max_bytes: int = MAX_BYTES) -> bytes: ...
      ```

      Order of checks: len(data) > max_bytes -> too_large; Image.open(BytesIO(data)) failing -> unreadable; img.format not in {PNG, JPEG, WEBP} -> unsupported_type (GIF lands here, detected from content, never from filename or declared Content-Type); img.load() raising (truncated/corrupt) or exceeding a decompression-bomb pixel cap -> unreadable. Sketch algorithm: EXIF-transpose, flatten alpha onto white, convert to greyscale, invert, Gaussian blur, colour-dodge blend against the greyscale (ImageChops/ImageMath), return as PNG (black lines on white). Pillow only, no OpenCV/numpy.
    files:
      - services/api/app/sketch.py
      - services/api/tests/test_sketch.py
    rationale: |
      Keeps image logic framework-free and unit-testable. Content sniffing is the only reliable way to tell a GIF or a corrupt file from a real PNG/JPEG/WebP (AC 5, 6).
  - description: |
      API endpoint: `POST /sketch`, request body is the raw image bytes (Content-Type application/octet-stream, so no python-multipart dependency). Protected by the existing `get_current_user` dependency (ADR-0007). Read the body in chunks and stop at `max_bytes + 1` so an oversized upload is never fully buffered. Success: 200, `image/png` body. Errors: 413 `{"code":"too_large"}`, 415 `{"code":"unsupported_type"}`, 422 `{"code":"unreadable"}`; no sketch bytes in any error. Nothing is written to the database, disk or cache (ADR-0003/0004 not touched). Add `sketch_max_bytes: int = 10 * 1024 * 1024` to settings and register the router in main.
    files:
      - services/api/app/routers/sketch.py
      - services/api/app/main.py
      - services/api/app/config.py
      - services/api/tests/test_sketch_api.py
    rationale: Server-side limits are authoritative (the web client can be bypassed) and ADR-0002 routes every Web App read/write through the Application API.
  - description: |
      Web proxy route `POST /api/sketch` (mirrors `apps/web/src/app/api/session/route.ts`): read the uploaded file from the multipart form (field `file`), get the token with `auth0.getAccessToken()`, forward the bytes to `${API_BASE_URL}/sketch`, and pass the status and the PNG or the `{code}` JSON straight back. 401 when there is no token, 502 when the API is unreachable. Raise `experimental.middlewareClientMaxBodySize` in next.config to at least 11mb, because the middleware matcher includes `/api/*` and Next 15.5 truncates buffered bodies at 10 MB by default (it would corrupt a legal 10 MB upload).
    files:
      - apps/web/src/app/api/sketch/route.ts
      - apps/web/src/app/api/sketch/route.test.ts
      - apps/web/next.config.ts
    rationale: The browser never holds the API token; session-guard already returns a real 401 for unauthenticated `/api/*` calls. If next.config.ts is named differently (.js/.mjs) edit that file; the implementer must confirm it with Glob first.
  - description: |
      Web UI: new `/sketch` page (`apps/web/src/app/sketch/page.tsx`, server component rendering `TopBar` and a client component `SketchTool`), following the `/organizations` page structure (`.container .page`, `.page-header` with `h1.page-title` "Sketch", `.page-body`). Page template: `form` (single column).

      `SketchTool` (apps/web/src/components/sketch-tool.tsx) states:
      - idle/empty: `.empty-state` text "Choose a PNG, JPEG or WebP image up to 10 MB to see it as a line drawing."; file `<input type="file" accept="image/png,image/jpeg,image/webp">` with a visible `<label>`; primary `.btn .btn-primary` "Create sketch" (disabled until a file is chosen).
      - loading: `aria-busy="true"` region with a `.skeleton` block of 16:9 ratio and the button disabled with text "Creating sketch".
      - success: the sketch `<img>` in a 16:9 frame, `object-fit: contain` so no line is cropped (deliberate exception to the guideline's `cover`, flagged below), `--radius-card`, alt text "Line drawing of {file name}"; `.btn .btn-secondary` "Download PNG" is an `<a download="sketch.png" href={blobUrl}>`.
      - error: `.alert .alert-danger role="alert"` next to the file field (`.field-error`), messages: "This file is too large. Choose an image up to 10 MB." / "This file type is not supported. Choose a PNG, JPEG or WebP image." / "This file could not be read as an image. Choose a different file." / generic "The sketch could not be created. Try again." for 401/5xx. Any error clears the previous sketch (AC 7) and revokes its blob URL.
      - no-JS-state persistence: sketch bytes and the file are held only in React state; revoke the blob URL on replace and unmount; never use localStorage, sessionStorage, cookies or IndexedDB (AC 9).

      Styling only with design tokens already loaded by `apps/web/src/app/globals.css` line 2 (`@import "../../design/tokens.css"`): `--space-*`, `--color-fg-muted`, `--color-surface-subtle` (placeholder), `--radius-card`, `--control-height-md`, `--font-size-sm`, status tokens via the alert class. Classes `.page`, `.page-header`, `.page-body`, `.btn`, `.btn-primary`, `.empty-state`, `.alert`, `.skeleton`, `.field-error`: before use, grep `apps/web/design/prototype-utils.css` and `tokens.css` to confirm each is defined; any that is not goes in a small block on the same tokens in globals.css. Reuse `TopBar`; no new icon (the set has no upload/download glyph, so buttons are text only). Sentence case, no exclamation marks.
    files:
      - apps/web/src/app/sketch/page.tsx
      - apps/web/src/app/sketch/page.test.tsx
      - apps/web/src/components/sketch-tool.tsx
      - apps/web/src/components/sketch-tool.test.tsx
      - apps/web/src/app/globals.css
    rationale: Covers AC 1-8 in the browser and AC 9 by never persisting the result.
  - description: |
      Add a `<a href="/sketch" className="btn btn-secondary">Create a sketch</a>` link to the landing page `apps/web/src/app/organizations/page.tsx` (in `.page-header`), and one Playwright e2e that signs in, uploads a small PNG fixture and sees the sketch image and the Download PNG link. Extend `apps/web/src/app/organizations/page.test.tsx` with a link assertion.
    files:
      - apps/web/src/app/organizations/page.tsx
      - apps/web/src/app/organizations/page.test.tsx
      - apps/web/e2e/sketch.spec.ts
    rationale: Without navigation the feature cannot be reached. The shared `TopBar` (`top-bar.tsx`, which the Organizations page also uses) is deliberately left unchanged so no other screen's header changes; the existing heading and empty-state text on the Organizations page stay as they are. e2e follows `e2e/signin.spec.ts`; skip the live-Auth0 part if that spec stubs auth the same way.
tests:
  - |
    API unit, written first in services/api/tests/test_sketch.py. Fixtures build images in memory with Pillow (RGB gradient plus a black rectangle), no binary files in the repo.
    ```python
    @pytest.mark.parametrize("fmt", ["PNG", "JPEG", "WEBP"])
    def test_sketch_returned_as_png_for_each_format(fmt):
        out = make_sketch(_image_bytes(fmt))
        img = Image.open(io.BytesIO(out))
        assert img.format == "PNG"
        # a line drawing: mostly near-white, with some dark edge pixels
        grey = img.convert("L")
        assert grey.getextrema()[0] < 80 and grey.histogram()[255] > 0
    ```
    (AC 1, 2.) Also assert the sketch differs from the input and keeps its dimensions.
  - |
    API size boundary (AC 3, 4): a ~1 MB and a 10 MB image succeed; 10.5 MB raises too_large. Build size with a PNG padded by a trailing tEXt chunk or random-noise `Image.frombytes` PNG, assert the exact byte length.
    ```python
    assert len(ten_mb) == 10 * 1024 * 1024
    make_sketch(ten_mb)  # no exception
    with pytest.raises(SketchError) as e: make_sketch(ten_and_half_mb)
    assert e.value.code == "too_large"
    ```
  - |
    API type and readability (AC 5, 6): GIF bytes give `unsupported_type`; PNG, JPEG and WebP each truncated to half their bytes, and random bytes labelled by a valid PNG signature, give `unreadable`.
    ```python
    with pytest.raises(SketchError) as e: make_sketch(_image_bytes("GIF"))
    assert e.value.code == "unsupported_type"
    with pytest.raises(SketchError) as e: make_sketch(_image_bytes("PNG")[:200])
    assert e.value.code == "unreadable"
    ```
  - |
    API endpoint, services/api/tests/test_sketch_api.py (reuse the `client` and `make_token` fixtures pattern from test_me.py, moved to a shared conftest.py if both files need them):
    ```python
    r = client.post("/sketch", content=png, headers=auth)
    assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    r = client.post("/sketch", content=too_big, headers=auth)
    assert r.status_code == 413 and r.json() == {"code": "too_large"}
    assert client.post("/sketch", content=gif, headers=auth).status_code == 415
    assert client.post("/sketch", content=b"garbage", headers=auth).status_code == 422
    assert client.post("/sketch", content=png).status_code == 401
    ```
    Also assert an error response has no `image/png` content type and an empty-bytes body gives 422 (AC 7), and that a second request with a different image does not return the first image's bytes (AC 9, no server state).
  - |
    Web proxy route, apps/web/src/app/api/sketch/route.test.ts (mock `@/lib/auth0` and global `fetch` as route.test.ts for session does): forwards bytes with `Authorization: Bearer t`; passes through 200 PNG, 413 and 415 bodies unchanged; `expect(res.status).toBe(401)` when `getAccessToken` throws; 502 when fetch rejects.
  - |
    Web component, apps/web/src/components/sketch-tool.test.tsx (vitest, Testing Library, `fetch` mocked, `URL.createObjectURL` stubbed):
    ```tsx
    // AC 1-3: after choosing a file and clicking "Create sketch" an <img> appears
    expect(await screen.findByRole("img", { name: /line drawing of cat\.png/i })).toBeInTheDocument();
    // AC 4
    expect(await screen.findByRole("alert")).toHaveTextContent(/too large/i);
    // AC 5
    expect(await screen.findByRole("alert")).toHaveTextContent(/not supported/i);
    // AC 6
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be read/i);
    // AC 7: after an error following a success, the old sketch is removed
    expect(screen.queryByRole("img", { name: /line drawing/i })).not.toBeInTheDocument();
    ```
    Run each AC 2-6 case over png, jpeg and webp via `it.each`.
  - |
    Web download (AC 8): after a successful sketch,
    ```tsx
    const link = screen.getByRole("link", { name: "Download PNG" });
    expect(link).toHaveAttribute("download", "sketch.png");
    expect(link.getAttribute("href")).toMatch(/^blob:/);
    ```
    and that the blob URL fetched equals the PNG response body.
  - |
    New session (AC 9): unmount and re-render `SketchTool` (the in-page equivalent of a reload or sign-in) and assert no img and the empty-state text; spy on `Storage.prototype.setItem` and `document.cookie` setter and assert never called; assert `URL.revokeObjectURL` was called with the old URL on unmount. Page test: `/sketch` renders TopBar and the empty state.
  - |
    Playwright apps/web/e2e/sketch.spec.ts: upload a small PNG fixture generated in the test, click Create sketch, `await expect(page.getByRole("img", { name: /line drawing/i })).toBeVisible()`, then click Download PNG and assert `download.suggestedFilename()` is `sketch.png`; sign out, sign back in, open /sketch, and assert the image is not shown.
assumptions_or_open_questions:
  - |
    DESIGN CONFLICT: the approved prototype (TESTING-27-NOV-DESIGN-001, design-pack.json and handoff HTML) is a "Travelie" travel-agency admin dashboard (stat tiles, revenue chart, calendar, packages). It has no upload, sketch or download element, its design pack lists no elements, components or tokens, and its only screen is "Dashboard". It does not depict this story, so the plan does NOT build it. The Sketch page is composed from the UI guidelines, the design tokens and the existing component catalogue instead. Someone should confirm whether a correct design is wanted before implementation.
  - |
    The UI guidelines say a user-uploaded image sits in a fixed 16:9 frame with `object-fit: cover`. That would crop the line drawing and hide part of the result, so the plan uses `object-fit: contain` inside the same 16:9 frame. Say so if cover is required.
  - |
    "10 MB" is read as 10 MiB (10,485,760 bytes). 10 MB (decimal, 10,000,000) is also accepted by every example in the ACs; 10.5 MB is rejected under either reading. A file between 10,000,000 and 10,485,760 bytes is the only ambiguous case.
  - |
    Which wins when a file is both too large and of another bad kind (for example a 10.5 MB GIF): the plan reports too_large first because it is checked from the byte count without decoding. The ACs do not say.
  - |
    "Starts a new session" is taken to mean any fresh page load, sign-out and sign-in, or new tab; because the sketch is never stored (not on the server, not in browser storage), all of these show nothing. No explicit "new session" button is added.
  - |
    The Sketch page is open to any signed-in role the API already recognises (wfc_admin, fundraising_consultant, org_admin, org_staff); no role restriction is stated in the story.
  - |
    Sketch quality is not specified. The dodge-blend pencil effect is a reasonable default; tests assert it is a PNG with dark lines on a mostly light background, not a specific look. A more advanced edge detector would be a separate story.
  - |
    Uploads are not rate-limited and a processing-time cap is not set; a 10 MB image with a decompression-bomb pixel cap (plan: reject over 50 million pixels as unreadable) could still take seconds. Confirm the pixel cap value.
decisions:
  - decision: Generate the sketch on the Application API with Pillow, not in the browser.
    rationale: ADR-0002 routes all Web App reads and writes through the API, one implementation is unit-testable in pytest, and server-side checks cannot be bypassed.
    alternatives:
      - Canvas-based edge detection in the browser
      - OpenCV or scikit-image on the server
    durable: true
    evidence:
      - services/api/app/sketch.py
    scope: api
    status: proposed
  - decision: Keep every sketch ephemeral; never persist it on the server or in browser storage.
    rationale: AC 9 requires that an earlier sketch is not shown anywhere in a new session; storing nothing makes that true by construction.
    alternatives:
      - Store sketches per user and filter by session
    durable: true
    evidence:
      - apps/web/src/components/sketch-tool.tsx
    scope: project-wide
    status: proposed
  - decision: Send the image to the API as a raw request body and return a coded JSON error (too_large, unsupported_type, unreadable) with statuses 413, 415 and 422.
    rationale: Avoids the python-multipart dependency and lets the API stop reading at the limit; codes let the web page choose the user-facing wording.
    alternatives:
      - multipart/form-data with UploadFile
    durable: true
    evidence:
      - services/api/app/routers/sketch.py
    scope: api
    status: proposed
  - decision: Detect the image type from file content, not from file name or declared Content-Type.
    rationale: A renamed GIF or a corrupt PNG must be reported correctly (AC 5, 6).
    alternatives:
      - Trust extension or MIME type
    durable: false
    evidence: []
    scope: api
    status: proposed
  - decision: Authenticate POST /sketch with the existing get_current_user dependency and call it only through a Web App proxy route.
    rationale: ADR-0007 requires a valid JWT on every API request; ADR-0002 and ADR-0005 keep tokens server-side.
    alternatives: []
    durable: false
    evidence: []
    scope: project-wide
    status: follows
    follows_adr:
      - ADR-0002
      - ADR-0005
      - ADR-0007
open_questions:
  - question: The approved design is an unrelated travel dashboard. Should implementation proceed with the Sketch page composed from the UI guidelines, or wait for a correct design?
    options:
      - Proceed from the guidelines
      - Wait for a new design
    recommendation: Proceed from the guidelines
    rationale: The page is one small form with a result, fully described by the guidelines and ACs; the design contains nothing to build from.
    durable: false
estimated_points: 5
package_dependencies:
  - name: pillow
    version: ">=11.0,<13"
    ecosystem: pip
    component_id: comp_application_api
    rationale: Decodes PNG, JPEG and WebP, reports the real format, and provides the greyscale, blur and blend operations for the line drawing.
notes: |
  ### Data & rollout

  - **Existing data**: None. No database, cache or file storage is touched; sketches are never stored.
  - **Backfill / seed**: None.
  - **Settings**: `sketch_max_bytes` (default 10 MiB, safe when unset) is added to `services/api/app/config.py`; Next `experimental.middlewareClientMaxBodySize` is set in `apps/web/next.config.ts`. No new env var.
  - **Provisioning**: None beyond the existing `API_BASE_URL` and Auth0 settings the `/api/session` route already uses. The reverse proxy or load balancer in front of the Web App and API must allow request bodies of at least 11 MB (not visible from this repository; confirm at deploy).
  - **Order and rollback**: Deploy the API first (the endpoint is additive), then the Web App. Roll back by reverting either; nothing is stored, so there is nothing to undo.

  Workflow files under `.github/workflows/**` are not touched, so nothing is deferred by the push restriction.

  Design: the prototype is not about this story (see the first open item), so no element, class or token is cited from it. Tokens come from `apps/web/design/tokens.css`, loaded at `apps/web/src/app/globals.css` line 2. Existing component reused: `top-bar` (`apps/web/src/components/top-bar.tsx`). New component: `sketch-tool`, because nothing in the catalogue (hero, icon, session-watcher, sign-in-panel, top-bar-menu, top-bar) handles file upload or image results.

  ```mermaid
  flowchart TD
    Page["sketch/page.tsx (new)"] --> Tool["sketch-tool.tsx (new)"]
    Page --> TopBar["top-bar.tsx (reused, unchanged)"]
    Orgs["organizations/page.tsx (link added)"] --> Page
    Tool -->|POST file| Proxy["api/sketch/route.ts (new)"]
    Proxy --> Auth0["lib/auth0.ts"]
    Proxy -->|Bearer token, raw bytes| Router["routers/sketch.py (new)"]
    Router --> Dep["auth.py get_current_user"]
    Router --> Engine["sketch.py make_sketch (new)"]
    Main["main.py (router added)"] --> Router
    Mw["middleware.ts + session-guard.ts"] -.->|401 for /api without session| Proxy
    classDef touched fill:#f96,color:#000
    class Page,Tool,Orgs,Proxy,Router,Engine,Main touched
  ```
review_focus: |
  IN scope: the `/sketch` page, the `/api/sketch` proxy, the `POST /sketch` API endpoint and the Pillow sketch function, with size/type/readability errors and PNG download. OUT: persistence or history of sketches, accounts-level limits, advanced edge detection, any change to the Travelie dashboard design (which does not match this story). Riskiest areas: the 10 MB boundary end to end (Next middleware body buffering and any proxy limit can truncate a legal upload), reading the body without buffering an oversized one, and decoding hostile images safely (type from content, pixel cap). `object-fit: contain` instead of the guideline's `cover` and the content-sniffed (not extension-based) type check are deliberate.

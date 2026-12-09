import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { GET } from "./route";

const context = (ticker: string) => ({ params: Promise.resolve({ ticker }) });

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("GET /api/securities/[ticker]", () => {
  it("is 401 without an access token", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await GET(new Request("http://x"), context("AAPL"))).status).toBe(401);
  });

  it("forwards the ticker with the bearer token", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ticker: "AAPL" }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await GET(new Request("http://x"), context("AAPL"));
    expect(await res.json()).toEqual({ ticker: "AAPL" });
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/securities/AAPL", {
      headers: { Authorization: "Bearer fake-token" },
      cache: "no-store",
    });
  });

  it("passes a 404 through and is 502 when the API is down", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    expect((await GET(new Request("http://x"), context("TCEHY"))).status).toBe(404);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await GET(new Request("http://x"), context("AAPL"))).status).toBe(502);
  });
});

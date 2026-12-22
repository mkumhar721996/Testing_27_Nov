import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { GET } from "./route";

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("GET /api/market-overview", () => {
  it("is 401 when no access token can be obtained", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await GET()).status).toBe(401);
  });

  it("is 401 when the API answers 401", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    expect((await GET()).status).toBe(401);
  });

  it("calls the API with the bearer token and passes the overview through", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ market_state: "open" }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ market_state: "open" });
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/market/overview", {
      headers: { Authorization: "Bearer fake-token" },
      cache: "no-store",
    });
  });

  it("passes other upstream statuses through", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    expect((await GET()).status).toBe(503);
  });

  it("is a 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await GET()).status).toBe(502);
  });
});

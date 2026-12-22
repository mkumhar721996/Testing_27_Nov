import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { GET as GET_ONE } from "../[ticker]/route";
import { GET } from "./route";

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

const search = (q: string) => GET(new Request(`http://x/api/securities/search?q=${q}`));

describe("GET /api/securities/search", () => {
  it("is 401 when no access token can be obtained", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await search("aapl")).status).toBe(401);
  });

  it("forwards the query with the bearer token", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(Response.json([{ ticker: "AAPL" }]));
    vi.stubGlobal("fetch", fetchMock);
    const res = await search("aapl");
    expect(await res.json()).toEqual([{ ticker: "AAPL" }]);
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/securities/search?q=aapl", {
      headers: { Authorization: "Bearer fake-token" },
      cache: "no-store",
    });
  });

  it("passes a 422 for a blank query through", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 422 })));
    expect((await search("")).status).toBe(422);
  });

  it("is a 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await search("aapl")).status).toBe(502);
  });
});

describe("GET /api/securities/[ticker]", () => {
  it("forwards to the detail endpoint and passes a 404 through", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await GET_ONE(new Request("http://x"), {
      params: Promise.resolve({ ticker: "TCEHY" }),
    });
    expect(res.status).toBe(404);
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/securities/TCEHY");
  });
});

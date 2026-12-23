import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { PUT } from "./route";

const ID = "6f1f7a52-0c1e-4e53-9a40-1a7d1f0f0001";
const request = (body: unknown = { organization_id: ID }) =>
  new Request("http://web.test/api/active-organization", {
    method: "PUT",
    body: JSON.stringify(body),
  });

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("Active organization route", () => {
  it("is 401 when no access token can be obtained", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await PUT(request())).status).toBe(401);
  });

  it("passes the upstream status through", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    expect((await PUT(request())).status).toBe(404);
  });

  it("is 401 when the API answers 401", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    expect((await PUT(request())).status).toBe(401);
  });

  it("is 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await PUT(request())).status).toBe(502);
  });

  it("forwards the switch and passes the body through", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ organization: { id: ID, name: "Studio North" } }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await PUT(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ organization: { id: ID, name: "Studio North" } });
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/me/active-organization", {
      method: "PUT",
      headers: { Authorization: "Bearer fake-token", "Content-Type": "application/json" },
      body: JSON.stringify({ organization_id: ID }),
      cache: "no-store",
    });
  });
});

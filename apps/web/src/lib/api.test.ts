import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { apiFetch, proxyToApi } from "./api";

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("proxyToApi", () => {
  it("is 401 without an access token", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await proxyToApi("/x")).status).toBe(401);
  });

  it("is 502 when the api cannot be reached", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect((await proxyToApi("/x")).status).toBe(502);
  });

  it("passes status and JSON through, with the bearer token", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ detail: "already_member" }, { status: 409 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await proxyToApi("/x", { method: "POST", body: "{}" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ detail: "already_member" });
    const init = fetchMock.mock.calls[0][1];
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/x");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer fake-token");
  });

  it("maps an api 401 to 401", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    expect((await proxyToApi("/x")).status).toBe(401);
  });
});

describe("apiFetch", () => {
  it("calls the api with the bearer token", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("/organizations");
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/organizations");
  });
});

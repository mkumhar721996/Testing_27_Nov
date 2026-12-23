import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { proxyToApi } from "./api-proxy";

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("provider API proxy", () => {
  it("is 401 when no access token can be obtained", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await proxyToApi("/provider/profile")).status).toBe(401);
  });

  it("forwards method, JSON body and bearer token", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ id: "1" }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await proxyToApi("/provider/services", {
      method: "POST",
      body: JSON.stringify({ name: "Clean", price: "89.50" }),
    });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "1" });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/provider/services",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Clean", price: "89.50" }),
        cache: "no-store",
        headers: expect.objectContaining({
          Authorization: "Bearer fake-token",
          "Content-Type": "application/json",
        }),
      }),
    );
  });

  it("relays a 422 with its detail", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const detail = { detail: [{ msg: "Price must be more than 0" }] };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(detail, { status: 422 })));
    const res = await proxyToApi("/provider/services", { method: "POST", body: "{}" });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual(detail);
  });

  it("relays an empty 204", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    const res = await proxyToApi("/provider/services/1", { method: "DELETE" });
    expect(res.status).toBe(204);
  });

  it("is a 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await proxyToApi("/provider/profile")).status).toBe(502);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { POST } from "./route";
import { DELETE, PUT } from "./[id]/route";

const post = () =>
  new Request("http://web.test/api/provider/services", {
    method: "POST",
    body: JSON.stringify({ name: "Clean", price: "89.50" }),
  });

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("POST /api/provider/services", () => {
  it("is 401 without an access token", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await POST(post())).status).toBe(401);
  });

  it("forwards the body with the bearer token", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ id: "1" }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    expect((await POST(post())).status).toBe(201);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/provider/services",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer fake-token" }),
      }),
    );
  });

  it("relays an upstream 422", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ detail: [{ msg: "bad" }] }, { status: 422 })),
    );
    const res = await POST(post());
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ detail: [{ msg: "bad" }] });
  });

  it("is 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await POST(post())).status).toBe(502);
  });
});

describe("PUT and DELETE /api/provider/services/[id]", () => {
  it("proxies to the service's own path", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockImplementation(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const params = { params: Promise.resolve({ id: "abc" }) };
    expect((await DELETE(new Request("http://web.test"), params)).status).toBe(204);
    await PUT(new Request("http://web.test", { method: "PUT", body: "{}" }), params);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/provider/services/abc",
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/provider/services/abc",
      expect.objectContaining({ method: "PUT", body: "{}" }),
    );
  });
});

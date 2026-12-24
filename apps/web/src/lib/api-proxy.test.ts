import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { proxyToApi } from "./api-proxy";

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

  it("is 401 when the API answers 401", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    expect((await proxyToApi("/x")).status).toBe(401);
  });

  it("is 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await proxyToApi("/x")).status).toBe(502);
  });

  it("forwards the bearer token, method, body and content type", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await proxyToApi("/organizations/1/expenses", {
      method: "POST",
      body: new Uint8Array([1, 2]),
      contentType: "application/pdf",
    });
    expect(res.status).toBe(201);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/organizations/1/expenses");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ Authorization: "Bearer fake-token", "Content-Type": "application/pdf" });
    expect(init.body).toEqual(new Uint8Array([1, 2]));
  });

  it("passes a binary body and its content type through unchanged", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const bytes = new Uint8Array([0, 255, 128, 37, 80, 68, 70]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(bytes, { status: 200, headers: { "Content-Type": "application/pdf" } }),
      ),
    );
    const res = await proxyToApi("/r");
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);
  });

  it("passes an error status and body through unchanged", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ detail: "locked" }, { status: 409 })));
    const res = await proxyToApi("/r", { method: "PATCH", body: "{}" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ detail: "locked" });
  });
});

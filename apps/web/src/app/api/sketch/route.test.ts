// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { POST } from "./route";

const upload = (bytes: Uint8Array = new Uint8Array([1, 2, 3])) => {
  const form = new FormData();
  form.append("file", new File([bytes as BlobPart], "cat.png", { type: "image/png" }));
  return new Request("http://web.test/api/sketch", { method: "POST", body: form });
};

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("POST /api/sketch", () => {
  it("is 401 when no access token can be obtained", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await POST(upload())).status).toBe(401);
  });

  it("forwards the raw bytes with the bearer token and passes the PNG back", async () => {
    getAccessToken.mockResolvedValue({ token: "t" });
    const png = new Uint8Array([137, 80, 78, 71]);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(png, { headers: { "content-type": "image/png" } }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await POST(upload(new Uint8Array([9, 8, 7])));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(png);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/sketch");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer t");
    expect(init.headers["Content-Type"]).toBe("application/octet-stream");
    expect(new Uint8Array(init.body)).toEqual(new Uint8Array([9, 8, 7]));
  });

  it.each([
    [413, "too_large"],
    [415, "unsupported_type"],
    [422, "unreadable"],
  ])("passes a %i error body through unchanged", async (status, code) => {
    getAccessToken.mockResolvedValue({ token: "t" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ code }, { status })));
    const res = await POST(upload());
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ code });
  });

  it("is 401 when the API answers 401", async () => {
    getAccessToken.mockResolvedValue({ token: "t" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    expect((await POST(upload())).status).toBe(401);
  });

  it("is 400 when no file was sent", async () => {
    getAccessToken.mockResolvedValue({ token: "t" });
    const req = new Request("http://web.test/api/sketch", { method: "POST", body: new FormData() });
    expect((await POST(req)).status).toBe(400);
  });

  it("is 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "t" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await POST(upload())).status).toBe(502);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { GET, POST } from "./route";

const post = (body: unknown) =>
  new Request("http://web.test/api/organizations", {
    method: "POST",
    body: JSON.stringify(body),
  });

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("/api/organizations", () => {
  it("is 401 when no access token can be obtained", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await GET()).status).toBe(401);
    expect((await POST(post({}))).status).toBe(401);
  });

  it("is a 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await GET()).status).toBe(502);
    expect((await POST(post({}))).status).toBe(502);
  });

  it("returns the list from the API with the bearer token", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(Response.json([{ id: "1" }]));
    vi.stubGlobal("fetch", fetchMock);
    const res = await GET();
    expect(await res.json()).toEqual([{ id: "1" }]);
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/organizations", {
      headers: { Authorization: "Bearer fake-token" },
      cache: "no-store",
    });
  });

  it("forwards the create body and passes a 422 body through unchanged", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const detail = { detail: [{ loc: ["body", "currency"], msg: "nope" }] };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(detail, { status: 422 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await POST(post({ name: "X", currency: "XYZ" }));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual(detail);
    expect(fetchMock.mock.calls[0][1].body).toBe(JSON.stringify({ name: "X", currency: "XYZ" }));
  });
});

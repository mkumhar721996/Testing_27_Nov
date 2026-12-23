import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { GET } from "./route";

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("GET /api/provider/profile", () => {
  it("is 401 without an access token", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await GET()).status).toBe(401);
  });

  it("passes the profile through", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const profile = { name: "Harbour", services: [], postcodes: [], listed_in_search: false };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(profile));
    vi.stubGlobal("fetch", fetchMock);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(profile);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/provider/profile",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("is 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await GET()).status).toBe(502);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { fetchApi } from "./api";

describe("fetchApi", () => {
  beforeEach(() => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    process.env.API_BASE_URL = "http://api.test";
  });

  it("sends the bearer token uncached and returns the body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([1]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchApi("/policies")).toEqual({ status: 200, body: [1] });
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/policies", {
      headers: { Authorization: "Bearer fake-token" },
      cache: "no-store",
    });
  });

  it("returns the detail of a non-2xx without throwing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "nope" }), { status: 403 })),
    );
    expect(await fetchApi("/policies")).toEqual({ status: 403, body: null, detail: "nope" });
  });

  it("returns 502 on a network failure or missing token", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect((await fetchApi("/policies")).status).toBe(502);
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await fetchApi("/policies")).status).toBe(502);
  });
});

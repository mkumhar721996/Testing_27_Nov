import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { fetchPolicy } from "./policies";

const body = { policy_number: "POL-1002", policy_name: "Savings Builder" };

beforeEach(() => {
  getAccessToken.mockReset();
  getAccessToken.mockResolvedValue({ token: "fake-token" });
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("fetchPolicy", () => {
  it("requests only the selected policy", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(body));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchPolicy("POL-1002")).toEqual({ kind: "ok", policy: body });
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/policies/POL-1002", expect.anything());
  });

  it("maps 404 to not_found", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    expect(await fetchPolicy("POL-9001")).toEqual({ kind: "not_found" });
  });

  it("returns error when the API fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    expect(await fetchPolicy("POL-1001")).toEqual({ kind: "error" });
  });

  it("returns error when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect(await fetchPolicy("POL-1001")).toEqual({ kind: "error" });
  });

  it("returns error when the token cannot be obtained", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect(await fetchPolicy("POL-1001")).toEqual({ kind: "error" });
  });

  it("returns error for a non-JSON body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 200 })));
    expect(await fetchPolicy("POL-1001")).toEqual({ kind: "error" });
  });
});

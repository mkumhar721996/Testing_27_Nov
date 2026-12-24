import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { GET } from "./route";

const request = (query = "") =>
  new Request(`http://web.test/api/organizations/o1/expenses/export${query}`);
const ctx = { params: Promise.resolve({ orgId: "o1" }) };

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("/api/organizations/[orgId]/expenses/export", () => {
  it("is 401 when no access token can be obtained", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await GET(request(), ctx)).status).toBe(401);
  });

  it("is a 502 when the API is unreachable", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await GET(request(), ctx)).status).toBe(502);
  });

  it("forwards the filters and passes the file through with its headers", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("Date,Merchant\n", {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="expenses.csv"',
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await GET(request("?status=draft"), ctx);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/organizations/o1/expenses/export?status=draft",
      { headers: { Authorization: "Bearer fake-token" }, cache: "no-store" },
    );
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="expenses.csv"');
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(await res.text()).toBe("Date,Merchant\n");
  });
});

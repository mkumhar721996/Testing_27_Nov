import { beforeEach, describe, expect, it, vi } from "vitest";

const getAccessToken = vi.fn();
vi.mock("@/lib/auth0", () => ({ auth0: { getAccessToken: () => getAccessToken() } }));

import { GET } from "./route";

const ctx = { params: Promise.resolve({ id: "pay-1" }) };
const req = new Request("http://web.test/api/payments/pay-1/confirmation/pdf");

beforeEach(() => {
  getAccessToken.mockReset();
  vi.unstubAllGlobals();
  process.env.API_BASE_URL = "http://api.test";
});

describe("Confirmation PDF route", () => {
  it("is 401 without an access token", async () => {
    getAccessToken.mockRejectedValue(new Error("no session"));
    expect((await GET(req, ctx)).status).toBe(401);
  });

  it("streams the API PDF with the bearer token and keeps its type", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("%PDF-1.4", {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="c.pdf"',
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await GET(req, ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain("attachment");
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/payments/pay-1/confirmation.pdf", {
      headers: { Authorization: "Bearer fake-token" },
      cache: "no-store",
    });
  });

  it("passes a 404 through and maps an unreachable API to 502", async () => {
    getAccessToken.mockResolvedValue({ token: "fake-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    expect((await GET(req, ctx)).status).toBe(404);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    expect((await GET(req, ctx)).status).toBe(502);
  });
});

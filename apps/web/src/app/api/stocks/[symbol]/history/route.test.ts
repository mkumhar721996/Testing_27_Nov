import { beforeEach, describe, expect, it, vi } from "vitest";

const getHistory = vi.fn();
vi.mock("@/lib/stocks-server", () => ({ getHistory: (...a: unknown[]) => getHistory(...a) }));

import { GET } from "./route";

const call = (url: string) =>
  GET(new Request(url), { params: Promise.resolve({ symbol: "AAPL" }) });

describe("history BFF route", () => {
  beforeEach(() => getHistory.mockReset());

  it("proxies the history for a known range", async () => {
    const body = { symbol: "AAPL", range: "1M", points: [] };
    getHistory.mockResolvedValue(body);
    const res = await call("http://x/api/stocks/AAPL/history?range=1M");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(body);
    expect(getHistory).toHaveBeenCalledWith("AAPL", "1M");
  });

  it("answers 400 for an unknown range without calling the API", async () => {
    const res = await call("http://x/api/stocks/AAPL/history?range=10Y");
    expect(res.status).toBe(400);
    expect(getHistory).not.toHaveBeenCalled();
  });

  it("answers 401 without a session", async () => {
    getHistory.mockResolvedValue("unauthorized");
    expect((await call("http://x/api/stocks/AAPL/history?range=1D")).status).toBe(401);
  });

  it("answers 404 for an unknown symbol", async () => {
    getHistory.mockResolvedValue("not_found");
    expect((await call("http://x/api/stocks/ZZZZ/history?range=1D")).status).toBe(404);
  });

  it("answers 502 when the API cannot be reached", async () => {
    getHistory.mockResolvedValue("unavailable");
    expect((await call("http://x/api/stocks/AAPL/history?range=1D")).status).toBe(502);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const getHistory = vi.fn();
vi.mock("@/lib/stocks-server", () => ({
  getHistory: (...args: unknown[]) => getHistory(...args),
  UnauthorizedError: class UnauthorizedError extends Error {},
}));

import { UnauthorizedError } from "@/lib/stocks-server";
import { GET } from "./route";

const call = (query: string) =>
  GET(new Request(`http://localhost/api/stocks/AAPL/history${query}`), {
    params: Promise.resolve({ symbol: "AAPL" }),
  });

describe("history BFF route", () => {
  beforeEach(() => {
    getHistory.mockReset();
  });

  it("returns the history for a known range", async () => {
    getHistory.mockResolvedValue({ symbol: "AAPL", range: "1M", freshness: "fresh", points: [] });
    const res = await call("?range=1M");
    expect(res.status).toBe(200);
    expect(getHistory).toHaveBeenCalledWith("AAPL", "1M");
    expect((await res.json()).range).toBe("1M");
  });

  it("answers 400 for an unknown or missing range", async () => {
    expect((await call("?range=10Y")).status).toBe(400);
    expect((await call("")).status).toBe(400);
    expect(getHistory).not.toHaveBeenCalled();
  });

  it("answers 401 without a session", async () => {
    getHistory.mockImplementation(async () => {
      throw new UnauthorizedError("no session");
    });
    const res = await call("?range=1D");
    expect(res.status).toBe(401);
  });

  it("answers 404 without calling the API for a malformed symbol", async () => {
    for (const symbol of ["..", "AA%2FPL", "WAYTOOLONGSYMBOL"]) {
      const res = await GET(new Request("http://localhost/api/stocks/x/history?range=1D"), {
        params: Promise.resolve({ symbol }),
      });
      expect(res.status).toBe(404);
    }
    expect(getHistory).not.toHaveBeenCalled();
  });

  it("answers 404 for an unknown symbol", async () => {
    getHistory.mockResolvedValue(null);
    expect((await call("?range=1D")).status).toBe(404);
  });
});

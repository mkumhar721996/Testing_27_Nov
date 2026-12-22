import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HistoryResponse, QuoteResponse } from "@/lib/stocks";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));

const getQuote = vi.fn();
const getHistory = vi.fn();
vi.mock("@/lib/stocks-server", () => ({
  getQuote: (...a: unknown[]) => getQuote(...a),
  getHistory: (...a: unknown[]) => getHistory(...a),
}));

const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  redirect: () => {
    throw new Error("NEXT_REDIRECT");
  },
}));

import StockPage from "./page";

const base: QuoteResponse = {
  symbol: "AAPL",
  name: "Apple Inc.",
  exchange: "Nasdaq",
  security_type: "Common stock",
  currency: "USD",
  market_state: "open",
  freshness: "delayed",
  delay_minutes: 15,
  price: 232.48,
  change: -0.84,
  change_pct: -0.36,
  as_of: "2026-12-22T15:30:00Z",
  day: { open: 233.1, high: 234.02, low: 231.77, previous_close: 233.32, volume: 18_400_000 },
};

const history: HistoryResponse = {
  symbol: "AAPL",
  range: "1D",
  market_state: "open",
  freshness: "delayed",
  as_of: "2026-12-22T15:30:00Z",
  points: [
    { t: "2026-12-22T14:30:00Z", close: 233 },
    { t: "2026-12-22T15:30:00Z", close: 232.9 },
  ],
};

async function open(quote: Partial<QuoteResponse> | "not_found" = {}) {
  getQuote.mockResolvedValue(quote === "not_found" ? quote : { ...base, ...quote });
  getHistory.mockResolvedValue(history);
  render(await StockPage({ params: Promise.resolve({ symbol: "AAPL" }) }));
}

describe("Stock detail page", () => {
  beforeEach(() => {
    getQuote.mockReset();
    getHistory.mockReset();
    notFound.mockClear();
  });

  it("shows the name, price, change, chart and delay note while the market is open", async () => {
    await open();
    expect(screen.getByRole("heading", { name: "Apple Inc." })).toBeInTheDocument();
    expect(screen.getByText("$232.48")).toBeInTheDocument();
    expect(screen.getByText("Down −0.84 (−0.36%)")).toHaveClass("badge-danger");
    expect(
      screen.getByText("Price as of 22 Dec 2026, 10:30 AM ET. Delayed about 15 minutes."),
    ).toBeInTheDocument();
    expect(screen.getByText("Market is open.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Today, 9:30 AM to 4:00 PM/ })).toBeInTheDocument();
  });

  it("shows the last close with its date and time when the market is closed", async () => {
    await open({
      market_state: "closed",
      freshness: "last_close",
      delay_minutes: null,
      as_of: "2026-12-22T21:00:00Z",
      price: 233.91,
    });
    expect(screen.getByText(/Last close on 22 Dec 2026, 4:00 PM ET/)).toBeInTheDocument();
    expect(screen.getByText("Market is closed.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Last session" })).toBeInTheDocument();
  });

  it("shows the day's open, high, low, previous close and volume", async () => {
    await open();
    for (const label of ["Open", "Day high", "Day low", "Previous close", "Volume"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText("18.4M")).toBeInTheDocument();
    expect(screen.getByText("$234.02")).toBeInTheDocument();
  });

  it("shows the last known price with a warning, not an error, when stale", async () => {
    await open({ freshness: "stale", delay_minutes: null, as_of: "2026-12-22T14:42:00Z" });
    expect(screen.getByText(/Last known price as of 22 Dec 2026, 9:42 AM ET/)).toBeInTheDocument();
    const message = screen.getByText("This price is stale.");
    expect(message.closest(".alert")).toHaveClass("alert-warning");
    expect(document.querySelector(".alert-danger")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows an unavailable message and empty states when there is no price", async () => {
    await open({
      freshness: "unavailable",
      name: null,
      exchange: null,
      security_type: null,
      price: null,
      change: null,
      change_pct: null,
      as_of: null,
      day: null,
    });
    expect(screen.getByText("The price is unavailable.").closest(".alert")).toHaveClass(
      "alert-warning",
    );
    expect(screen.getByText("Price not available")).toBeInTheDocument();
    expect(document.querySelector(".alert-danger")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("calls notFound for an unknown symbol", async () => {
    await expect(open("not_found")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });
});

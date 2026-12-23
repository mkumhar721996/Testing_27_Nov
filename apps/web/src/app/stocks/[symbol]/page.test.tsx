import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HistoryResponse, QuoteResponse } from "@/lib/stocks";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));

const getQuote = vi.fn();
const getHistory = vi.fn();
vi.mock("@/lib/stocks-server", () => ({
  getQuote: (...a: unknown[]) => getQuote(...a),
  getHistory: (...a: unknown[]) => getHistory(...a),
  UnauthorizedError: class UnauthorizedError extends Error {},
}));

const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
const redirect = vi.fn((to: string) => {
  throw new Error(`NEXT_REDIRECT ${to}`);
});
const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  redirect: (to: string) => redirect(to),
  useRouter: () => ({ refresh }),
}));

import StockPage from "./page";

const quote = (over: Partial<QuoteResponse> = {}): QuoteResponse => ({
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
  ...over,
});

const history: HistoryResponse = {
  symbol: "AAPL",
  range: "1D",
  freshness: "fresh",
  points: [
    { t: "2026-12-22T14:30:00Z", close: 233 },
    { t: "2026-12-22T15:30:00Z", close: 232.48 },
  ],
};

const renderPage = async (symbol = "AAPL") =>
  render(await StockPage({ params: Promise.resolve({ symbol }) }));

describe("Stock detail page", () => {
  beforeEach(() => {
    getQuote.mockReset();
    getHistory.mockReset();
    notFound.mockClear();
    getHistory.mockResolvedValue(history);
  });

  it("shows the delayed price, the chart and the day figures while the market is open", async () => {
    getQuote.mockResolvedValue(quote());
    await renderPage();
    expect(screen.getByRole("heading", { name: "Apple Inc." })).toBeInTheDocument();
    expect(screen.getByText("AAPL")).toBeInTheDocument();
    expect(screen.getByText("$232.48")).toBeInTheDocument();
    expect(screen.getByText(/Price as of 22 Dec 2026, 10:30 AM ET. Delayed about 15 minutes./)).toBeInTheDocument();
    expect(screen.getByText("Market is open.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Today, 9:30 AM to 4:00 PM/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Today's trading" })).toBeInTheDocument();
    for (const label of ["Open", "Day high", "Day low", "Previous close", "Volume"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText("18.4M")).toBeInTheDocument();
    expect(screen.getByText("$234.02")).toBeInTheDocument();
    expect(screen.getByText(/Down −0.84/)).toBeInTheDocument();
  });

  it("shows the last close with its date and time when the market is closed", async () => {
    getQuote.mockResolvedValue(
      quote({
        market_state: "closed",
        freshness: "last_close",
        delay_minutes: null,
        price: 233.91,
        change: 0.59,
        change_pct: 0.25,
        as_of: "2026-12-22T21:00:00Z",
      }),
    );
    await renderPage();
    expect(screen.getByText(/Last close on 22 Dec 2026, 4:00 PM ET/)).toBeInTheDocument();
    expect(screen.getByText("Market is closed.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Last session" })).toBeInTheDocument();
    expect(screen.getByText(/Up \+0.59/)).toBeInTheDocument();
  });

  it("shows the last known price with a warning, not an error, when the price is stale", async () => {
    getQuote.mockResolvedValue(
      quote({ freshness: "stale", delay_minutes: null, price: 232.15, as_of: "2026-12-22T14:42:00Z" }),
    );
    await renderPage();
    expect(screen.getByText(/Last known price as of 22 Dec 2026, 9:42 AM ET/)).toBeInTheDocument();
    expect(screen.getByText("$232.15")).toBeInTheDocument();
    const notice = screen.getByText("This price is stale.");
    expect(notice.closest(".alert")).toHaveClass("alert-warning");
    expect(document.querySelector(".alert-danger")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says the price is unavailable, with no figures and no error, when nothing is known", async () => {
    getQuote.mockResolvedValue(
      quote({
        freshness: "unavailable",
        delay_minutes: null,
        price: null,
        change: null,
        change_pct: null,
        as_of: null,
        day: null,
        name: null,
      }),
    );
    getHistory.mockResolvedValue({ ...history, freshness: "unavailable", points: [] });
    await renderPage();
    expect(screen.getByText("The price is unavailable.")).toBeInTheDocument();
    expect(screen.getByText("Price not available")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "AAPL" })).toBeInTheDocument();
    expect(document.querySelector(".alert-danger")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("is not found, without calling the API, for a malformed symbol", async () => {
    await expect(renderPage("..")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(getQuote).not.toHaveBeenCalled();
  });

  it("labels the 1D chart as the last trading day when the market is closed", async () => {
    getQuote.mockResolvedValue(quote({ market_state: "closed", freshness: "last_close" }));
    await renderPage();
    expect(screen.getByRole("img", { name: /Last trading day, 9:30 AM to 4:00 PM/ })).toBeInTheDocument();
  });

  it("is not found for an unknown symbol", async () => {
    getQuote.mockResolvedValue(null);
    await expect(renderPage("ZZZZ")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });
});

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MarketOverview } from "./market-overview";

const idx = (name: string, value: number, change_percent: number, as_of: string) => ({
  name,
  value,
  change_percent,
  as_of,
});
const sec = (ticker: string, change_percent: number, exchange: string, type: string, as_of: string) => ({
  ticker,
  name: `${ticker} Name`,
  exchange,
  type,
  price: 10,
  change_percent,
  as_of,
});

function payload(state: "open" | "closed", movers = true) {
  const as_of = state === "open" ? "2026-12-09T15:45:00Z" : "2026-12-08T21:00:00Z";
  return {
    market_state: state,
    delay_minutes: state === "open" ? 15 : null,
    as_of,
    indices: [
      idx("S&P 500", 5982.34, 0.62, as_of),
      idx("Dow Jones Industrial Average", 43871.12, 0.28, as_of),
      idx("Nasdaq Composite", 19644.81, -0.37, as_of),
    ],
    gainers: movers
      ? ["RIVN", "CHWY", "SOXL", "LULU", "DKNG"].map((t, i) =>
          sec(t, 12 - i, i % 2 ? "NYSE" : "Nasdaq", i === 2 ? "ETF" : "Common stock", as_of),
        )
      : [],
    losers: movers
      ? ["PTON", "SQQQ", "WBA", "HPQ", "KMX"].map((t, i) =>
          sec(t, -10 + i, "Nasdaq", "Common stock", as_of),
        )
      : [],
  };
}

const ok = (body: unknown) => vi.fn().mockResolvedValue(Response.json(body));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function noIndexControl() {
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByRole("tab")).toBeNull();
  expect(screen.queryByRole("radio")).toBeNull();
}

describe("Market overview component", () => {
  it("shows the indices and five gainers and losers while the market is open", async () => {
    const fetchMock = ok(payload("open"));
    vi.stubGlobal("fetch", fetchMock);
    render(<MarketOverview />);
    expect(await screen.findByText("S&P 500")).toBeInTheDocument();
    expect(screen.getByText("Dow Jones Industrial Average")).toBeInTheDocument();
    expect(screen.getByText("Nasdaq Composite")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/market-overview", { cache: "no-store" });
    const gainers = screen.getByRole("region", { name: "Top gainers" });
    const losers = screen.getByRole("region", { name: "Top losers" });
    expect(within(gainers).getAllByRole("listitem")).toHaveLength(5);
    expect(within(losers).getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByRole("status")).toHaveTextContent("Prices are delayed about 15 minutes");
    expect(screen.getByRole("status")).toHaveTextContent("9 Dec 2026, 10:45 AM ET");
    expect(screen.getAllByText("Delayed about 15 minutes")).toHaveLength(3);
    expect(screen.getByText("Up +0.62%")).toBeInTheDocument();
    expect(screen.getByText("Down −0.37%")).toBeInTheDocument();
    expect(screen.queryByText(/^Closed /)).toBeNull();
    noIndexControl();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("shows each mover's exchange and type from the payload", async () => {
    vi.stubGlobal("fetch", ok(payload("open")));
    render(<MarketOverview />);
    const gainers = await screen.findByRole("region", { name: "Top gainers" });
    expect(within(gainers).getAllByText("Nasdaq").length).toBeGreaterThan(0);
    expect(within(gainers).getAllByText("NYSE").length).toBeGreaterThan(0);
    expect(within(gainers).getAllByText("ETF")).toHaveLength(1);
    expect(within(gainers).getAllByText("Common stock")).toHaveLength(4);
  });

  it("shows the last close with its date and time when the market is closed", async () => {
    vi.stubGlobal("fetch", ok(payload("closed")));
    render(<MarketOverview />);
    await screen.findByText("S&P 500");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Market is closed. Showing the last close from 8 Dec 2026, 4:00 PM ET",
    );
    expect(screen.getAllByText("Closed 8 Dec 2026, 4:00 PM ET")).toHaveLength(3 + 10);
    expect(screen.getAllByText("Biggest percentage gains at the last close")).toHaveLength(1);
    noIndexControl();
  });

  it("shows a loading state first", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const { container } = render(<MarketOverview />);
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Loading the market overview…");
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThan(0);
    noIndexControl();
  });

  it("shows the indices and an empty state when there are no movers, and checks again", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json(payload("closed", false)))
      .mockResolvedValueOnce(Response.json(payload("closed")));
    vi.stubGlobal("fetch", fetchMock);
    render(<MarketOverview />);
    expect(await screen.findByText("No top movers to show yet")).toBeInTheDocument();
    expect(screen.getByText("S&P 500")).toBeInTheDocument();
    noIndexControl();
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByRole("region", { name: "Top gainers" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows an error for a 503 and recovers on Try again", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json(payload("open")));
    vi.stubGlobal("fetch", fetchMock);
    render(<MarketOverview />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The market overview is unavailable right now.",
    );
    noIndexControl();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("S&P 500")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows an error when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    render(<MarketOverview />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});

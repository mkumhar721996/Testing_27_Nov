import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MarketOverview } from "./market-overview";

const index = (name: string, value: number, change: number, asOf: string) => ({
  name,
  value,
  change_percent: change,
  as_of: asOf,
});

const mover = (ticker: string, change: number, asOf: string, exchange = "Nasdaq", type = "Common stock") => ({
  ticker,
  name: `${ticker} Inc.`,
  exchange,
  type,
  price: 10.5,
  change_percent: change,
  as_of: asOf,
});

function payload(state: "open" | "closed", movers = true) {
  const asOf = state === "open" ? "2026-12-09T15:45:00Z" : "2026-12-08T21:00:00Z";
  return {
    market_state: state,
    delay_minutes: state === "open" ? 15 : null,
    as_of: asOf,
    indices: [
      index("S&P 500", 5982.34, 0.62, asOf),
      index("Dow Jones Industrial Average", 43871.12, 0.28, asOf),
      index("Nasdaq Composite", 19644.81, -0.37, asOf),
    ],
    gainers: movers
      ? ["RIVN", "CHWY", "SOXL", "LULU", "DKNG"].map((t, i) =>
          mover(t, 12 - i, asOf, i === 1 ? "NYSE" : "Nasdaq", i === 2 ? "ETF" : "Common stock"),
        )
      : [],
    losers: movers
      ? ["PTON", "SQQQ", "WBA", "HPQ", "KMX"].map((t, i) => mover(t, -10 + i, asOf))
      : [],
  };
}

function stubFetch(...responses: Array<Response | Error>) {
  const fn = vi.fn();
  for (const r of responses) {
    if (r instanceof Error) fn.mockRejectedValueOnce(r);
    else fn.mockResolvedValueOnce(r);
  }
  vi.stubGlobal("fetch", fn);
  return fn;
}

const noControls = () => {
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByRole("tab")).toBeNull();
  expect(screen.queryByRole("radio")).toBeNull();
};

afterEach(() => vi.unstubAllGlobals());

describe("Market overview component", () => {
  it("shows the loading state first", () => {
    stubFetch(Response.json(payload("open")));
    const { container } = render(<MarketOverview />);
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Loading the market overview…");
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThan(0);
    noControls();
  });

  it("shows indices, gainers and losers while the market is open", async () => {
    const fetchMock = stubFetch(Response.json(payload("open")));
    render(<MarketOverview />);
    expect(await screen.findByText("S&P 500")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/market-overview", expect.anything());
    expect(screen.getByText("Dow Jones Industrial Average")).toBeInTheDocument();
    expect(screen.getByText("Nasdaq Composite")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Top gainers" })).getAllByRole("listitem")).toHaveLength(5);
    expect(within(screen.getByRole("region", { name: "Top losers" })).getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByRole("status")).toHaveTextContent("Prices are delayed about 15 minutes");
    expect(screen.getByRole("status")).toHaveTextContent("9 Dec 2026, 10:45 AM ET");
    expect(screen.getAllByText("Delayed about 15 minutes")).toHaveLength(3);
    expect(screen.getByText("Up +0.62%")).toBeInTheDocument();
    expect(screen.getByText("Down −0.37%")).toBeInTheDocument();
    noControls();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("shows each mover's exchange and type from the payload", async () => {
    stubFetch(Response.json(payload("open")));
    render(<MarketOverview />);
    const gainers = within(await screen.findByRole("region", { name: "Top gainers" }));
    const chewy = gainers.getByText("CHWY").closest("li")!;
    expect(within(chewy).getByText("NYSE")).toBeInTheDocument();
    expect(within(chewy).getByText("Common stock")).toBeInTheDocument();
    const soxl = gainers.getByText("SOXL").closest("li")!;
    expect(within(soxl).getByText("ETF")).toBeInTheDocument();
  });

  it("shows the last close with date and time when the market is closed", async () => {
    stubFetch(Response.json(payload("closed")));
    render(<MarketOverview />);
    await screen.findByText("S&P 500");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Market is closed. Showing the last close from 8 Dec 2026, 4:00 PM ET",
    );
    expect(screen.getAllByText("Closed 8 Dec 2026, 4:00 PM ET")).toHaveLength(3 + 10);
    expect(screen.getByText("Biggest percentage gains at the last close")).toBeInTheDocument();
    noControls();
  });

  it("shows the indices and an empty state when there are no movers, and checks again", async () => {
    const fetchMock = stubFetch(
      Response.json(payload("closed", false)),
      Response.json(payload("closed")),
    );
    render(<MarketOverview />);
    expect(await screen.findByText("No top movers to show yet")).toBeInTheDocument();
    expect(screen.getByText("S&P 500")).toBeInTheDocument();
    noControls();
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByRole("region", { name: "Top gainers" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows an error for a 503 and recovers on Try again", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 503 }), Response.json(payload("open")));
    render(<MarketOverview />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The market overview is unavailable right now.",
    );
    noControls();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("S&P 500")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows the error state when the request is rejected", async () => {
    stubFetch(new Error("offline"));
    render(<MarketOverview />);
    expect(await screen.findByRole("alert")).toHaveTextContent("unavailable right now");
  });
});

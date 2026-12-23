import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HistoryResponse } from "@/lib/stocks";
import { PriceChart } from "./price-chart";

const history = (range: HistoryResponse["range"], closes: number[]): HistoryResponse => ({
  symbol: "AAPL",
  range,
  freshness: "fresh",
  points: closes.map((close, i) => ({
    t: new Date(Date.UTC(2026, 11, 22, 14, 30 + i * 30)).toISOString(),
    close,
  })),
});

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => fetchMock.mockReset());

describe("PriceChart", () => {
  it("offers exactly five ranges and fetches the one chosen", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => history("1M", [1, 3, 2]) });
    render(<PriceChart symbol="AAPL" initial={history("1D", [10, 12, 11])} />);

    const group = screen.getByRole("group", { name: "Chart range" });
    expect(
      within(group)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["1 day", "1 week", "1 month", "1 year", "5 years"]);
    expect(screen.getByRole("button", { name: "1 day" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "1 month" }));

    expect(fetchMock).toHaveBeenCalledWith("/api/stocks/AAPL/history?range=1M", expect.anything());
    expect(screen.getByRole("button", { name: "1 month" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "1 day" })).toHaveAttribute("aria-pressed", "false");
    expect(await screen.findByRole("img", { name: /Past month/ })).toBeInTheDocument();
  });

  it("draws the chart with its range label and axis figures", () => {
    render(<PriceChart symbol="AAPL" initial={history("1D", [10, 12, 11])} />);
    expect(screen.getByRole("heading", { name: "Price history" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Today, 9:30 AM to 4:00 PM/ })).toBeInTheDocument();
    expect(screen.getByText("12.00")).toBeInTheDocument();
    expect(screen.getByText("10.00")).toBeInTheDocument();
  });

  it("shows a calm message, not an alert, when a range cannot be loaded", async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) });
    render(<PriceChart symbol="AAPL" initial={history("1D", [10, 12])} />);
    fireEvent.click(screen.getByRole("button", { name: "1 year" }));
    await waitFor(() =>
      expect(screen.getByText("The chart could not be loaded. Try another range.")).toBeInTheDocument(),
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows an empty state when there is no history", () => {
    render(
      <PriceChart
        symbol="AAPL"
        initial={{ symbol: "AAPL", range: "1D", freshness: "unavailable", points: [] }}
      />,
    );
    expect(screen.getByText("Price history is not available right now.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
});

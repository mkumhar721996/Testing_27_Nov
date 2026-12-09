import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { StockSearch } from "./stock-search";

const AAPL = { ticker: "AAPL", name: "Apple Inc.", security_type: "common_stock", exchange: "Nasdaq" };
const SPY = { ticker: "SPY", name: "SPDR S&P 500 ETF Trust", security_type: "etf", exchange: "NYSE" };
const LABEL = "Ticker or company name";

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  push.mockReset();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

describe("StockSearch", () => {
  it("shows the prompt and chips that run a search", async () => {
    fetchMock.mockResolvedValue(Response.json([SPY]));
    const user = userEvent.setup();
    render(<StockSearch />);
    expect(screen.getByText("Search for a stock")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "SPY" }));
    expect(fetchMock).toHaveBeenCalledWith("/api/securities/search?q=SPY");
    expect(await screen.findByText("SPDR S&P 500 ETF Trust")).toBeInTheDocument();
    expect(screen.getByLabelText(LABEL)).toHaveValue("SPY");
  });

  it("lists results with exchange and type and opens the selected stock", async () => {
    fetchMock.mockResolvedValue(Response.json([AAPL]));
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(screen.getByLabelText(LABEL), "AAPL{enter}");
    const row = await screen.findByRole("button", { name: /AAPL/ });
    expect(row).toHaveTextContent("Apple Inc.");
    expect(row).toHaveTextContent("Nasdaq");
    expect(row).toHaveTextContent("Common stock");
    expect(screen.getByText(/1 stock matched/)).toBeInTheDocument();
    await user.click(row);
    expect(push).toHaveBeenCalledWith("/stocks/AAPL");
  });

  it("says how many stocks matched", async () => {
    fetchMock.mockResolvedValue(Response.json([AAPL, SPY]));
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(screen.getByLabelText(LABEL), "a{enter}");
    expect(await screen.findByText(/2 stocks matched/)).toBeInTheDocument();
  });

  it("shows the empty state and Clear search resets", async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(screen.getByLabelText(LABEL), "zzzz{enter}");
    expect(await screen.findByText("No stocks matched your search")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByText("Search for a stock")).toBeInTheDocument();
    expect(screen.getByLabelText(LABEL)).toHaveValue("");
  });

  it("shows a loading state while searching", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(screen.getByLabelText(LABEL), "aapl{enter}");
    expect(await screen.findByText("Searching stocks…")).toBeInTheDocument();
    expect(document.querySelectorAll(".skeleton")).toHaveLength(3);
  });

  it("keeps the text on error and Try again repeats the call", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 502 }));
    fetchMock.mockResolvedValueOnce(Response.json([AAPL]));
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(screen.getByLabelText(LABEL), "aapl{enter}");
    expect(await screen.findByText("Search is unavailable right now.")).toBeInTheDocument();
    expect(screen.getByLabelText(LABEL)).toHaveValue("aapl");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: /AAPL/ })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not call the API for a blank search", async () => {
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(screen.getByLabelText(LABEL), "   {enter}");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

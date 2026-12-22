import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { StockSearch } from "./stock-search";

const AAPL = { ticker: "AAPL", name: "Apple Inc.", security_type: "common_stock", exchange: "Nasdaq" };
const SPY = { ticker: "SPY", name: "SPDR S&P 500 ETF Trust", security_type: "etf", exchange: "NYSE" };

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  push.mockReset();
  fetchMock = vi.fn().mockResolvedValue(Response.json([AAPL]));
  vi.stubGlobal("fetch", fetchMock);
});

const field = () => screen.getByLabelText("Ticker or company name");

describe("StockSearch", () => {
  it("shows the prompt and suggestion chips by default; a chip runs a search", async () => {
    const user = userEvent.setup();
    render(<StockSearch />);
    expect(screen.getByText("Search for a stock")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Coca-Cola" }));
    expect(fetchMock).toHaveBeenCalledWith("/api/securities/search?q=Coca-Cola");
    expect(field()).toHaveValue("Coca-Cola");
  });

  it("lists a result with its exchange and type, and opens its detail page", async () => {
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(field(), "AAPL{enter}");
    const row = await screen.findByRole("button", { name: /AAPL/ });
    expect(row).toHaveTextContent("Apple Inc.");
    expect(row).toHaveTextContent("Nasdaq");
    expect(row).toHaveTextContent("Common stock");
    expect(screen.getByText(/1 stock matched/)).toBeInTheDocument();
    await user.click(row);
    expect(push).toHaveBeenCalledWith("/stocks/AAPL");
  });

  it("uses the plural for several results", async () => {
    fetchMock.mockResolvedValue(Response.json([AAPL, SPY]));
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(field(), "a{enter}");
    expect(await screen.findByText(/2 stocks matched/)).toBeInTheDocument();
  });

  it("shows the no-match message and Clear search resets", async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(field(), "zzzz{enter}");
    expect(await screen.findByText("No stocks matched your search")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(field()).toHaveValue("");
    expect(screen.getByText("Search for a stock")).toBeInTheDocument();
  });

  it("shows a loading state while the search is pending", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    const { container } = render(<StockSearch />);
    await user.type(field(), "aapl{enter}");
    expect(await screen.findByText("Searching stocks…")).toBeInTheDocument();
    expect(container.querySelectorAll(".skeleton")).toHaveLength(3);
  });

  it("keeps the text on error and Try again repeats the call", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 502 }));
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(field(), "aapl{enter}");
    expect(await screen.findByText("Search is unavailable right now.")).toBeInTheDocument();
    expect(field()).toHaveValue("aapl");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: /AAPL/ })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not call the API for a blank search", async () => {
    const user = userEvent.setup();
    render(<StockSearch />);
    await user.type(field(), "   {enter}");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

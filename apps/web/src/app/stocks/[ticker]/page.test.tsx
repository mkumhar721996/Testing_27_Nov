import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiGet = vi.fn();
const redirect = vi.fn((to: string) => {
  throw new Error(`redirect:${to}`);
});
vi.mock("@/lib/api", () => ({ apiGet: (path: string) => apiGet(path) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirect(to) }));
vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));

import StockPage from "./page";

const params = (ticker: string) => ({ params: Promise.resolve({ ticker }) });

beforeEach(() => {
  apiGet.mockReset();
  redirect.mockClear();
});

describe("Stock detail page", () => {
  it("shows the selected stock", async () => {
    apiGet.mockResolvedValue(
      Response.json({
        ticker: "AAPL",
        name: "Apple Inc.",
        security_type: "common_stock",
        exchange: "Nasdaq",
      }),
    );
    render(await StockPage(params("AAPL")));
    expect(apiGet).toHaveBeenCalledWith("/securities/AAPL");
    expect(screen.getByRole("heading", { name: "Apple Inc." })).toBeInTheDocument();
    expect(screen.getByText("AAPL")).toBeInTheDocument();
    expect(screen.getByText("Nasdaq")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to search/ })).toHaveAttribute("href", "/stocks");
  });

  it("says the stock was not found on a 404", async () => {
    apiGet.mockResolvedValue(new Response(null, { status: 404 }));
    render(await StockPage(params("TCEHY")));
    expect(screen.getByText("We could not find that stock")).toBeInTheDocument();
  });

  it("redirects to sign in on a 401", async () => {
    apiGet.mockResolvedValue(new Response(null, { status: 401 }));
    await expect(StockPage(params("AAPL"))).rejects.toThrow("redirect:/signin");
  });

  it("shows an error when the API fails", async () => {
    apiGet.mockResolvedValue(new Response(null, { status: 500 }));
    render(await StockPage(params("AAPL")));
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});

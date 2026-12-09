import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiGet = vi.fn();
const redirect = vi.fn((to: string) => {
  throw new Error(`redirect:${to}`);
});
vi.mock("@/lib/api", () => ({ apiGet: (path: string) => apiGet(path) }));
vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirect(to) }));

import StockPage from "./page";

const AAPL = { ticker: "AAPL", name: "Apple Inc.", security_type: "common_stock", exchange: "Nasdaq" };
const params = (ticker: string) => ({ params: Promise.resolve({ ticker }) });

beforeEach(() => {
  apiGet.mockReset();
});

describe("Stock detail page", () => {
  it("shows the selected stock", async () => {
    apiGet.mockResolvedValue(Response.json(AAPL));
    render(await StockPage(params("AAPL")));
    expect(apiGet).toHaveBeenCalledWith("/securities/AAPL");
    expect(screen.getByRole("heading", { name: "Apple Inc." })).toBeInTheDocument();
    expect(screen.getByText("AAPL")).toBeInTheDocument();
    expect(screen.getByText("Nasdaq")).toBeInTheDocument();
    expect(screen.getByText("Common stock")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to search/ })).toHaveAttribute("href", "/stocks");
  });

  it("shows a not found message for an unknown stock", async () => {
    apiGet.mockResolvedValue(new Response(null, { status: 404 }));
    render(await StockPage(params("TCEHY")));
    expect(screen.getByText("We could not find that stock")).toBeInTheDocument();
  });

  it("goes to Sign in on 401 and shows an error for other failures", async () => {
    apiGet.mockResolvedValue(new Response(null, { status: 401 }));
    await expect(StockPage(params("AAPL"))).rejects.toThrow("redirect:/signin");
    apiGet.mockResolvedValue(new Response(null, { status: 500 }));
    render(await StockPage(params("AAPL")));
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});

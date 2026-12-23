import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchCategories = vi.fn();
const fetchProviders = vi.fn();
vi.mock("@/lib/catalog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/catalog")>()),
  fetchCategories: (...a: unknown[]) => fetchCategories(...a),
  fetchProviders: (...a: unknown[]) => fetchProviders(...a),
}));

import ProvidersPage from "./page";

const categories = [
  { slug: "cleaning", name: "Cleaning", description: "Home cleans", provider_count: 4 },
  { slug: "plumbing", name: "Plumbing", description: "Leaks", provider_count: 1 },
];
const provider = (id: number, name: string, rating: number | null) => ({
  id,
  name,
  rating,
  review_count: rating ? 10 : 0,
  price_cents: 4500,
  unit: "hour",
  postcodes: ["2000", "2010"],
});

async function renderPage(searchParams: Record<string, string>) {
  render(await ProvidersPage({ searchParams: Promise.resolve(searchParams) }));
}

beforeEach(() => {
  fetchCategories.mockReset().mockResolvedValue(categories);
  fetchProviders.mockReset();
});

describe("Providers page", () => {
  it("lists the categories as links when nothing is searched", async () => {
    await renderPage({});
    const link = screen.getByRole("link", { name: /Cleaning/ });
    expect(link.getAttribute("href")).toContain("category=cleaning");
    expect(screen.getByRole("link", { name: /Plumbing/ })).toHaveTextContent("1 provider");
    expect(screen.getByRole("link", { name: /Plumbing/ })).not.toHaveTextContent("1 providers");
    expect(fetchProviders).not.toHaveBeenCalled();
  });

  it("offers Sign in without needing a session", async () => {
    await renderPage({});
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin");
  });

  it("lists the providers in API order and shows Not rated yet", async () => {
    fetchProviders.mockResolvedValue({
      outcome: "results",
      postcode: "2000",
      category: "cleaning",
      providers: [provider(1, "Harbour", 4.8), provider(2, "Fresh Start", null)],
    });
    await renderPage({ category: "cleaning", postcode: "2000" });
    expect(fetchProviders).toHaveBeenCalledWith({ category: "cleaning", postcode: "2000", sort: "rating" });
    const rows = screen.getAllByTestId("provider-row").map((r) => r.textContent ?? "");
    expect(rows[0]).toContain("Harbour");
    expect(rows[0]).toContain("4.8 of 5");
    expect(rows[0]).toContain("From $45 per hour");
    expect(rows[1]).toContain("Fresh Start");
    expect(rows[1]).toContain("Not rated yet");
    expect(screen.getByRole("heading", { name: "Cleaning near 2000" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("2 providers cover 2000");
  });

  it("marks Highest rated by default and Price when sort=price", async () => {
    fetchProviders.mockResolvedValue({
      outcome: "results",
      postcode: "2000",
      category: "cleaning",
      providers: [provider(1, "Harbour", 4.8)],
    });
    await renderPage({ category: "cleaning", postcode: "2000" });
    expect(screen.getByText("Highest rated", { selector: "[role=menuitemradio]" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("passes the price sort through", async () => {
    fetchProviders.mockResolvedValue({
      outcome: "results",
      postcode: "2000",
      category: "cleaning",
      providers: [provider(1, "Harbour", 4.8)],
    });
    await renderPage({ category: "cleaning", postcode: "2000", sort: "price" });
    expect(fetchProviders).toHaveBeenCalledWith({ category: "cleaning", postcode: "2000", sort: "price" });
    expect(screen.getByText("Price, lowest first", { selector: "[role=menuitemradio]" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("rethrows when the catalog is unavailable so error.tsx shows", async () => {
    fetchProviders.mockRejectedValue(new Error("down"));
    await expect(
      ProvidersPage({ searchParams: Promise.resolve({ category: "cleaning" }) }),
    ).rejects.toThrow("down");
  });
});

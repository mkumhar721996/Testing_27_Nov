import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchCategories = vi.fn();
const fetchProviders = vi.fn();
vi.mock("@/lib/catalog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/catalog")>()),
  fetchCategories: (...a: unknown[]) => fetchCategories(...a),
  fetchProviders: (...a: unknown[]) => fetchProviders(...a),
}));

import ProvidersPage from "@/app/providers/page";

async function renderOutcome(outcome: "no_results" | "no_coverage", postcode: string) {
  fetchCategories.mockResolvedValue([]);
  fetchProviders.mockResolvedValue({ outcome, postcode, category: "plumbing", providers: [] });
  render(await ProvidersPage({ searchParams: Promise.resolve({ category: "plumbing", postcode }) }));
}

beforeEach(() => vi.clearAllMocks());

describe("Catalog empty views", () => {
  it("shows the no-results view for a covered address, not the no-coverage view", async () => {
    await renderOutcome("no_results", "2000");
    expect(screen.getByText(/match this search/)).toBeInTheDocument();
    expect(screen.getByText(/cover 2000/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Clear filters" })).toHaveAttribute("href", "/providers");
    expect(screen.getByRole("link", { name: "Change search" })).toHaveAttribute(
      "href",
      "/providers?category=plumbing&postcode=2000#search",
    );
    expect(screen.queryByText(/No provider covers/)).not.toBeInTheDocument();
  });

  it("shows only the no-coverage view for an uncovered address", async () => {
    await renderOutcome("no_coverage", "4650");
    expect(screen.getByText(/No provider covers 4650/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Clear filters" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Change search" })).toBeInTheDocument();
    expect(screen.queryByText(/match this search/)).not.toBeInTheDocument();
  });
});

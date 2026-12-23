import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));
const apiFetch = vi.fn();
vi.mock("@/lib/api", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }));

import OrganizationsPage from "./page";

const orgs = [
  { id: "org-acme", name: "Acme Ltd", role: "admin" },
  { id: "org-studio", name: "Studio North", role: "member" },
];

beforeEach(() => {
  apiFetch.mockReset();
  apiFetch.mockResolvedValue(Response.json(orgs));
});

async function renderPage(joined?: string) {
  render(await OrganizationsPage({ searchParams: Promise.resolve({ joined }) }));
}

describe("Organizations page", () => {
  it("shows the page title", async () => {
    await renderPage();
    expect(screen.getByRole("heading", { name: "Organizations" })).toBeInTheDocument();
  });

  it("offers invite only on an organization the person administers", async () => {
    await renderPage();
    expect(screen.getAllByRole("button", { name: /invite members/i })).toHaveLength(1);
    expect(screen.queryByRole("form", { name: /invite members/i })).not.toBeInTheDocument();
  });

  it("shows no invite control to a plain member", async () => {
    apiFetch.mockResolvedValue(Response.json([orgs[1]]));
    await renderPage();
    expect(screen.queryByRole("button", { name: /invite members/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("form", { name: /invite members/i })).not.toBeInTheDocument();
  });

  it("keeps the empty state with no organizations", async () => {
    apiFetch.mockResolvedValue(Response.json([]));
    await renderPage();
    expect(screen.getByText("Your organizations will appear here.")).toBeInTheDocument();
  });

  it("confirms an accepted invitation", async () => {
    await renderPage("org-acme");
    expect(screen.getByRole("status")).toHaveTextContent(
      "You accepted the invitation and are now a member of Acme Ltd.",
    );
  });
});

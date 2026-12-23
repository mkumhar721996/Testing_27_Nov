import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null, apiFetch: vi.fn() }));
vi.mock("@/components/app-top-bar", () => ({ AppTopBar: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const getOrganizations = vi.fn();
vi.mock("@/lib/organizations-api", () => ({ getOrganizations: () => getOrganizations() }));

import type { OrganizationItem } from "@/lib/organizations-api";
import OrganizationsPage from "./page";

const A: OrganizationItem = { id: "a", name: "Acme Ltd", role: "admin", member_count: 12, active: false };
const B: OrganizationItem = { id: "b", name: "Studio North", role: "member", member_count: 4, active: false };

beforeEach(() => {
  getOrganizations.mockReset();
});

describe("Organizations page", () => {
  it("shows the page title", async () => {
    getOrganizations.mockResolvedValue([]);
    render(await OrganizationsPage());
    expect(screen.getByRole("heading", { name: "Organizations" })).toBeInTheDocument();
  });

  it("lands on the active organization, badged Active", async () => {
    getOrganizations.mockResolvedValue([{ ...A, active: true }, B]);
    render(await OrganizationsPage());
    expect(screen.getAllByText("Active")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Acme Ltd is the active organization" })).toBeDisabled();
  });

  it("asks to choose when several organizations and none is active", async () => {
    getOrganizations.mockResolvedValue([A, B]);
    render(await OrganizationsPage());
    expect(screen.getByText(/Choose which to open/)).toBeInTheDocument();
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/organizations" }));

import AppLayout from "./layout";

describe("App layout", () => {
  it("renders the shared bar with all five links above the page", () => {
    render(
      <AppLayout>
        <p>child</p>
      </AppLayout>,
    );
    for (const name of ["Organizations", "Expenses", "Categories & Budgets", "Approvals", "Reports"]) {
      expect(screen.getByRole("link", { name })).toBeInTheDocument();
    }
    expect(screen.getByText("child")).toBeInTheDocument();
  });
});

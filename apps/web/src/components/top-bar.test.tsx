import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./session-watcher", () => ({ SessionWatcher: () => null }));

import { TopBar } from "./top-bar";

describe("TopBar", () => {
  it("shows the current organization's name in the header", () => {
    render(<TopBar activeOrganization={{ name: "Acme Ltd" }} />);
    const chip = screen.getByRole("status", { name: "Current organization: Acme Ltd" });
    expect(chip).toHaveTextContent("Acme Ltd");
    expect(screen.getByText("Expense Tracker")).toBeInTheDocument();
  });

  it("shows only the product name when no organization is active", () => {
    render(<TopBar activeOrganization={null} />);
    expect(screen.getByText("Expense Tracker")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows only the product name without the prop", () => {
    render(<TopBar />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});

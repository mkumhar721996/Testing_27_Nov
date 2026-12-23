import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./session-watcher", () => ({ SessionWatcher: () => null }));
const getActiveOrganization = vi.fn();
vi.mock("@/lib/organizations-api", () => ({
  getActiveOrganization: () => getActiveOrganization(),
}));

import { AppTopBar } from "./app-top-bar";

beforeEach(() => {
  getActiveOrganization.mockReset();
});

describe("AppTopBar", () => {
  it("shows the active organization's name", async () => {
    getActiveOrganization.mockResolvedValue({ name: "Studio North" });
    render(await AppTopBar());
    expect(
      screen.getByRole("status", { name: "Current organization: Studio North" }),
    ).toBeInTheDocument();
  });

  it("shows only the product name when there is none", async () => {
    getActiveOrganization.mockResolvedValue(null);
    render(await AppTopBar());
    expect(screen.getByText("Expense Tracker")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("degrades to the product name when the lookup fails", async () => {
    getActiveOrganization.mockRejectedValue(new Error("down"));
    render(await AppTopBar());
    expect(screen.getByText("Expense Tracker")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});

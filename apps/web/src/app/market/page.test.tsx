import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));
vi.mock("@/components/market-overview", () => ({ MarketOverview: () => <p>overview body</p> }));

import MarketPage from "./page";

describe("Market page", () => {
  it("shows the title and the overview, with no index selector", () => {
    render(<MarketPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Market overview" })).toBeInTheDocument();
    expect(screen.getByText("overview body")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
  });
});

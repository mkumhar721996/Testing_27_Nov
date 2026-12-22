import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/top-bar", () => ({ TopBar: () => <header>top bar</header> }));
vi.mock("@/components/market-overview", () => ({ MarketOverview: () => <p>overview body</p> }));

import MarketPage from "./page";

describe("Market page", () => {
  it("shows the title, the intro and the overview", () => {
    render(<MarketPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Market overview" })).toBeInTheDocument();
    expect(screen.getByText(/How the main US indices are doing/)).toBeInTheDocument();
    expect(screen.getByText("overview body")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});

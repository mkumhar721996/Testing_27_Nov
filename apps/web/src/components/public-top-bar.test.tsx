import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PublicTopBar } from "./public-top-bar";

vi.mock("./session-watcher", () => ({
  SessionWatcher: () => <div data-testid="session-watcher" />,
}));

describe("PublicTopBar", () => {
  it("shows the product name and a Sign in link, with no session watcher", () => {
    render(<PublicTopBar />);
    expect(screen.getByText("Product")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin");
    expect(screen.queryByTestId("session-watcher")).not.toBeInTheDocument();
  });
});

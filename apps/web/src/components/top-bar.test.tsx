import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./session-watcher", () => ({ SessionWatcher: () => null }));

import { TopBar } from "./top-bar";

describe("TopBar", () => {
  it("links to stock search", () => {
    render(<TopBar />);
    expect(screen.getByRole("link", { name: /Search stocks/ })).toHaveAttribute("href", "/stocks");
  });
});

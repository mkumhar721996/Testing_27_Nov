import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));

import SketchPage from "./page";

describe("Sketch page", () => {
  it("shows the title, the top bar and the empty state", () => {
    render(<SketchPage />);
    expect(screen.getByRole("heading", { name: "Sketch" })).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByText(/Choose a PNG, JPEG or WebP image up to 10 MB/)).toBeInTheDocument();
  });
});

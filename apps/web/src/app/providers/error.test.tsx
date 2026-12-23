import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ErrorState from "./error";

describe("Providers error", () => {
  it("says the results did not load and retries", () => {
    const reset = vi.fn();
    render(<ErrorState error={new Error("down")} reset={reset} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Results didn't load.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalled();
  });
});

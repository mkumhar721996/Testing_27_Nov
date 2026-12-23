import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn() }) }));

import ProviderError from "./error";
import ProviderLoading from "./loading";
import ProviderNotFound from "./not-found";

describe("Provider profile states", () => {
  it("loading is a busy region with four skeleton blocks", () => {
    const { container } = render(<ProviderLoading />);
    const region = screen.getByLabelText("Loading provider profile");
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(container.querySelectorAll(".skeleton")).toHaveLength(4);
  });

  it("error shows the alert and Try again calls reset", () => {
    const reset = vi.fn();
    render(<ProviderError error={new Error("boom")} reset={reset} />);
    expect(screen.getByRole("alert")).toHaveTextContent("This profile didn't load.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalled();
  });

  it("not-found says what happened and offers a way back", () => {
    render(<ProviderNotFound />);
    expect(screen.getByText("This provider isn't available.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to results" })).toBeInTheDocument();
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
  it("shows the title, the message and exactly one add action", () => {
    const onAction = vi.fn();
    render(
      <EmptyState title="Nothing here" message="Things live here." actionLabel="New thing" onAction={onAction} />,
    );
    expect(screen.getByRole("heading", { name: "Nothing here" })).toBeInTheDocument();
    expect(screen.getByText("Things live here.")).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "New thing" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("renders the optional art", () => {
    render(
      <EmptyState title="t" message="m" actionLabel="a" onAction={() => {}} art={<svg aria-label="art" role="img" />} />,
    );
    expect(screen.getByRole("img", { name: "art" })).toBeInTheDocument();
  });
});

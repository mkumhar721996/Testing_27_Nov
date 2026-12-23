import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Loading from "./loading";

describe("Providers loading", () => {
  it("renders four busy skeleton rows", () => {
    const { container } = render(<Loading />);
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(container.querySelectorAll(".skeleton")).toHaveLength(4);
  });
});

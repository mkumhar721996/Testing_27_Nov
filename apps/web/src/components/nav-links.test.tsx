import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const pathname = vi.hoisted(() => ({ current: "/expenses" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

import { NavLinks } from "./nav-links";

const SCREENS = [
  ["Organizations", "/organizations"],
  ["Expenses", "/expenses"],
  ["Categories & Budgets", "/categories-budgets"],
  ["Approvals", "/approvals"],
  ["Reports", "/reports"],
] as const;

describe("NavLinks", () => {
  beforeEach(() => {
    pathname.current = "/expenses";
  });

  it("links all five screens, Reports included", () => {
    render(<NavLinks />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    for (const [name, href] of SCREENS) {
      expect(within(nav).getByRole("link", { name })).toHaveAttribute("href", href);
    }
  });

  it.each(SCREENS)("marks only %s as current on %s", (name, href) => {
    pathname.current = href;
    render(<NavLinks />);
    const current = screen.getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page");
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveAccessibleName(name);
  });

  it("keeps a screen current on a child route", () => {
    pathname.current = "/approvals/42";
    render(<NavLinks />);
    expect(screen.getByRole("link", { name: "Approvals" })).toHaveAttribute("aria-current", "page");
  });
});

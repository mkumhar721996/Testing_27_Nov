import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ApprovalsPage from "./approvals/page";
import CategoriesBudgetsPage from "./categories-budgets/page";
import ExpensesPage from "./expenses/page";
import ReportsPage from "./reports/page";

describe("Placeholder screens", () => {
  it.each([
    ["Expenses", ExpensesPage],
    ["Categories & Budgets", CategoriesBudgetsPage],
    ["Approvals", ApprovalsPage],
    ["Reports", ReportsPage],
  ])("shows the %s screen", (name, Page) => {
    render(<Page />);
    expect(screen.getByRole("heading", { name })).toBeInTheDocument();
  });
});

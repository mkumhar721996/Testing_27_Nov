import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Expense } from "@/lib/expenses";
import { ExpensesView } from "./expenses-view";

const base: Expense = {
  id: "e1",
  organization_id: "org-1",
  owner_sub: "m1",
  amount: "23.50",
  date: "2026-12-14",
  merchant: "Café Berlin",
  category_id: "c2",
  category: "Meals",
  notes: "",
  status: "draft",
  returned: null,
  receipt: null,
  can_edit: true,
  is_owner: true,
};
const submitted: Expense = {
  ...base,
  id: "e2",
  merchant: "Lufthansa",
  category: "Travel",
  amount: "348.00",
  status: "submitted",
  can_edit: false,
};
const others: Expense = { ...base, id: "e3", merchant: "Figma", owner_sub: "m2", is_owner: false };

const org = (role: "admin" | "member") => ({
  id: "org-1",
  name: "Northwind Studio",
  currency: "EUR",
  role,
  member_count: 3,
});

function stubApi(role: "admin" | "member", expenses: Expense[] | Response, extra?: (url: string, init?: RequestInit) => Response | undefined) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const custom = extra?.(url, init);
    if (custom) return custom;
    if (url === "/api/organizations") return Response.json([org(role)]);
    if (url.endsWith("/categories")) return Response.json([{ id: "c2", name: "Meals" }]);
    if (url.endsWith("/expenses")) return expenses instanceof Response ? expenses.clone() : Response.json(expenses);
    return Response.json(base);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("ExpensesView", () => {
  it("shows a loading state while the list is pending", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<ExpensesView orgId="org-1" />);
    expect(screen.getByText("Loading expenses").closest("[aria-busy=true]")).not.toBeNull();
  });

  it("shows an admin every expense with an Owner column", async () => {
    stubApi("admin", [base, others]);
    render(<ExpensesView orgId="org-1" />);
    expect(await screen.findByText("Figma")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Owner" })).toBeInTheDocument();
    expect(screen.getByText(/You see everything as an admin/)).toBeInTheDocument();
    expect(screen.getByText("m2")).toBeInTheDocument();
  });

  it("tells a member that only they and admins see their expenses", async () => {
    stubApi("member", [base]);
    render(<ExpensesView orgId="org-1" />);
    expect(await screen.findByText("Café Berlin")).toBeInTheDocument();
    expect(screen.getByText(/Only you and admins can see them/)).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Owner" })).toBeNull();
  });

  it("offers Edit only on editable expenses and View on the rest", async () => {
    stubApi("member", [base, submitted]);
    render(<ExpensesView orgId="org-1" />);
    const draftRow = (await screen.findByText("Café Berlin")).closest("tr") as HTMLElement;
    const lockedRow = screen.getByText("Lufthansa").closest("tr") as HTMLElement;
    expect(within(draftRow).getByRole("button", { name: "Edit Café Berlin" })).toBeInTheDocument();
    expect(within(lockedRow).getByRole("button", { name: "View Lufthansa" })).toBeInTheDocument();
    expect(within(lockedRow).getByText("Submitted")).toBeInTheDocument();
  });

  it("shows Draft and Returned for a returned expense", async () => {
    stubApi("member", [{ ...base, returned: { by: "a", on: null, reason: "Missing receipt" } }]);
    render(<ExpensesView orgId="org-1" />);
    expect(await screen.findByText("Returned")).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
  });

  it("shows an error with Retry", async () => {
    const fn = stubApi("member", new Response(null, { status: 500 }));
    render(<ExpensesView orgId="org-1" />);
    expect(await screen.findByText("Expenses didn't load")).toBeInTheDocument();
    fn.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(fn).toHaveBeenCalled());
  });

  it("shows the empty state with an Add expense action", async () => {
    stubApi("member", []);
    render(<ExpensesView orgId="org-1" />);
    expect(await screen.findByText("No expenses yet")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Add expense" }).length).toBeGreaterThan(0);
  });

  it("opens the capture form from Add expense", async () => {
    stubApi("member", []);
    render(<ExpensesView orgId="org-1" />);
    await screen.findByText("No expenses yet");
    fireEvent.click(screen.getAllByRole("button", { name: "Add expense" })[0]);
    expect(await screen.findByLabelText(/Merchant/)).toBeInTheDocument();
  });

  it("shows the forbidden state when the API answers 403 to an edit", async () => {
    stubApi("member", [base], (_url, init) =>
      init?.method === "PATCH" ? new Response(null, { status: 403 }) : undefined,
    );
    render(<ExpensesView orgId="org-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Café Berlin" }));
    await screen.findByRole("option", { name: "Meals" });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("You can't edit this expense")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back to expenses" })).toBeInTheDocument();
  });

  it("returns to the list with a success message after a save", async () => {
    stubApi("member", [base]);
    render(<ExpensesView orgId="org-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Café Berlin" }));
    await screen.findByRole("option", { name: "Meals" });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Changes saved. Café Berlin is still a draft.");
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});

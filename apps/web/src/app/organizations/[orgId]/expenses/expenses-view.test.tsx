import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ExpensesView } from "./expenses-view";

const lunch = {
  id: "e1",
  organization_id: "o1",
  owner_sub: "auth0|alice",
  date: "2026-01-10",
  merchant: "Acme Travel",
  category: "Travel",
  amount: "150.00",
  notes: "",
  status: "draft",
};

afterEach(() => vi.unstubAllGlobals());

function stubFetch(...responses: Response[]) {
  const fn = vi.fn();
  for (const r of responses) fn.mockResolvedValueOnce(r);
  fn.mockImplementation(() => Promise.resolve(Response.json({ items: [], categories: [] })));
  vi.stubGlobal("fetch", fn);
  return fn;
}

const list = (items: unknown[] = [lunch], categories = ["Meals", "Travel"]) =>
  Response.json({ items, categories });

const lastUrl = (fn: ReturnType<typeof vi.fn>) => String(fn.mock.calls.at(-1)?.[0]);

function renderView(props: { isAdmin?: boolean } = {}) {
  return render(<ExpensesView orgId="o1" currency="GBP" isAdmin={props.isAdmin ?? false} />);
}

describe("Expenses view", () => {
  it("shows a loading state while the list is pending", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const { container } = renderView();
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
  });

  it("shows an error and retries", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 500 }), list());
    renderView();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Acme Travel")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows a short message and the add-expense action when there are no expenses", async () => {
    stubFetch(list([], []));
    renderView();
    expect(await screen.findByText(/no expenses/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add expense" })).toBeInTheDocument();
  });

  it("shows the filtered empty state, not the add-expense one, when filters match nothing", async () => {
    stubFetch(list(), list([], ["Travel"]));
    renderView();
    await screen.findByText("Acme Travel");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "zzz" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    expect(await screen.findByText("No expenses match these filters")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Add expense" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Export CSV" })).toBeNull();
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeDisabled();
  });

  it("calls onAddExpense from the add-expense button", async () => {
    stubFetch(list());
    const onAddExpense = vi.fn();
    render(<ExpensesView orgId="o1" currency="GBP" isAdmin={false} onAddExpense={onAddExpense} />);
    await screen.findByText("Acme Travel");
    fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
    expect(onAddExpense).toHaveBeenCalled();
  });

  it("typing Acme and pressing Enter requests ?search=Acme", async () => {
    const fetchMock = stubFetch(list(), list());
    renderView();
    await screen.findByText("Acme Travel");
    const search = screen.getByLabelText("Search");
    fireEvent.change(search, { target: { value: "Acme" } });
    fireEvent.submit(search.closest("form") as HTMLFormElement);
    await waitFor(() => expect(lastUrl(fetchMock)).toContain("search=Acme"));
  });

  it("applying category, status, date and amount fields requests all of them", async () => {
    const fetchMock = stubFetch(list(), list());
    renderView();
    await screen.findByText("Acme Travel");
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Travel" } });
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "draft" } });
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-01-31" } });
    fireEvent.change(screen.getByLabelText("Min amount"), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText("Max amount"), { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    await waitFor(() => expect(lastUrl(fetchMock)).toContain("status=draft"));
    const url = lastUrl(fetchMock);
    for (const part of [
      "/api/organizations/o1/expenses?",
      "category=Travel",
      "date_from=2026-01-01",
      "date_to=2026-01-31",
      "amount_min=20",
      "amount_max=150",
    ]) {
      expect(url).toContain(part);
    }
  });

  it("export link carries the applied filters, not the unapplied draft ones", async () => {
    stubFetch(list(), list());
    renderView();
    await screen.findByText("Acme Travel");
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "draft" } });
    expect(screen.getByRole("link", { name: "Export CSV" })).not.toHaveAttribute(
      "href",
      expect.stringContaining("status=draft"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Export CSV" })).toHaveAttribute(
        "href",
        expect.stringContaining("status=draft"),
      ),
    );
    expect(screen.getByRole("link", { name: "Export CSV" })).toHaveAttribute(
      "href",
      expect.stringContaining("/api/organizations/o1/expenses/export?"),
    );
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "approved" } });
    expect(screen.getByRole("link", { name: "Export CSV" })).toHaveAttribute(
      "href",
      expect.stringContaining("status=draft"),
    );
  });

  it("formats the amount in the organization currency", async () => {
    stubFetch(list());
    renderView();
    expect(await screen.findByText(/£150\.00/)).toBeInTheDocument();
  });

  it("admin sees an Owner column and a member does not", async () => {
    stubFetch(list());
    const admin = renderView({ isAdmin: true });
    await screen.findByText("Acme Travel");
    expect(screen.getByRole("columnheader", { name: "Owner" })).toBeInTheDocument();
    admin.unmount();
    stubFetch(list());
    renderView({ isAdmin: false });
    await screen.findByText("Acme Travel");
    expect(screen.queryByRole("columnheader", { name: "Owner" })).toBeNull();
  });
});

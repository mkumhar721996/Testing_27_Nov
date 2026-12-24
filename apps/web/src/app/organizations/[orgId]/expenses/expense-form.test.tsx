import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Expense } from "@/lib/expenses";
import { ExpenseForm } from "./expense-form";

const categories = [
  { id: "c1", name: "Travel" },
  { id: "c2", name: "Meals" },
];

const draft: Expense = {
  id: "e1",
  organization_id: "org-1",
  owner_sub: "m1",
  amount: "23.50",
  date: "2026-12-14",
  merchant: "Café Berlin",
  category_id: "c2",
  category: "Meals",
  notes: "Lunch",
  status: "draft",
  returned: null,
  receipt: null,
  can_edit: true,
  is_owner: true,
};

type Handler = (url: string, init?: RequestInit) => Response | undefined;

function stubFetch(handler: Handler = () => undefined) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const custom = handler(url, init);
    if (custom) return custom;
    if (url.endsWith("/categories")) return Response.json(categories);
    return Response.json(draft, { status: init?.method === "POST" ? 201 : 200 });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const writes = (fn: ReturnType<typeof stubFetch>) =>
  fn.mock.calls.filter(([, init]) => init?.method === "POST" || init?.method === "PATCH");

function setup(expense: Expense | null = null) {
  const props = { onDone: vi.fn(), onCancel: vi.fn(), onForbidden: vi.fn() };
  render(<ExpenseForm orgId="org-1" currency="EUR" expense={expense} {...props} />);
  return props;
}

const set = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function fillAllButNotes() {
  await screen.findByRole("option", { name: "Travel" });
  set(/Amount in EUR/, "23.50");
  set(/^Date/, "2026-12-14");
  set(/^Merchant/, "Café Berlin");
  set(/^Category/, "c2");
}

afterEach(() => vi.unstubAllGlobals());

describe("ExpenseForm", () => {
  it("shows an error beside each required field and saves nothing when they are empty", async () => {
    const fetchMock = stubFetch();
    setup();
    await screen.findByRole("option", { name: "Travel" });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    for (const label of [/Amount in EUR/, /^Date/, /^Merchant/, /^Category/]) {
      expect(screen.getByLabelText(label)).toHaveAttribute("aria-invalid", "true");
    }
    expect(document.querySelectorAll(".field-error:not([hidden])").length).toBe(4);
    expect(writes(fetchMock)).toHaveLength(0);
    expect(screen.getByLabelText(/Amount in EUR/)).toHaveFocus();
  });

  it("saves a new expense without notes as a draft", async () => {
    const fetchMock = stubFetch();
    const props = setup();
    await fillAllButNotes();
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(props.onDone).toHaveBeenCalledWith("Expense saved as a draft."));
    const [url, init] = writes(fetchMock)[0];
    expect(url).toBe("/api/organizations/org-1/expenses");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      amount: "23.50",
      date: "2026-12-14",
      merchant: "Café Berlin",
      category_id: "c2",
      notes: "",
    });
  });

  it("uploads the staged receipt after saving", async () => {
    const fetchMock = stubFetch();
    const props = setup();
    await fillAllButNotes();
    const file = new File(["%PDF-"], "r.pdf", { type: "application/pdf" });
    fireEvent.change(document.querySelector("input[type=file]") as HTMLInputElement, {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(props.onDone).toHaveBeenCalled());
    const [url, init] = writes(fetchMock)[1];
    expect(url).toBe("/api/organizations/org-1/expenses/e1/receipt?filename=r.pdf");
    expect((init?.headers as Record<string, string>)["Content-Type"]).toBe("application/pdf");
  });

  it("stays on the saved expense with the error beside the drop area when the receipt is refused", async () => {
    stubFetch((url) =>
      url.includes("/receipt") ? Response.json({ detail: "Receipts can be up to 10 MB." }, { status: 413 }) : undefined,
    );
    const props = setup();
    await fillAllButNotes();
    const file = new File(["%PDF-"], "r.pdf", { type: "application/pdf" });
    fireEvent.change(document.querySelector("input[type=file]") as HTMLInputElement, {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Receipts can be up to 10 MB.");
    expect(props.onDone).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });

  it("the owner edits the merchant with PATCH", async () => {
    const fetchMock = stubFetch();
    const props = setup(draft);
    await screen.findByRole("option", { name: "Travel" });
    set(/^Merchant/, "Hotel Mitte");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(props.onDone).toHaveBeenCalledWith("Changes saved. Hotel Mitte is still a draft."),
    );
    const [url, init] = writes(fetchMock)[0];
    expect(url).toBe("/api/organizations/org-1/expenses/e1");
    expect(init?.method).toBe("PATCH");
    expect(JSON.parse(init?.body as string).merchant).toBe("Hotel Mitte");
  });

  it("an admin edits another member's draft and is told so", async () => {
    const fetchMock = stubFetch();
    setup({ ...draft, owner_sub: "m2", is_owner: false });
    await screen.findByRole("option", { name: "Travel" });
    expect(screen.getByText("Editing as an admin.")).toBeInTheDocument();
    set(/^Merchant/, "Hotel Mitte");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(writes(fetchMock)).toHaveLength(1));
    expect(writes(fetchMock)[0][1]?.method).toBe("PATCH");
  });

  it("locks a submitted expense", async () => {
    stubFetch();
    setup({ ...draft, status: "submitted", can_edit: false });
    await screen.findByRole("option", { name: "Travel" });
    expect(screen.getByText("Submitted expenses are locked.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Merchant/)).toBeDisabled();
    expect(screen.getByLabelText(/Amount in EUR/)).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
    expect(screen.getByRole("button", { name: "Back to expenses" })).toBeInTheDocument();
  });

  it("shows a returned expense as a draft with the reason", async () => {
    stubFetch();
    setup({
      ...draft,
      returned: { by: "admin", on: "2026-12-22T10:00:00Z", reason: "The receipt is missing." },
    });
    await screen.findByRole("option", { name: "Travel" });
    expect(screen.getByText("Returned for changes.")).toBeInTheDocument();
    expect(screen.getByText(/The receipt is missing\./)).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Merchant/)).toBeEnabled();
  });

  it("offers exactly the organization's categories plus a placeholder", async () => {
    stubFetch();
    setup();
    const select = screen.getByLabelText(/^Category/);
    await screen.findByRole("option", { name: "Travel" });
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Choose a category",
      "Travel",
      "Meals",
    ]);
  });

  it("reports a 403 from the API", async () => {
    stubFetch((_url, init) => (init?.method === "PATCH" ? new Response(null, { status: 403 }) : undefined));
    const props = setup(draft);
    await screen.findByRole("option", { name: "Travel" });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(props.onForbidden).toHaveBeenCalled());
  });
});

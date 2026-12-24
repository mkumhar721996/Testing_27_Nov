import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { OrganizationsView } from "./organizations-view";

const acme = { id: "1", name: "Acme Ltd", currency: "USD", role: "admin", member_count: 12 };
const studio = { id: "2", name: "Studio North", currency: "EUR", role: "member", member_count: 4 };

afterEach(() => vi.unstubAllGlobals());

function stubFetch(...responses: Response[]) {
  const fn = vi.fn();
  for (const r of responses) fn.mockResolvedValueOnce(r);
  vi.stubGlobal("fetch", fn);
  return fn;
}

const userEvent = {
  setup: () => ({
    click: async (el: HTMLElement) => void fireEvent.click(el),
    type: async (el: HTMLElement, value: string) => void fireEvent.change(el, { target: { value } }),
    selectOptions: async (el: HTMLElement, value: string) =>
      void fireEvent.change(el, { target: { value } }),
  }),
};

async function openForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click((await screen.findAllByRole("button", { name: "New organization" }))[0]);
}

describe("Organizations view", () => {
  it("shows a loading state while the list is pending", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<OrganizationsView />);
    expect(screen.getByText("Loading your organizations.")).toBeInTheDocument();
  });

  it("renders every organization returned", async () => {
    stubFetch(Response.json([acme, studio]));
    render(<OrganizationsView />);
    expect(await screen.findByText("Acme Ltd")).toBeInTheDocument();
    expect(screen.getByText("Studio North")).toBeInTheDocument();
    expect(screen.queryByText("Northwind")).toBeNull();
  });

  it("shows an error and retries", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 500 }), Response.json([acme]));
    const user = userEvent.setup();
    render(<OrganizationsView />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not load your organizations.",
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Acme Ltd")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows the empty state with a message and exactly one add action", async () => {
    stubFetch(Response.json([]));
    const { container } = render(<OrganizationsView />);
    expect(await screen.findByRole("heading", { name: "No organizations yet" })).toBeInTheDocument();
    expect(container.querySelector(".empty-state")).toBeInTheDocument();
    expect(screen.getByText(/lists the organizations you belong to/i)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /new organization/i })).toHaveLength(1);
  });

  it("opens the create form from the empty state action", async () => {
    stubFetch(Response.json([]));
    const user = userEvent.setup();
    render(<OrganizationsView />);
    await screen.findByRole("heading", { name: "No organizations yet" });
    await user.click(screen.getByRole("button", { name: /new organization/i }));
    expect(screen.getByLabelText("Organization name")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "No organizations yet" })).toBeNull();
  });

  it("shows no empty state when the user belongs to an organization", async () => {
    stubFetch(Response.json([acme]));
    const { container } = render(<OrganizationsView />);
    expect(await screen.findByText("Acme Ltd")).toBeInTheDocument();
    expect(container.querySelector(".empty-state")).toBeNull();
  });

  it("shows the currency as text and offers no control to change it", async () => {
    stubFetch(Response.json([acme]));
    render(<OrganizationsView />);
    expect(await screen.findByText(/Currency USD, fixed at creation/)).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /currency/i })).toBeNull();
  });

  it("a member row shows no manage options", async () => {
    stubFetch(Response.json([studio]));
    render(<OrganizationsView />);
    expect(await screen.findByText("Only admins manage this organization.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /invite|manage|budget|member/i })).toBeNull();
  });

  it("opens the create form from the New organization action", async () => {
    stubFetch(Response.json([acme]));
    const user = userEvent.setup();
    render(<OrganizationsView />);
    await openForm(user);
    expect(screen.getByLabelText("Organization name")).toBeInTheDocument();
    expect(screen.getByLabelText("Currency")).toBeInTheDocument();
  });

  it("adds the new organization to the list after a valid submit", async () => {
    const created = { id: "3", name: "Northwind Studio", currency: "GBP", role: "admin", member_count: 1 };
    const fetchMock = stubFetch(Response.json([acme]), Response.json(created, { status: 201 }));
    const user = userEvent.setup();
    render(<OrganizationsView />);
    await openForm(user);
    await user.type(screen.getByLabelText("Organization name"), "Northwind Studio");
    await user.selectOptions(screen.getByLabelText("Currency"), "GBP");
    await user.click(screen.getByRole("button", { name: "Create organization" }));
    expect(await screen.findByText("Northwind Studio")).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("/api/organizations");
    expect(JSON.parse(init.body)).toEqual({ name: "Northwind Studio", currency: "GBP" });
    expect(screen.getByRole("status")).toHaveTextContent("is created. You are its first admin");
  });

  it("blocks creation and shows the error beside the name field", async () => {
    const fetchMock = stubFetch(Response.json([acme]));
    const user = userEvent.setup();
    render(<OrganizationsView />);
    await openForm(user);
    await user.selectOptions(screen.getByLabelText("Currency"), "USD");
    await user.click(screen.getByRole("button", { name: "Create organization" }));
    expect(screen.getByText("Enter an organization name.")).toBeInTheDocument();
    expect(screen.getByLabelText("Organization name")).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("blocks creation and shows the error beside the currency field", async () => {
    const fetchMock = stubFetch(Response.json([acme]));
    const user = userEvent.setup();
    render(<OrganizationsView />);
    await openForm(user);
    await user.type(screen.getByLabelText("Organization name"), "Northwind Studio");
    await user.click(screen.getByRole("button", { name: "Create organization" }));
    expect(screen.getByText(/Choose a currency from the list/)).toBeInTheDocument();
    expect(screen.getByLabelText("Currency")).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows the unsupported-currency error from the server beside the currency field", async () => {
    const detail = { detail: [{ loc: ["body", "currency"], msg: "bad" }] };
    stubFetch(Response.json([acme]), Response.json(detail, { status: 422 }));
    const user = userEvent.setup();
    render(<OrganizationsView />);
    await openForm(user);
    await user.type(screen.getByLabelText("Organization name"), "Northwind Studio");
    await user.selectOptions(screen.getByLabelText("Currency"), "GBP");
    await user.click(screen.getByRole("button", { name: "Create organization" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Currency")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(screen.getByText(/is not supported. Choose EUR, GBP/)).toBeInTheDocument();
    expect(screen.queryByText("Northwind Studio", { selector: ".org-name" })).toBeNull();
  });
});

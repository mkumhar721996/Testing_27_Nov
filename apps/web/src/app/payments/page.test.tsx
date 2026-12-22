import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchApi = vi.fn();
vi.mock("@/lib/api", () => ({ fetchApi: (path: string) => fetchApi(path) }));
vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));

import PaymentsPage from "./page";

const NO_POLICY = "No policy found for this account";

describe("Payments page", () => {
  beforeEach(() => fetchApi.mockReset());

  it("shows no change controls", async () => {
    fetchApi.mockResolvedValue({
      status: 200,
      body: [{ id: "y1", policy_id: "p1", amount_cents: 12345, paid_on: "2025-01-01", status: "ok" }],
    });
    render(await PaymentsPage());
    expect(fetchApi).toHaveBeenCalledWith("/payments");
    expect(screen.getByText("123.45")).toBeInTheDocument();
    const main = within(screen.getByRole("main"));
    expect(main.queryByRole("button")).toBeNull();
    expect(main.queryByRole("link", { name: /edit|change|pay/i })).toBeNull();
  });

  it("shows the no-policy message in place of the table", async () => {
    fetchApi.mockResolvedValue({ status: 403, body: null, detail: NO_POLICY });
    render(await PaymentsPage());
    expect(screen.getByText(NO_POLICY)).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows the empty state for an empty list", async () => {
    fetchApi.mockResolvedValue({ status: 200, body: [] });
    render(await PaymentsPage());
    expect(screen.getByText("No payments to show.")).toBeInTheDocument();
  });
});

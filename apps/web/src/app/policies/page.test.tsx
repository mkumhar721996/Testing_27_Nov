import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchApi = vi.fn();
vi.mock("@/lib/api", () => ({ fetchApi: (path: string) => fetchApi(path) }));
vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));

import PoliciesPage from "./page";

const NO_POLICY = "No policy found for this account";

describe("Policies page", () => {
  beforeEach(() => fetchApi.mockReset());

  it("shows no change controls", async () => {
    fetchApi.mockResolvedValue({
      status: 200,
      body: [{ id: "p1", customer_id: "c1", number: "N1", status: "active" }],
    });
    render(await PoliciesPage());
    expect(fetchApi).toHaveBeenCalledWith("/policies");
    expect(screen.getByText("N1")).toBeInTheDocument();
    const main = within(screen.getByRole("main"));
    expect(main.queryByRole("button")).toBeNull();
    expect(main.queryByRole("link", { name: /edit|change|pay/i })).toBeNull();
  });

  it("shows the no-policy message in place of the table", async () => {
    fetchApi.mockResolvedValue({ status: 403, body: null, detail: NO_POLICY });
    render(await PoliciesPage());
    expect(screen.getByText(NO_POLICY)).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("does not show the no-policy message for an empty list", async () => {
    fetchApi.mockResolvedValue({ status: 200, body: [] });
    render(await PoliciesPage());
    expect(screen.queryByText(NO_POLICY)).toBeNull();
    expect(screen.getByText("No policies to show.")).toBeInTheDocument();
  });

  it("shows an error alert for other failures", async () => {
    fetchApi.mockResolvedValue({ status: 502, body: null });
    render(await PoliciesPage());
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(NO_POLICY)).toBeNull();
  });
});

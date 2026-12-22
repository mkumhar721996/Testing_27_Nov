import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchApi = vi.fn();
vi.mock("@/lib/api", () => ({ fetchApi: (path: string) => fetchApi(path) }));
vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));

import CustomersPage from "./page";

describe("Customers page", () => {
  beforeEach(() => fetchApi.mockReset());

  it("lists customers without change controls", async () => {
    fetchApi.mockResolvedValue({ status: 200, body: [{ id: "c1", name: "Ada" }] });
    render(await CustomersPage());
    expect(fetchApi).toHaveBeenCalledWith("/customers");
    expect(screen.getByText("Ada")).toBeInTheDocument();
    const main = within(screen.getByRole("main"));
    expect(main.queryByRole("button")).toBeNull();
  });

  it("shows an error alert when the caller is not allowed", async () => {
    fetchApi.mockResolvedValue({ status: 403, body: null, detail: "Admin only" });
    render(await CustomersPage());
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});

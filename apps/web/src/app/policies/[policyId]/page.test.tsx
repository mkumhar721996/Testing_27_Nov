import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));
const fetchPolicy = vi.fn();
vi.mock("@/lib/policies", () => ({ fetchPolicy: (id: string) => fetchPolicy(id) }));

import PolicyPage from "./page";

const renderPage = async () =>
  render(await PolicyPage({ params: Promise.resolve({ policyId: "POL-1001" }) }));

beforeEach(() => fetchPolicy.mockReset());

describe("Policy details page", () => {
  it("shows the details when loaded", async () => {
    fetchPolicy.mockResolvedValue({
      kind: "ok",
      policy: {
        policy_number: "POL-1001",
        policy_name: "Family Protect Plan",
        policy_type: "Endowment",
        status: "Active",
        insurer: "Sample Life Insurance",
        start_date: "2020-06-01",
        term_years: 10,
        sum_assured: "200000.00",
        premium_amount: "1500.00",
        premium_frequency: "Monthly",
        next_premium_due_date: "2027-01-01",
        maturity_date: null,
        maturity_amount: null,
        is_matured: false,
        nominee: null,
      },
    });
    await renderPage();
    expect(screen.getByRole("heading", { name: "Policy details" })).toBeInTheDocument();
    expect(screen.getByText("Policy number")).toBeInTheDocument();
    expect(fetchPolicy).toHaveBeenCalledWith("POL-1001");
  });

  it("shows policy not found and no details", async () => {
    fetchPolicy.mockResolvedValue({ kind: "not_found" });
    await renderPage();
    expect(screen.getByText("Policy not found")).toBeInTheDocument();
    expect(screen.queryByText("Policy number")).toBeNull();
  });

  it("shows an error and no details when loading fails", async () => {
    fetchPolicy.mockResolvedValue({ kind: "error" });
    await renderPage();
    expect(screen.getByRole("alert")).toHaveTextContent("could not load");
    expect(screen.queryByText("Policy number")).toBeNull();
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PolicyDetails } from "./policy-details";
import type { PolicyDetail } from "@/lib/policies";

const base: PolicyDetail = {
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
  maturity_date: "2030-06-01",
  maturity_amount: "250000.00",
  is_matured: false,
  nominee: { name: "A. Rao", relationship: "Spouse" },
};

describe("PolicyDetails", () => {
  it("shows every core detail", () => {
    render(<PolicyDetails policy={base} />);
    for (const text of [
      "POL-1001",
      "Family Protect Plan",
      "Endowment",
      "Active",
      "Sample Life Insurance",
      "2020-06-01",
      "10 years",
      "200000.00",
      "1500.00",
      "Monthly",
      "2027-01-01",
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });

  it("shows the maturity amount as received", () => {
    render(<PolicyDetails policy={base} />);
    expect(screen.getByText("250000.00")).toBeInTheDocument();
    expect(screen.getByText("2030-06-01")).toBeInTheDocument();
  });

  it("marks a matured policy and still shows maturity date and amount", () => {
    render(<PolicyDetails policy={{ ...base, is_matured: true }} />);
    expect(screen.getByText("Matured")).toBeInTheDocument();
    expect(screen.getByText("250000.00")).toBeInTheDocument();
    expect(screen.getByText("2030-06-01")).toBeInTheDocument();
  });

  it("does not show the Matured badge when not matured", () => {
    render(<PolicyDetails policy={base} />);
    expect(screen.queryByText("Matured")).toBeNull();
  });

  it("shows the nominee details", () => {
    render(<PolicyDetails policy={base} />);
    expect(screen.getByRole("heading", { name: "Nominee" })).toBeInTheDocument();
    expect(screen.getByText("A. Rao")).toBeInTheDocument();
    expect(screen.getByText("Spouse")).toBeInTheDocument();
  });

  it("hides the nominee section when there is none", () => {
    render(<PolicyDetails policy={{ ...base, nominee: null }} />);
    expect(screen.queryByRole("heading", { name: "Nominee" })).toBeNull();
  });

  it("shows Not available for a missing maturity amount and keeps the date", () => {
    render(<PolicyDetails policy={{ ...base, maturity_amount: null }} />);
    expect(screen.getByText("Not available")).toBeInTheDocument();
    expect(screen.getByText("2030-06-01")).toBeInTheDocument();
  });

  it("shows no payment history, status, overdue or confirmations", () => {
    render(<PolicyDetails policy={base} />);
    expect(screen.queryByText(/payment history|overdue|confirmation|payment status/i)).toBeNull();
    expect(screen.getByText("1500.00")).toBeInTheDocument();
    expect(screen.getByText("Monthly")).toBeInTheDocument();
    expect(screen.getByText("2027-01-01")).toBeInTheDocument();
  });
});

import { auth0 } from "@/lib/auth0";

export type Nominee = { name: string; relationship: string };

export type PolicyDetail = {
  policy_number: string;
  policy_name: string;
  policy_type: string;
  status: string;
  insurer: string;
  start_date: string;
  term_years: number;
  sum_assured: string;
  premium_amount: string;
  premium_frequency: string;
  next_premium_due_date: string;
  maturity_date: string | null;
  maturity_amount: string | null;
  is_matured: boolean;
  nominee: Nominee | null;
};

export type PolicyResult =
  | { kind: "ok"; policy: PolicyDetail }
  | { kind: "not_found" }
  | { kind: "error" };

export async function fetchPolicy(policyId: string): Promise<PolicyResult> {
  try {
    const { token } = await auth0.getAccessToken();
    const response = await fetch(
      `${process.env.API_BASE_URL}/policies/${encodeURIComponent(policyId)}`,
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
    );
    if (response.status === 404) return { kind: "not_found" };
    if (!response.ok) return { kind: "error" };
    return { kind: "ok", policy: (await response.json()) as PolicyDetail };
  } catch {
    return { kind: "error" };
  }
}

import { notFound, redirect } from "next/navigation";
import { auth0 } from "@/lib/auth0";

export type PaymentView = {
  id: string;
  policy_number: string;
  holder_name: string;
  currency: string;
  amount_cents: number;
  due_date: string;
  status: "paid" | "due" | "overdue";
  days_overdue: number;
  outstanding_cents: number;
  confirmation_available: boolean;
};

export type Confirmation = {
  receipt_number: string;
  client_name: string;
  policy_number: string;
  amount_cents: number;
  currency: string;
  paid_date: string;
  method: string;
  transaction_reference: string;
  status: string;
  issued_at: string;
};

async function get<T>(path: string): Promise<T> {
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    redirect("/signin");
  }
  const res = await fetch(`${process.env.API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 401) redirect("/signin");
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`Payments request failed (${res.status})`);
  return res.json();
}

export async function fetchPayments(): Promise<PaymentView[]> {
  return (await get<{ payments: PaymentView[] }>("/payments")).payments;
}

export function fetchConfirmation(id: string): Promise<Confirmation> {
  return get<Confirmation>(`/payments/${encodeURIComponent(id)}/confirmation`);
}

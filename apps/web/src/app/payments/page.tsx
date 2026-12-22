import { RecordPage } from "@/components/record-page";
import { fetchApi } from "@/lib/api";

type Payment = {
  id: string;
  policy_id: string;
  amount_cents: number;
  paid_on: string;
  status: string;
};

export default async function PaymentsPage() {
  const result = await fetchApi<Payment[]>("/payments");
  return (
    <RecordPage
      title="Payments"
      emptyText="No payments to show."
      result={result}
      columns={[
        { id: "paid_on", label: "Paid on", render: (p) => p.paid_on },
        { id: "amount", label: "Amount", numeric: true, render: (p) => (p.amount_cents / 100).toFixed(2) },
        { id: "status", label: "Status", render: (p) => p.status },
      ]}
    />
  );
}

import { formatDate, formatDateTime, formatMoney } from "@/lib/payment-format";
import type { Confirmation } from "@/lib/payments-api";

export function ConfirmationSheet({ confirmation: c }: { confirmation: Confirmation }) {
  const rows: [string, string][] = [
    ["Receipt number", c.receipt_number],
    ["Client", c.client_name],
    ["Policy", c.policy_number],
    ["Amount", formatMoney(c.amount_cents, c.currency)],
    ["Date", formatDate(c.paid_date)],
    ["Method", c.method],
    ["Transaction reference", c.transaction_reference],
    ["Status", c.status],
    ["Issued", formatDateTime(c.issued_at)],
  ];
  return (
    <div className="card">
      <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "var(--space-3) var(--space-5)", margin: 0 }}>
        {rows.map(([label, value]) => (
          <div key={label} style={{ display: "contents" }}>
            <dt style={{ color: "var(--color-fg-muted)" }}>{label}</dt>
            <dd style={{ margin: 0 }}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

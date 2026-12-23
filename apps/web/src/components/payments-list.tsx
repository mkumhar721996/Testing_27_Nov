import Link from "next/link";
import { daysOverdueLabel, formatDate, formatMoney } from "@/lib/payment-format";
import type { PaymentView } from "@/lib/payments-api";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: "var(--section-gap)" }}>
      <h2 style={{ marginBottom: "var(--space-3)" }}>{title}</h2>
      <div className="table-wrap">{children}</div>
    </section>
  );
}

function Policy({ p }: { p: PaymentView }) {
  return (
    <td>
      {p.policy_number} <span style={{ color: "var(--color-fg-muted)" }}>{p.holder_name}</span>
    </td>
  );
}

export function PaymentsList({ payments }: { payments: PaymentView[] }) {
  const overdue = payments.filter((p) => p.status === "overdue");
  const upcoming = payments.filter((p) => p.status === "due");
  const history = payments.filter((p) => p.status === "paid");

  return (
    <>
      {overdue.length === 0 && upcoming.length === 0 && (
        <div className="empty-state">
          <p>Nothing due</p>
        </div>
      )}
      {overdue.length > 0 && (
        <Section title="Overdue payments">
          <table className="table">
            <thead>
              <tr>
                <th>Policy</th>
                <th>Original due date</th>
                <th>Status</th>
                <th className="num">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {overdue.map((p) => (
                <tr key={p.id}>
                  <Policy p={p} />
                  <td>{formatDate(p.due_date)}</td>
                  <td>
                    <span className="badge badge-danger">Overdue</span>{" "}
                    <span>{daysOverdueLabel(p.days_overdue)}</span>
                  </td>
                  <td className="num">{formatMoney(p.outstanding_cents, p.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
      {upcoming.length > 0 && (
        <Section title="Upcoming payments">
          <table className="table">
            <thead>
              <tr>
                <th>Policy</th>
                <th>Due date</th>
                <th>Status</th>
                <th className="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {upcoming.map((p) => (
                <tr key={p.id}>
                  <Policy p={p} />
                  <td>{formatDate(p.due_date)}</td>
                  <td>
                    <span className="badge badge-warning">Due</span>
                  </td>
                  <td className="num">{formatMoney(p.amount_cents, p.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
      {history.length > 0 && (
        <Section title="Payment history">
          <table className="table">
            <thead>
              <tr>
                <th>Policy</th>
                <th>Due date</th>
                <th>Status</th>
                <th className="num">Amount</th>
                <th>Confirmation</th>
              </tr>
            </thead>
            <tbody>
              {history.map((p) => (
                <tr key={p.id}>
                  <Policy p={p} />
                  <td>{formatDate(p.due_date)}</td>
                  <td>
                    <span className="badge badge-success">Paid</span>
                  </td>
                  <td className="num">{formatMoney(p.amount_cents, p.currency)}</td>
                  <td>
                    {p.confirmation_available && (
                      <Link href={`/payments/${p.id}/confirmation`}>View confirmation</Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
    </>
  );
}

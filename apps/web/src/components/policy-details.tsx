import type { PolicyDetail } from "@/lib/policies";

function Fields({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="policy-fields">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PolicyDetails({ policy }: { policy: PolicyDetail }) {
  return (
    <div className="stack">
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2>Policy</h2>
          </div>
          <Fields
            rows={[
              ["Policy number", policy.policy_number],
              ["Policy name", policy.policy_name],
              ["Policy type", policy.policy_type],
              ["Policy status", policy.status],
              ["Insurer", policy.insurer],
              ["Start date", policy.start_date],
              ["Policy term", `${policy.term_years} years`],
              ["Sum assured", policy.sum_assured],
            ]}
          />
        </section>
        <section className="card">
          <div className="card-header">
            <h2>Premium</h2>
          </div>
          <Fields
            rows={[
              ["Premium amount", policy.premium_amount],
              ["Premium frequency", policy.premium_frequency],
              ["Next premium due date", policy.next_premium_due_date],
            ]}
          />
        </section>
        <section className="card">
          <div className="card-header">
            <h2>Maturity</h2>
            {policy.is_matured && <span className="badge badge-info">Matured</span>}
          </div>
          <Fields
            rows={[
              ["Maturity date", policy.maturity_date ?? "Not available"],
              ["Maturity amount", policy.maturity_amount ?? "Not available"],
            ]}
          />
        </section>
        {policy.nominee && (
          <section className="card">
            <div className="card-header">
              <h2>Nominee</h2>
            </div>
            <Fields
              rows={[
                ["Name", policy.nominee.name],
                ["Relationship", policy.nominee.relationship],
              ]}
            />
          </section>
        )}
      </div>
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { OrganizationItem } from "@/lib/organizations-api";
import { apiFetch } from "./session-watcher";

type Status =
  | { kind: "idle" }
  | { kind: "switching"; target: OrganizationItem }
  | { kind: "switched"; target: OrganizationItem }
  | { kind: "failed"; target: OrganizationItem };

const ROLE_LABEL = { admin: "Admin", member: "Member" } as const;

export function OrganizationList({ organizations }: { organizations: OrganizationItem[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [switchedId, setSwitchedId] = useState<string | null>(null);

  const activeId = switchedId ?? organizations.find((o) => o.active)?.id ?? null;
  const current = organizations.find((o) => o.id === activeId) ?? null;
  const switching = status.kind === "switching";
  const choosing = current === null && organizations.length > 1;

  async function switchTo(target: OrganizationItem) {
    setStatus({ kind: "switching", target });
    try {
      const response = await apiFetch("/api/active-organization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organization_id: target.id }),
      });
      if (!response.ok) throw new Error(`Switch failed with ${response.status}`);
    } catch {
      setStatus({ kind: "failed", target });
      return;
    }
    setSwitchedId(target.id);
    setStatus({ kind: "switched", target });
    router.refresh();
  }

  if (organizations.length === 0) {
    return (
      <div className="empty-state">
        <p>
          You are not a member of any organization yet. Create one to start tracking expenses, or
          ask an admin to invite you.
        </p>
      </div>
    );
  }

  return (
    <div className="stack" aria-busy={switching}>
      {status.kind === "switched" ? (
        <div className="alert alert-success" role="status">
          {status.target.name} is now your active organization. Expenses, Categories &amp; Budgets,
          Approvals and Reports show only its data.
        </div>
      ) : null}
      {status.kind === "failed" ? (
        <div className="alert alert-danger" role="alert">
          <strong>We could not switch to {status.target.name}.</strong>{" "}
          {current ? `${current.name} is still your active organization and nothing changed.` : "Nothing changed."}{" "}
          Check your connection and try again.
          <div className="org-actions" style={{ marginTop: "var(--space-1)" }}>
            <button
              className="btn btn-primary btn-sm"
              type="button"
              onClick={() => switchTo(status.target)}
            >
              Try again
            </button>
            <button
              className="btn btn-sm"
              type="button"
              onClick={() => setStatus({ kind: "idle" })}
            >
              {current ? `Stay in ${current.name}` : "Dismiss"}
            </button>
          </div>
        </div>
      ) : null}
      {choosing ? (
        <div className="alert alert-info" role="status">
          You belong to more than one organization and have not used one yet. Choose which to open.
        </div>
      ) : null}
      {switching ? (
        <p className="text-muted" role="status">
          Switching to {status.target.name}. Your header and data update when it finishes.
        </p>
      ) : (
        <p className="text-muted">
          Your organization owns its expenses, categories and budgets. Every screen shows the
          active organization&apos;s data.
        </p>
      )}
      <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {organizations.map((organization) => {
          const isActive = organization.id === activeId;
          return (
            <li
              key={organization.id}
              className={`list-row org-row${isActive ? " is-active" : ""}`}
            >
              <div>
                <div className="org-title">
                  <span className="org-name">{organization.name}</span>
                  <span className="badge">{ROLE_LABEL[organization.role]}</span>
                  {isActive ? <span className="badge badge-success">Active</span> : null}
                </div>
                <div className="org-meta">
                  {organization.member_count} {organization.member_count === 1 ? "member" : "members"}
                </div>
              </div>
              <div className="org-actions">
                {isActive ? (
                  <button
                    className="btn"
                    type="button"
                    disabled
                    aria-label={`${organization.name} is the active organization`}
                  >
                    Current
                  </button>
                ) : (
                  <button
                    className={choosing ? "btn btn-primary" : "btn"}
                    type="button"
                    disabled={switching}
                    onClick={() => switchTo(organization)}
                  >
                    Switch
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {switching ? (
        <div className="stack" aria-hidden="true">
          <div className="skel-row">
            <div className="stack-sm" style={{ flex: 1 }}>
              <div className="skeleton" style={{ height: "var(--space-3)", width: "40%" }} />
              <div className="skeleton" style={{ height: "var(--space-2)", width: "60%" }} />
            </div>
            <div
              className="skeleton"
              style={{ height: "var(--control-height-md)", width: "var(--space-8)" }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

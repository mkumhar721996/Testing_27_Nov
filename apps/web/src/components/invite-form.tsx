"use client";

import { useState, type FormEvent } from "react";

type Outcome =
  | { kind: "idle" }
  | { kind: "sent"; email: string; role: string }
  | { kind: "already_member"; email: string }
  | { kind: "already_invited"; email: string; sentDaysAgo: number }
  | { kind: "refused" }
  | { kind: "failed" };

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export function InviteForm({
  orgId,
  orgName,
  onDone,
}: {
  orgId: string;
  orgName: string;
  onDone: () => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });

  async function send(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    const address = email.trim();
    try {
      const res = await fetch(`/api/organizations/${encodeURIComponent(orgId)}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address, role }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 201) {
        setOutcome({ kind: "sent", email: address, role });
        setEmail("");
      } else if (res.status === 409 && body.detail === "already_member") {
        setOutcome({ kind: "already_member", email: address });
      } else if (res.status === 409 && body.detail === "already_invited") {
        setOutcome({ kind: "already_invited", email: address, sentDaysAgo: body.sent_days_ago ?? 0 });
      } else if (res.status === 403) {
        setOutcome({ kind: "refused" });
      } else {
        setOutcome({ kind: "failed" });
      }
    } catch {
      setOutcome({ kind: "failed" });
    } finally {
      setSubmitting(false);
    }
  }

  const duplicate = outcome.kind === "already_member" || outcome.kind === "already_invited";

  return (
    <form className="panel" aria-labelledby={`invite-title-${orgId}`} onSubmit={send}>
      <h2 className="text-xl" id={`invite-title-${orgId}`}>
        Invite members to {orgName}
      </h2>
      {outcome.kind === "sent" && (
        <div className="alert alert-success" role="status">
          Invitation sent to <span className="mono">{outcome.email}</span> as {outcome.role === "admin" ? "an" : "a"}{" "}
          {outcome.role}. They join {orgName} after they accept it.
        </div>
      )}
      {outcome.kind === "already_member" && (
        <div className="alert alert-danger" role="alert">
          <strong>No invitation was sent.</strong> {outcome.email} is already a member of {orgName}.
        </div>
      )}
      {outcome.kind === "already_invited" && (
        <div className="alert alert-danger" role="alert">
          <strong>No invitation was sent.</strong> {outcome.email} already has a pending invitation
          to {orgName}, sent {days(outcome.sentDaysAgo)} ago.
        </div>
      )}
      {outcome.kind === "refused" && (
        <div className="alert alert-danger" role="alert">
          <strong>Invitation refused.</strong> Only admins of {orgName} can invite people, so no
          invitation was created. Ask an admin to invite them.
        </div>
      )}
      {outcome.kind === "failed" && (
        <div className="alert alert-danger" role="alert">
          Something went wrong. Try again.
        </div>
      )}
      <div className="field">
        <label htmlFor={`invite-email-${orgId}`}>Email</label>
        <input
          className="input"
          id={`invite-email-${orgId}`}
          type="email"
          required
          placeholder="name@company.com"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={duplicate ? true : undefined}
          aria-describedby={`invite-email-msg-${orgId}`}
        />
        {outcome.kind === "already_member" ? (
          <span className="field-error" id={`invite-email-msg-${orgId}`}>
            This person is already a member. Enter a different email address.
          </span>
        ) : outcome.kind === "already_invited" ? (
          <span className="field-error" id={`invite-email-msg-${orgId}`}>
            This person has not accepted yet. Wait for them to accept, or enter a different email
            address.
          </span>
        ) : (
          <span className="field-hint" id={`invite-email-msg-${orgId}`}>
            They do not need an account yet. They join after they accept.
          </span>
        )}
      </div>
      <div className="field">
        <label htmlFor={`invite-role-${orgId}`}>Role</label>
        <select
          className="input"
          id={`invite-role-${orgId}`}
          value={role}
          onChange={(e) => setRole(e.target.value)}
          aria-describedby={`invite-role-hint-${orgId}`}
        >
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>
        <span className="field-hint" id={`invite-role-hint-${orgId}`}>
          Admins manage the organization, budgets and members. Members cannot.
        </span>
      </div>
      <div className="panel-actions">
        <button className="btn" type="button" onClick={onDone}>
          Cancel
        </button>
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          Send invite
        </button>
      </div>
    </form>
  );
}

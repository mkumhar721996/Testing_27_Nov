"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type InvitationView = {
  id: string;
  org_id: string;
  organization_name: string;
  role: "admin" | "member";
  invited_by_name: string | null;
  email: string;
  created_at: string;
  expires_at: string;
  days_ago: number;
  status: "pending" | "expired" | "accepted";
};

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

function Expired({ invitation }: { invitation: InvitationView }) {
  const org = invitation.organization_name;
  return (
    <>
      <div className="alert alert-danger" role="alert">
        <strong>This invitation has expired.</strong> It was sent {days(invitation.days_ago)} ago
        and invitations last 7 days, so you did not join {org}. Ask an admin of {org} to send a new
        one.
      </div>
      <div className="empty-state">
        <p>
          You are not a member of {org}. Ask an admin to invite you again, or go back to your
          organizations.
        </p>
        <Link className="btn btn-primary" href="/organizations">
          Back to organizations
        </Link>
      </div>
    </>
  );
}

export function InvitationNotice({ invitation }: { invitation: InvitationView | null }) {
  const router = useRouter();
  const [accepting, setAccepting] = useState(false);
  const [state, setState] = useState<"idle" | "expired" | "failed">("idle");

  if (invitation === null) {
    return (
      <div className="alert alert-danger" role="alert">
        <strong>We could not find this invitation.</strong> Check the link, or ask an admin to send
        it again.
      </div>
    );
  }
  if (invitation.status === "expired" || state === "expired") {
    return <Expired invitation={invitation} />;
  }
  if (invitation.status === "accepted") {
    return (
      <div className="alert alert-success" role="status">
        You are already a member of {invitation.organization_name}.
      </div>
    );
  }

  async function accept() {
    if (invitation === null) return;
    setAccepting(true);
    try {
      const res = await fetch(`/api/invitations/${encodeURIComponent(invitation.id)}/accept`, {
        method: "POST",
      });
      if (res.ok) {
        router.push(`/organizations?joined=${encodeURIComponent(invitation.org_id)}`);
        return;
      }
      setState(res.status === 410 ? "expired" : "failed");
    } catch {
      setState("failed");
    }
    setAccepting(false);
  }

  return (
    <section className="panel invitation" aria-labelledby="inv-title">
      <h2 className="text-xl" id="inv-title">
        {invitation.organization_name} invited you to join as {invitation.role === "admin" ? "an" : "a"}{" "}
        {invitation.role}
      </h2>
      <p className="text-muted">
        {invitation.invited_by_name ?? "An admin"} sent this invitation to {invitation.email}{" "}
        {days(invitation.days_ago)} ago. It expires on{" "}
        {new Date(invitation.expires_at).toLocaleDateString("en-GB", { dateStyle: "medium" })}.
      </p>
      {state === "failed" && (
        <div className="alert alert-danger" role="alert">
          Something went wrong. Try again.
        </div>
      )}
      <div className="panel-actions">
        <Link className="btn" href="/organizations">
          Not now
        </Link>
        <button className="btn btn-primary" type="button" disabled={accepting} onClick={accept}>
          Accept invitation
        </button>
      </div>
    </section>
  );
}

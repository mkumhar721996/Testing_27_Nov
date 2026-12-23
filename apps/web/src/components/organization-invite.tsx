"use client";

import { useState } from "react";
import { Icon } from "./icon";
import { InviteForm } from "./invite-form";

export function OrganizationInvite({ orgId, orgName }: { orgId: string; orgName: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="org-actions">
        <button
          className="btn btn-primary"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Icon name="plus" />
          Invite members
        </button>
      </div>
      {open && (
        <div className="org-panel">
          <InviteForm orgId={orgId} orgName={orgName} onDone={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}

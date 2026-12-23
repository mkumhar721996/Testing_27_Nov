import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { InvitationNotice, type InvitationView } from "./invitation-notice";

const base: InvitationView = {
  id: "i1",
  org_id: "org-1",
  organization_name: "Acme Ltd",
  role: "member",
  invited_by_name: "priya@acme.example",
  email: "sam@example.com",
  created_at: "2026-01-01T00:00:00Z",
  expires_at: "2026-01-08T00:00:00Z",
  days_ago: 6,
  status: "pending",
};

afterEach(() => vi.unstubAllGlobals());

describe("InvitationNotice", () => {
  it("lets the invitee accept a pending invitation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ org_id: "org-1" }));
    vi.stubGlobal("fetch", fetchMock);
    render(<InvitationNotice invitation={base} />);
    expect(
      screen.getByRole("heading", { name: "Acme Ltd invited you to join as a member" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/organizations?joined=org-1"));
    expect(fetchMock).toHaveBeenCalledWith("/api/invitations/i1/accept", { method: "POST" });
  });

  it.each([7, 8])("shows the expired message at %i days", (days) => {
    render(<InvitationNotice invitation={{ ...base, days_ago: days, status: "expired" }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("This invitation has expired.");
    expect(screen.queryByRole("button", { name: "Accept invitation" })).not.toBeInTheDocument();
  });

  it("explains a failed accept", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 410 })));
    render(<InvitationNotice invitation={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This invitation has expired.");
  });

  it("shows not found for a missing invitation", () => {
    render(<InvitationNotice invitation={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent("We could not find this invitation");
  });
});

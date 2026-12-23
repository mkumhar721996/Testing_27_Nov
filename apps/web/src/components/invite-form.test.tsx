import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InviteForm } from "./invite-form";

function reply(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function submit(email: string, role?: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  if (role) fireEvent.change(screen.getByLabelText("Role"), { target: { value: role } });
  fireEvent.click(screen.getByRole("button", { name: "Send invite" }));
}

afterEach(() => vi.unstubAllGlobals());

describe("InviteForm", () => {
  const form = () => render(<InviteForm orgId="org-1" orgName="Acme Ltd" onDone={() => {}} />);

  it("offers exactly the roles Member and Admin", () => {
    form();
    const options = within(screen.getByLabelText("Role"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(options).toEqual(["Member", "Admin"]);
  });

  it("posts the email and role and confirms", async () => {
    const fetchMock = reply(201, { id: "i1" });
    form();
    submit("sam@example.com", "admin");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Invitation sent to sam@example.com as an admin. They join Acme Ltd after they accept it.",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/organizations/org-1/invitations",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "sam@example.com", role: "admin" }),
      }),
    );
  });

  it("shows a visible error next to the field for an existing member", async () => {
    reply(409, { detail: "already_member" });
    form();
    submit("maya@acme.example");
    expect(await screen.findByRole("alert")).toHaveTextContent("is already a member of Acme Ltd");
    expect(
      screen.getByText("This person is already a member. Enter a different email address."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("shows a visible error for a pending invitation", async () => {
    reply(409, { detail: "already_invited", sent_days_ago: 2 });
    form();
    submit("tomas@acme.example");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "already has a pending invitation to Acme Ltd, sent 2 days ago",
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("shows the refused alert on 403", async () => {
    reply(403, { detail: "admin_required" });
    form();
    submit("x@y.example");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Only admins of Acme Ltd can invite people, so no invitation was created.",
    );
  });

  it("shows a generic error on other failures", async () => {
    reply(500, {});
    form();
    submit("x@y.example");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong"));
  });
});

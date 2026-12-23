import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("./session-watcher", () => ({ apiFetch: (...args: unknown[]) => fetch(...(args as [string])) }));

import type { OrganizationItem } from "@/lib/organizations-api";
import { OrganizationList } from "./organization-list";

const A: OrganizationItem = {
  id: "a-id",
  name: "Acme Ltd",
  role: "admin",
  member_count: 12,
  active: true,
};
const B: OrganizationItem = {
  id: "b-id",
  name: "Studio North",
  role: "member",
  member_count: 1,
  active: false,
};

beforeEach(() => {
  refresh.mockReset();
  vi.unstubAllGlobals();
});

describe("OrganizationList", () => {
  it("marks the active organization and disables its Current button", () => {
    render(<OrganizationList organizations={[A, B]} />);
    expect(screen.getAllByText("Active")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Acme Ltd is the active organization" })).toBeDisabled();
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getByText("Member")).toBeInTheDocument();
    expect(screen.getByText("12 members")).toBeInTheDocument();
    expect(screen.getByText("1 member")).toBeInTheDocument();
  });

  it("switches, confirms and refreshes the route", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ organization: { id: "b-id" } }));
    vi.stubGlobal("fetch", fetchMock);
    render(<OrganizationList organizations={[A, B]} />);
    fireEvent.click(screen.getByRole("button", { name: "Switch" }));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/active-organization",
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ organization_id: "b-id" }) }),
    );
    expect(
      await screen.findByText("Studio North is now your active organization.", { exact: false }),
    ).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
    expect(screen.getAllByText("Active")).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Studio North is the active organization" }),
    ).toBeDisabled();
  });

  it("is busy and keeps the previous organization while switching", async () => {
    let resolve: (r: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise<Response>((r) => (resolve = r))));
    const { container } = render(<OrganizationList organizations={[A, B]} />);
    fireEvent.click(screen.getByRole("button", { name: "Switch" }));
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(screen.getByText(/Switching to Studio North/)).toBeInTheDocument();
    expect(screen.getByText("Acme Ltd")).toBeInTheDocument();
    resolve(Response.json({}));
    await waitFor(() => expect(container.querySelector("[aria-busy='true']")).toBeNull());
  });

  it("keeps the current organization and offers a retry when the switch fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 502 })));
    render(<OrganizationList organizations={[A, B]} />);
    fireEvent.click(screen.getByRole("button", { name: "Switch" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not switch to Studio North");
    expect(screen.getByRole("alert")).toHaveTextContent("Acme Ltd is still your active organization");
    expect(screen.getAllByText("Active")).toHaveLength(1);
    expect(refresh).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Stay in Acme Ltd" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("asks the user to choose when none is active", () => {
    render(<OrganizationList organizations={[{ ...A, active: false }, B]} />);
    expect(screen.getByText(/You belong to more than one organization/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Switch" })).toHaveLength(2);
    expect(screen.queryByText("Active")).not.toBeInTheDocument();
  });

  it("shows the empty message when there are none", () => {
    render(<OrganizationList organizations={[]} />);
    expect(screen.getByText(/You are not a member of any organization yet/)).toBeInTheDocument();
  });
});

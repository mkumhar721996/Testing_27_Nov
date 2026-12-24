import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));

import OrganizationsPage from "./page";

afterEach(() => vi.unstubAllGlobals());

describe("Organizations page", () => {
  it("shows the page title from the organizations view", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([])));
    render(<OrganizationsPage />);
    expect(await screen.findByRole("heading", { name: "Organizations" })).toBeInTheDocument();
  });
});

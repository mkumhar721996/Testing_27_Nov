import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/session-watcher", () => ({ SessionWatcher: () => null }));

import ProviderProfilePage from "./page";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        id: "p1",
        name: "Harbour",
        services: [],
        postcodes: [],
        listed_in_search: false,
      }),
    ),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("Provider profile page", () => {
  it("keeps the page title and approval note while the profile is empty", async () => {
    render(<ProviderProfilePage />);
    expect(screen.getByRole("heading", { name: "My provider profile" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Changes to services, prices and postcodes go live once operations staff approve them.",
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText("No services listed")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "My provider profile" })).toBeInTheDocument();
  });
});

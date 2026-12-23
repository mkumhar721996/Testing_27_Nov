import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getProvider = vi.fn();
const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("@/lib/providers", async (orig) => ({
  ...(await orig<typeof import("@/lib/providers")>()),
  getProvider: (id: string) => getProvider(id),
}));
vi.mock("next/navigation", () => ({ notFound: () => notFound(), useRouter: () => ({ back: vi.fn() }) }));

import ProviderPage from "./page";

const PID = "11111111-1111-1111-1111-111111111111";

beforeEach(() => vi.clearAllMocks());

describe("ProviderPage", () => {
  it("renders the profile for a visitor with no booking", async () => {
    getProvider.mockResolvedValue({
      id: PID,
      name: "Harbour Home Cleaning",
      short_description: null,
      photo_url: null,
      rating: null,
      services: [],
      postcodes: [],
    });
    render(await ProviderPage({ params: Promise.resolve({ id: PID }) }));
    expect(getProvider).toHaveBeenCalledWith(PID);
    expect(
      screen.getByRole("heading", { level: 1, name: "Harbour Home Cleaning" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows not-found for an unknown provider", async () => {
    getProvider.mockResolvedValue(null);
    await expect(ProviderPage({ params: Promise.resolve({ id: PID }) })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });
});

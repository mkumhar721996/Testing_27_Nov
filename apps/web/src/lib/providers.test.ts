import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatPrice, getProvider, type ProviderProfile } from "./providers";

const PID = "11111111-1111-1111-1111-111111111111";
const profile: ProviderProfile = {
  id: PID,
  name: "Harbour Home Cleaning",
  short_description: null,
  photo_url: null,
  rating: null,
  services: [],
  postcodes: [],
};

const fetchMock = vi.fn();
beforeEach(() => {
  process.env.API_BASE_URL = "http://api.test";
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe("formatPrice", () => {
  it("shows cents as dollars with two decimals", () => {
    expect(formatPrice(38000, "AUD")).toBe("$380.00");
    expect(formatPrice(9050, "AUD")).toBe("$90.50");
  });
});

describe("getProvider", () => {
  it("fetches the live profile without caching", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(profile), { status: 200 }));
    expect(await getProvider(PID)).toEqual(profile);
    expect(fetchMock).toHaveBeenCalledWith(
      `http://api.test/providers/${PID}`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("returns null for an unknown provider", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));
    expect(await getProvider(PID)).toBeNull();
  });

  it("throws on a server error and on a network failure", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    await expect(getProvider(PID)).rejects.toThrow();
    fetchMock.mockRejectedValue(new Error("offline"));
    await expect(getProvider(PID)).rejects.toThrow();
  });
});

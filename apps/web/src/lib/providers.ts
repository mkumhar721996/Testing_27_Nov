export type ProviderService = {
  id: string;
  name: string;
  price_cents: number;
  currency: string;
};

export type ProviderProfile = {
  id: string;
  name: string;
  short_description: string | null;
  photo_url: string | null;
  rating: { average: number; count: number } | null;
  services: ProviderService[];
  postcodes: string[];
};

export function formatPrice(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-AU", { style: "currency", currency }).format(cents / 100);
}

/** Reads the provider's current rows on every call; null when no such provider exists. */
export async function getProvider(id: string): Promise<ProviderProfile | null> {
  const res = await fetch(`${process.env.API_BASE_URL}/providers/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Provider request failed with ${res.status}`);
  return res.json();
}

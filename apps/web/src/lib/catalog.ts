export type Category = { slug: string; name: string; description: string; provider_count: number };

export type Provider = {
  id: number;
  name: string;
  rating: number | null;
  review_count: number;
  price_cents: number;
  unit: string;
  postcodes: string[];
};

export type SortKey = "rating" | "price";

export type SearchResult = {
  outcome: "results" | "no_results" | "no_coverage";
  postcode: string | null;
  category: string | null;
  providers: Provider[];
};

export class CatalogUnavailableError extends Error {
  constructor(status: number) {
    super(`Catalog API answered ${status}`);
    this.name = "CatalogUnavailableError";
  }
}

const baseUrl = () => process.env.CATALOG_API_URL ?? "http://localhost:8000";

async function get<T>(path: string, params: Record<string, string | undefined> = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  const qs = query.size ? `?${query}` : "";
  const res = await fetch(`${baseUrl()}${path}${qs}`, { cache: "no-store" });
  if (!res.ok) throw new CatalogUnavailableError(res.status);
  return res.json() as Promise<T>;
}

export const fetchCategories = () => get<Category[]>("/catalog/categories");

export const fetchProviders = (search: { category?: string; postcode?: string; sort?: SortKey }) =>
  get<SearchResult>("/catalog/providers", search);

export function formatPrice(cents: number, unit: string): string {
  const dollars = cents / 100;
  const amount = Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2);
  return `From $${amount} per ${unit}`;
}

export function formatRating(rating: number | null): string | null {
  return rating === null ? null : `${rating.toFixed(1)} of 5`;
}

export function countLabel(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** Link to the catalog page keeping the given search fields. */
export function providersHref(search: { category?: string; postcode?: string; sort?: SortKey }, hash = ""): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) if (value) query.set(key, value);
  return `/providers${query.size ? `?${query}` : ""}${hash}`;
}

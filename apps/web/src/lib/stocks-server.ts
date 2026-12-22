import { auth0 } from "@/lib/auth0";
import type { HistoryRange, HistoryResponse, QuoteResponse } from "@/lib/stocks";

type Failure = "not_found" | "unauthorized" | "unavailable";

async function apiGet<T>(path: string): Promise<T | Failure> {
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    return "unauthorized";
  }
  let upstream: Response;
  try {
    upstream = await fetch(`${process.env.API_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return "unavailable";
  }
  if (upstream.status === 401) return "unauthorized";
  if (upstream.status === 404) return "not_found";
  if (!upstream.ok) return "unavailable";
  return (await upstream.json()) as T;
}

const enc = encodeURIComponent;

export async function getQuote(symbol: string): Promise<QuoteResponse | "not_found" | "unauthorized"> {
  const result = await apiGet<QuoteResponse>(`/stocks/${enc(symbol)}/quote`);
  if (result !== "unavailable") return result;
  // The page never shows an error for missing price data: it shows the unavailable state.
  return {
    symbol: symbol.toUpperCase(),
    name: null,
    exchange: null,
    security_type: null,
    currency: null,
    market_state: "closed",
    freshness: "unavailable",
    delay_minutes: null,
    price: null,
    change: null,
    change_pct: null,
    as_of: null,
    day: null,
  };
}

export function getHistory(symbol: string, range: HistoryRange) {
  return apiGet<HistoryResponse>(`/stocks/${enc(symbol)}/history?range=${range}`);
}

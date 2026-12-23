import { auth0 } from "@/lib/auth0";
import type { HistoryResponse, QuoteResponse, StockRange } from "@/lib/stocks";

export class UnauthorizedError extends Error {}

async function apiGet<T>(path: string): Promise<T | null> {
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    throw new UnauthorizedError("no session");
  }
  const upstream = await fetch(`${process.env.API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (upstream.status === 401) throw new UnauthorizedError("token rejected");
  if (upstream.status === 404) return null;
  if (!upstream.ok) throw new Error(`stock API answered ${upstream.status}`);
  return (await upstream.json()) as T;
}

const unavailableQuote = (symbol: string): QuoteResponse => ({
  symbol,
  name: null,
  exchange: null,
  security_type: null,
  currency: "USD",
  market_state: "closed",
  freshness: "unavailable",
  delay_minutes: null,
  price: null,
  change: null,
  change_pct: null,
  as_of: null,
  day: null,
});

/** null means the symbol is unknown. An unreachable API reads as an unavailable price, never an error. */
export async function getQuote(symbol: string): Promise<QuoteResponse | null> {
  try {
    return await apiGet<QuoteResponse>(`/stocks/${encodeURIComponent(symbol)}/quote`);
  } catch (error) {
    if (error instanceof UnauthorizedError) throw error;
    console.error("stock quote fetch failed", error);
    return unavailableQuote(symbol.toUpperCase());
  }
}

export async function getHistory(symbol: string, range: StockRange): Promise<HistoryResponse | null> {
  try {
    return await apiGet<HistoryResponse>(
      `/stocks/${encodeURIComponent(symbol)}/history?range=${range}`,
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) throw error;
    console.error("stock history fetch failed", error);
    return { symbol: symbol.toUpperCase(), range, freshness: "unavailable", points: [] };
  }
}

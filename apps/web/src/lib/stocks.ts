// The market overview (STORY-043) has no route yet; point this at it once it does.
export const MARKET_OVERVIEW_HREF = "/organizations";

/** Mirrors the API's symbol path pattern, so nothing else reaches an upstream URL. */
export const isValidSymbol = (symbol: string): boolean => /^[A-Za-z.-]{1,10}$/.test(symbol) && !/^\.+$/.test(symbol);

export type StockRange ="1D" | "1W" | "1M" | "1Y" | "5Y";

export const STOCK_RANGES: { id: StockRange; label: string; ariaLabel: string }[] = [
  { id: "1D", label: "1D", ariaLabel: "1 day" },
  { id: "1W", label: "1W", ariaLabel: "1 week" },
  { id: "1M", label: "1M", ariaLabel: "1 month" },
  { id: "1Y", label: "1Y", ariaLabel: "1 year" },
  { id: "5Y", label: "5Y", ariaLabel: "5 years" },
];

export type DayFigures = {
  open: number;
  high: number;
  low: number;
  previous_close: number;
  volume: number;
};

export type QuoteResponse = {
  symbol: string;
  name: string | null;
  exchange: string | null;
  security_type: string | null;
  currency: string;
  market_state: "open" | "closed";
  freshness: "delayed" | "last_close" | "stale" | "unavailable";
  delay_minutes: number | null;
  price: number | null;
  change: number | null;
  change_pct: number | null;
  as_of: string | null;
  day: DayFigures | null;
};

export type HistoryPoint = { t: string; close: number };

export type HistoryResponse = {
  symbol: string;
  range: StockRange;
  freshness: "fresh" | "stale" | "unavailable";
  points: HistoryPoint[];
};

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatPrice(n: number): string {
  return usd.format(n);
}

export function formatVolume(n: number): string {
  const units: [number, string][] = [
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ];
  for (const [size, suffix] of units) {
    if (n >= size) return `${(n / size).toFixed(1)}${suffix}`;
  }
  return String(n);
}

const asOfParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/New_York",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function formatAsOf(iso: string): string {
  const p = Object.fromEntries(asOfParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${String(p.dayPeriod).toUpperCase()} ET`;
}

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}`;

export function formatChange(change: number, pct: number): { up: boolean; text: string } {
  const up = change >= 0;
  return { up, text: `${up ? "Up" : "Down"} ${signed(change)} (${signed(pct)}%)` };
}

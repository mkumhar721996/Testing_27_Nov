export type HistoryRange = "1D" | "1W" | "1M" | "1Y" | "5Y";
export type Freshness = "delayed" | "last_close" | "stale" | "unavailable";

// Target of the "Back" link; STORY-043 (market overview) sets the real path.
export const MARKET_OVERVIEW_HREF = "/organizations";

export const RANGES: { id: HistoryRange; label: string }[] = [
  { id: "1D", label: "1 day" },
  { id: "1W", label: "1 week" },
  { id: "1M", label: "1 month" },
  { id: "1Y", label: "1 year" },
  { id: "5Y", label: "5 years" },
];

export function isHistoryRange(value: string | null): value is HistoryRange {
  return RANGES.some((r) => r.id === value);
}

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
  currency: string | null;
  market_state: "open" | "closed";
  freshness: Freshness;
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
  range: HistoryRange;
  market_state: "open" | "closed";
  freshness: Freshness;
  as_of: string | null;
  points: HistoryPoint[];
};

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatPrice = (n: number) => usd.format(n);

export function formatVolume(n: number): string {
  const units: [number, string][] = [
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ];
  for (const [size, suffix] of units) {
    if (n >= size) return `${Number((n / size).toFixed(1))}${suffix}`;
  }
  return String(n);
}

const eastern = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

// "22 Dec 2026, 4:00 PM ET"
export function formatAsOf(iso: string): string {
  const p = Object.fromEntries(eastern.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod} ET`;
}

export function formatChange(
  change: number,
  pct: number,
): { direction: "up" | "down" | "flat"; text: string } {
  if (change === 0) return { direction: "flat", text: "Unchanged 0.00 (0.00%)" };
  const sign = change > 0 ? "+" : "−";
  const direction = change > 0 ? "up" : "down";
  const word = change > 0 ? "Up" : "Down";
  return {
    direction,
    text: `${word} ${sign}${Math.abs(change).toFixed(2)} (${sign}${Math.abs(pct).toFixed(2)}%)`,
  };
}

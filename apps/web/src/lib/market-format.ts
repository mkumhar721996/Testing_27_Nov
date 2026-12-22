const AS_OF = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const MONEY = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const NUMBER = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "9 Dec 2026, 10:45 AM ET": market times are always New York time. */
export function formatAsOf(iso: string): string {
  const part = Object.fromEntries(AS_OF.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${part.day} ${part.month} ${part.year}, ${part.hour}:${part.minute} ${part.dayPeriod} ET`;
}

/** "+0.62%" or "−0.37%" (a real minus sign). */
export function formatPercent(n: number): string {
  const sign = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${sign}${Math.abs(n).toFixed(2)}%`;
}

export const formatMoney = (n: number) => MONEY.format(n);
export const formatIndexValue = (n: number) => NUMBER.format(n);

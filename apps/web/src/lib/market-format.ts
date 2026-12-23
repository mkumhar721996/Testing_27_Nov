const asOfDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const asOfTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
});
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const plain = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "9 Dec 2026, 10:45 AM ET": market times are always New York time. */
export function formatAsOf(iso: string): string {
  const date = new Date(iso);
  const parts = asOfDate.formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("day")} ${part("month")} ${part("year")}, ${asOfTime.format(date)} ET`;
}

/** "+0.62%" / "−0.37%" with a real minus sign. */
export function formatPercent(n: number): string {
  const sign = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${sign}${plain.format(Math.abs(n))}%`;
}

export function formatMoney(n: number): string {
  return money.format(n);
}

export function formatIndexValue(n: number): string {
  return plain.format(n);
}

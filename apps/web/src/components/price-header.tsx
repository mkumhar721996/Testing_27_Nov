import { formatAsOf, formatChange, formatPrice, type QuoteResponse } from "@/lib/stocks";

function metaLine(quote: QuoteResponse): string | null {
  if (!quote.as_of) return null;
  const asOf = formatAsOf(quote.as_of);
  if (quote.freshness === "delayed") {
    return `Price as of ${asOf}. Delayed about ${quote.delay_minutes ?? 15} minutes.`;
  }
  if (quote.freshness === "last_close") return `Last close on ${asOf}.`;
  return `Last known price as of ${asOf}.`;
}

export function PriceHeader({ quote }: { quote: QuoteResponse }) {
  const meta = metaLine(quote);
  const change =
    quote.change !== null && quote.change_pct !== null
      ? formatChange(quote.change, quote.change_pct)
      : null;
  return (
    <section className="price-header" aria-label="Current price">
      {quote.price === null ? (
        <span className="price">Price not available</span>
      ) : (
        <span className="price">{formatPrice(quote.price)}</span>
      )}
      <div className="price-meta">
        {change && (
          <span className={`badge ${change.up ? "badge-success" : "badge-danger"}`}>{change.text}</span>
        )}
        {meta && <span className="text-sm text-muted">{meta}</span>}
      </div>
    </section>
  );
}

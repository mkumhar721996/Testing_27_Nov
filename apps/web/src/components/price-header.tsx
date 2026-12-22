import Link from "next/link";
import { formatAsOf, formatChange, formatPrice, MARKET_OVERVIEW_HREF, type QuoteResponse } from "@/lib/stocks";

export function StockTitle({ quote }: { quote: QuoteResponse }) {
  return (
    <div className="page-header">
      <Link className="btn btn-ghost btn-sm back-link" href={MARKET_OVERVIEW_HREF}>
        Back to market overview
      </Link>
      <div className="title-row">
        <h1 className="page-title">{quote.name ?? quote.symbol}</h1>
        {quote.name ? <span className="ticker">{quote.symbol}</span> : null}
        {quote.exchange ? <span className="badge badge-primary">{quote.exchange}</span> : null}
        {quote.security_type ? <span className="badge">{quote.security_type}</span> : null}
      </div>
    </div>
  );
}

function metaLine(quote: QuoteResponse, asOf: string): string {
  if (quote.freshness === "delayed") {
    return `Price as of ${asOf}. Delayed about ${quote.delay_minutes ?? 15} minutes.`;
  }
  if (quote.freshness === "last_close") return `Last close on ${asOf}.`;
  return `Last known price as of ${asOf}.`;
}

export function PriceFigure({ quote }: { quote: QuoteResponse }) {
  if (quote.price === null || quote.as_of === null) {
    return (
      <section className="price-header" aria-label="Current price">
        <span className="price">Price not available</span>
      </section>
    );
  }
  const change =
    quote.change !== null && quote.change_pct !== null
      ? formatChange(quote.change, quote.change_pct)
      : null;
  const tone = change?.direction === "up" ? " badge-success" : change?.direction === "down" ? " badge-danger" : "";
  return (
    <section className="price-header" aria-label="Current price">
      <span className="price">{formatPrice(quote.price)}</span>
      <div className="price-meta">
        {change ? <span className={`badge${tone}`}>{change.text}</span> : null}
        <span className="text-sm text-muted">{metaLine(quote, formatAsOf(quote.as_of))}</span>
      </div>
    </section>
  );
}

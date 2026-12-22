import type { QuoteResponse } from "@/lib/stocks";

// A missing or old price is a calm warning in a status region, never an error alert.
export function MarketAlert({ quote }: { quote: QuoteResponse }) {
  const subject = quote.name ?? quote.symbol;
  if (quote.freshness === "unavailable") {
    return (
      <div className="alert alert-warning" role="status">
        <strong>The price is unavailable.</strong> We could not get a price for {subject} yet. Try
        again in a few minutes.
      </div>
    );
  }
  if (quote.freshness === "stale") {
    return (
      <div className="alert alert-warning" role="status">
        <strong>This price is stale.</strong> We could not get a newer price for {subject}, so you
        are seeing the last known price. The figures below are as of the same time.
      </div>
    );
  }
  if (quote.freshness === "last_close") {
    return (
      <div className="alert alert-info" role="status">
        <strong>Market is closed.</strong> Showing the last close.
      </div>
    );
  }
  return (
    <div className="alert alert-info" role="status">
      <strong>Market is open.</strong> This price is about {quote.delay_minutes ?? 15} minutes
      behind the market.
    </div>
  );
}

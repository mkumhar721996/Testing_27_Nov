import type { QuoteResponse } from "@/lib/stocks";
import { RefreshButton } from "./refresh-button";

export function MarketAlert({ quote }: { quote: QuoteResponse }) {
  const subject = quote.name ?? quote.symbol;
  if (quote.freshness === "delayed") {
    return (
      <div className="alert alert-info" role="status">
        <strong>Market is open.</strong> This price is about {quote.delay_minutes ?? 15} minutes behind
        the market.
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
    <div className="alert alert-warning" role="status">
      {quote.freshness === "stale" ? (
        <>
          <strong>This price is stale.</strong> We could not get a newer price for {subject}, so you
          are seeing the last known price. The chart and figures below are as of the same time.
        </>
      ) : (
        <>
          <strong>The price is unavailable.</strong> We could not get a price for {subject} right now.
          Try again in a few minutes.
        </>
      )}
      <div>
        <RefreshButton />
      </div>
    </div>
  );
}

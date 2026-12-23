import { formatPrice, formatVolume, type QuoteResponse } from "@/lib/stocks";

export function TradingStats({ quote }: { quote: QuoteResponse }) {
  const title = quote.market_state === "closed" ? "Last session" : "Today's trading";
  const day = quote.day;
  return (
    <section className="card card-flush" aria-labelledby="trading-stats-title">
      <div className="card-head">
        <h2 id="trading-stats-title">{title}</h2>
      </div>
      {day ? (
        <dl className="stat-list">
          <div className="stat-row">
            <dt>Open</dt>
            <dd>{formatPrice(day.open)}</dd>
          </div>
          <div className="stat-row">
            <dt>Day high</dt>
            <dd>{formatPrice(day.high)}</dd>
          </div>
          <div className="stat-row">
            <dt>Day low</dt>
            <dd>{formatPrice(day.low)}</dd>
          </div>
          <div className="stat-row">
            <dt>Previous close</dt>
            <dd>{formatPrice(day.previous_close)}</dd>
          </div>
          <div className="stat-row">
            <dt>Volume</dt>
            <dd>{formatVolume(day.volume)}</dd>
          </div>
        </dl>
      ) : (
        <div className="empty-state">
          <p>Trading figures are not available right now.</p>
        </div>
      )}
    </section>
  );
}

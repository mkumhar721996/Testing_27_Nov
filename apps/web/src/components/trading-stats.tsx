import { formatPrice, formatVolume, type QuoteResponse } from "@/lib/stocks";

export function TradingStats({ quote }: { quote: QuoteResponse }) {
  const title = quote.freshness === "last_close" ? "Last session" : "Today’s trading";
  const day = quote.day;
  const rows = day
    ? [
        ["Open", formatPrice(day.open)],
        ["Day high", formatPrice(day.high)],
        ["Day low", formatPrice(day.low)],
        ["Previous close", formatPrice(day.previous_close)],
        ["Volume", formatVolume(day.volume)],
      ]
    : [];
  return (
    <section className="card card-flush" aria-labelledby="trading-stats-title">
      <div className="card-head">
        <h2 id="trading-stats-title">{title}</h2>
      </div>
      {day ? (
        <dl className="stat-list">
          {rows.map(([label, value]) => (
            <div className="stat-row" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="empty-state">
          <p>The day’s figures are not available right now.</p>
        </div>
      )}
    </section>
  );
}

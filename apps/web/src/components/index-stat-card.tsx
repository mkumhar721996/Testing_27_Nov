import { formatAsOf, formatIndexValue, formatPercent } from "@/lib/market-format";

export type IndexQuote = {
  name: string;
  value: number;
  change_percent: number;
  as_of: string;
};

export function ChangeBadge({ percent }: { percent: number }) {
  const direction = percent > 0 ? "Up" : "Down";
  return (
    <span className={`badge ${percent > 0 ? "badge-success" : "badge-danger"}`}>
      {percent === 0 ? formatPercent(0) : `${direction} ${formatPercent(percent)}`}
    </span>
  );
}

export function IndexStatCard({ index, closed }: { index: IndexQuote; closed: boolean }) {
  return (
    <article className="card index-stat-card">
      <h3 className="text-md text-muted">{index.name}</h3>
      <p className="index-value">{formatIndexValue(index.value)}</p>
      <div>
        <ChangeBadge percent={index.change_percent} />
      </div>
      <p className="index-close text-sm text-muted">
        {closed ? `Closed ${formatAsOf(index.as_of)}` : "Delayed about 15 minutes"}
      </p>
    </article>
  );
}

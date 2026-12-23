import { formatAsOf, formatIndexValue } from "@/lib/market-format";
import { ChangeBadge } from "./change-badge";

export type IndexQuote = {
  name: string;
  value: number;
  change_percent: number;
  as_of: string;
};

export function IndexStatCard({ index, closed }: { index: IndexQuote; closed: boolean }) {
  return (
    <article className="card index-stat-card">
      <h3 className="text-md text-muted">{index.name}</h3>
      <p className="index-value">{formatIndexValue(index.value)}</p>
      <div>
        <ChangeBadge change={index.change_percent} />
      </div>
      <p className="index-close text-sm text-muted">
        {closed ? `Closed ${formatAsOf(index.as_of)}` : "Delayed about 15 minutes"}
      </p>
    </article>
  );
}

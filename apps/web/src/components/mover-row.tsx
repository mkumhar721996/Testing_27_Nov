import { formatAsOf, formatMoney } from "@/lib/market-format";
import { ChangeBadge } from "./change-badge";

export type Security = {
  ticker: string;
  name: string;
  exchange: string;
  type: string;
  price: number;
  change_percent: number;
  as_of: string;
};

// Not interactive until the stock detail page exists.
export function MoverRow({ security, closed }: { security: Security; closed: boolean }) {
  return (
    <li className="mover-row">
      <span className="ticker">{security.ticker}</span>
      <span>
        <span className="mover-name">{security.name}</span>
        <span className="mover-meta">
          <span className="badge badge-primary">{security.exchange}</span>
          <span className="badge">{security.type}</span>
          {closed && (
            <span className="text-sm text-muted">Closed {formatAsOf(security.as_of)}</span>
          )}
        </span>
      </span>
      <span className="mover-price">
        <span className="num">{formatMoney(security.price)}</span>
        <ChangeBadge change={security.change_percent} />
      </span>
    </li>
  );
}

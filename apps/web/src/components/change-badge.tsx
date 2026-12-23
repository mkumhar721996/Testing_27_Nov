import { formatPercent } from "@/lib/market-format";

/** Direction is shown as text as well as colour: "Up +0.62%" / "Down −0.37%". */
export function ChangeBadge({ change }: { change: number }) {
  if (change === 0) return <span className="badge">{formatPercent(change)}</span>;
  const up = change > 0;
  return (
    <span className={`badge ${up ? "badge-success" : "badge-danger"}`}>
      {up ? "Up" : "Down"} {formatPercent(change)}
    </span>
  );
}

"use client";

import { useRef, useState } from "react";
import { formatPrice, type HistoryPoint, type HistoryRange, type HistoryResponse, RANGES } from "@/lib/stocks";

const RANGE_LABEL: Record<HistoryRange, string> = {
  "1D": "Today, 9:30 AM to 4:00 PM",
  "1W": "Past week",
  "1M": "Past month",
  "1Y": "Past year",
  "5Y": "Past 5 years",
};

const AXIS_OPTIONS: Record<HistoryRange, Intl.DateTimeFormatOptions> = {
  "1D": { hour: "numeric", minute: "2-digit", hour12: true },
  "1W": { day: "numeric", month: "short" },
  "1M": { day: "numeric", month: "short" },
  "1Y": { day: "numeric", month: "short", year: "numeric" },
  "5Y": { month: "short", year: "numeric" },
};

const axisLabel = (range: HistoryRange, iso: string) =>
  new Intl.DateTimeFormat(range === "1D" ? "en-US" : "en-GB", {
    timeZone: "America/New_York",
    ...AXIS_OPTIONS[range],
  }).format(new Date(iso));

const W = 600;
const H = 200;

function plot(points: HistoryPoint[]) {
  const closes = points.map((p) => p.close);
  const lo = Math.min(...closes);
  const hi = Math.max(...closes);
  const y = (v: number) => (H - 10 - ((v - lo) / (hi - lo || 1)) * (H - 20)).toFixed(1);
  const steps = Math.max(points.length - 1, 1);
  const coords = closes.map((v, i) => `${((i / steps) * W).toFixed(1)},${y(v)}`);
  return { lo, hi, coords, ref: y(closes[0]) };
}

function Chart({ data }: { data: HistoryResponse }) {
  const { range, points } = data;
  const { lo, hi, coords, ref } = plot(points);
  const first = points[0].close;
  const last = points[points.length - 1].close;
  const pct = Math.abs(((last - first) / first) * 100).toFixed(1);
  const label = `${RANGE_LABEL[range]}: price ${last >= first ? "rose" : "fell"} about ${pct} percent`;
  return (
    <>
      <div className="chart-plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
          <polygon className="chart-area" points={`0,${H} ${coords.join(" ")} ${W},${H}`} />
          <line className="chart-ref" x1="0" x2={W} y1={ref} y2={ref} />
          <polyline className="chart-line" points={coords.join(" ")} />
        </svg>
        <div className="chart-axis-y text-sm text-muted num">
          <span>{formatPrice(hi)}</span>
          <span>{formatPrice(lo)}</span>
        </div>
      </div>
      <div className="chart-axis-x text-sm text-muted">
        <span>{axisLabel(range, points[0].t)}</span>
        <span>{axisLabel(range, points[points.length - 1].t)}</span>
      </div>
    </>
  );
}

export function PriceChart({ symbol, initial }: { symbol: string; initial: HistoryResponse | null }) {
  const [range, setRange] = useState<HistoryRange>("1D");
  const [data, setData] = useState<HistoryResponse | null>(initial);
  const [status, setStatus] = useState<"idle" | "loading" | "failed">("idle");
  const latest = useRef(0);

  async function select(next: HistoryRange) {
    const request = ++latest.current;
    setRange(next);
    setStatus("loading");
    try {
      const res = await fetch(`/api/stocks/${encodeURIComponent(symbol)}/history?range=${next}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as HistoryResponse;
      if (request !== latest.current) return;
      setData(body);
      setStatus("idle");
    } catch {
      if (request !== latest.current) return;
      setStatus("failed");
    }
  }

  const shown = data && data.range === range && data.points.length > 0 ? data : null;

  return (
    <section className="card card-flush" aria-labelledby="price-history-title">
      <div className="card-head">
        <div>
          <h2 id="price-history-title">Price history</h2>
          <p className="text-sm text-muted">{RANGE_LABEL[range]}</p>
        </div>
        <div className="range-control" role="group" aria-label="Chart range">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-label={r.label}
              aria-pressed={range === r.id}
              onClick={() => select(r.id)}
            >
              {r.id}
            </button>
          ))}
        </div>
      </div>
      <div className="chart-body" aria-busy={status === "loading"}>
        {status === "loading" ? (
          <div className="skeleton skel-chart" />
        ) : status === "failed" ? (
          <div className="empty-state">
            <p>The chart could not be loaded. Try another range.</p>
          </div>
        ) : shown ? (
          <Chart data={shown} />
        ) : (
          <div className="empty-state">
            <p>Price history is not available right now.</p>
          </div>
        )}
      </div>
    </section>
  );
}

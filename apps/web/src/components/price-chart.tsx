"use client";

import { useId, useRef, useState } from "react";
import { STOCK_RANGES, type HistoryPoint, type HistoryResponse, type StockRange } from "@/lib/stocks";

const RANGE_LABEL: Record<StockRange, string> = {
  "1D": "Today, 9:30 AM to 4:00 PM",
  "1W": "Past week",
  "1M": "Past month",
  "1Y": "Past year",
  "5Y": "Past 5 years",
};

const AXIS_FORMAT: Record<StockRange, Intl.DateTimeFormatOptions> = {
  "1D": { hour: "numeric", minute: "2-digit", hour12: true },
  "1W": { day: "numeric", month: "short" },
  "1M": { day: "numeric", month: "short" },
  "1Y": { day: "numeric", month: "short", year: "numeric" },
  "5Y": { month: "short", year: "numeric" },
};

const WIDTH = 600;
const HEIGHT = 200;
const PAD = 10;

const axisLabel = (t: string, range: StockRange) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "America/New_York", ...AXIS_FORMAT[range] })
    .format(new Date(t))
    .replace(/\b(am|pm)\b/, (m) => m.toUpperCase());

function geometry(points: HistoryPoint[]) {
  const closes = points.map((p) => p.close);
  const lo = Math.min(...closes);
  const hi = Math.max(...closes);
  const y = (v: number) => HEIGHT - PAD - ((v - lo) / (hi - lo || 1)) * (HEIGHT - 2 * PAD);
  const line = points
    .map((p, i) => `${((i / Math.max(points.length - 1, 1)) * WIDTH).toFixed(1)},${y(p.close).toFixed(1)}`)
    .join(" ");
  return { lo, hi, line, ref: y(closes[0]).toFixed(1) };
}

export function PriceChart({
  symbol,
  initial,
  marketClosed = false,
}: {
  symbol: string;
  initial: HistoryResponse;
  marketClosed?: boolean;
}) {
  const headingId = useId();
  const [range, setRange] = useState<StockRange>(initial.range);
  const [history, setHistory] = useState<HistoryResponse>(initial);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  async function choose(next: StockRange) {
    const request = ++latest.current;
    setRange(next);
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/stocks/${encodeURIComponent(symbol)}/history?range=${next}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as HistoryResponse;
      if (request === latest.current) setHistory(data);
    } catch {
      if (request === latest.current) setFailed(true);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }

  const rangeLabel =
    range === "1D" && marketClosed ? "Last trading day, 9:30 AM to 4:00 PM" : RANGE_LABEL[range];
  const points = history.points;
  const shape = points.length > 0 ? geometry(points) : null;
  const change = points.length > 1 ? (points[points.length - 1].close / points[0].close - 1) * 100 : 0;
  const description = `${rangeLabel}: price ${change >= 0 ? "rose" : "fell"} about ${Math.abs(change).toFixed(1)} percent`;

  let body;
  if (loading) {
    body = (
      <div className="chart-body" aria-busy="true">
        <p className="text-sm text-muted" role="status">
          Loading the chart…
        </p>
        <div className="skeleton skel-chart" />
      </div>
    );
  } else if (failed) {
    body = (
      <div className="chart-body">
        <p className="text-muted" role="status">
          The chart could not be loaded. Try another range.
        </p>
      </div>
    );
  } else if (!shape) {
    body = (
      <div className="empty-state">
        <p>Price history is not available right now.</p>
      </div>
    );
  } else {
    body = (
      <div className="chart-body">
        <div className="chart-plot">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={description}
          >
            <polygon className="chart-area" points={`0,${HEIGHT} ${shape.line} ${WIDTH},${HEIGHT}`} />
            <line className="chart-ref" x1="0" x2={WIDTH} y1={shape.ref} y2={shape.ref} />
            <polyline className="chart-line" points={shape.line} />
          </svg>
          <div className="chart-axis-y text-sm text-muted num">
            <span>{shape.hi.toFixed(2)}</span>
            <span>{shape.lo.toFixed(2)}</span>
          </div>
        </div>
        <div className="chart-axis-x text-sm text-muted">
          <span>{axisLabel(points[0].t, range)}</span>
          <span>{axisLabel(points[points.length - 1].t, range)}</span>
        </div>
      </div>
    );
  }

  return (
    <section className="card card-flush" aria-labelledby={headingId}>
      <div className="card-head">
        <div>
          <h2 id={headingId}>Price history</h2>
          <p className="text-sm text-muted">{rangeLabel}</p>
        </div>
        <div className="range-control" role="group" aria-label="Chart range">
          {STOCK_RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-label={r.ariaLabel}
              aria-pressed={range === r.id}
              onClick={() => choose(r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {body}
    </section>
  );
}

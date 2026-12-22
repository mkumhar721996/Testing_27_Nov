"use client";

import { useCallback, useEffect, useState } from "react";
import { formatAsOf } from "@/lib/market-format";
import { IndexStatCard, type IndexQuote } from "./index-stat-card";
import { MoverRow, type Security } from "./mover-row";

type Overview = {
  market_state: "open" | "closed";
  delay_minutes: number | null;
  as_of: string;
  indices: IndexQuote[];
  gainers: Security[];
  losers: Security[];
};

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; overview: Overview };

function Loading() {
  const rows = [0, 1, 2, 3];
  return (
    <div aria-busy="true" className="stack">
      <p className="text-muted" role="status">
        Loading the market overview…
      </p>
      <div className="index-grid">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton skel-card" />
        ))}
      </div>
      <div className="mover-grid">
        {[0, 1].map((card) => (
          <div key={card} className="card">
            {rows.map((r) => (
              <div key={r} className="skeleton skel-row" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function MoverCard({
  id,
  title,
  subtitle,
  movers,
  closed,
}: {
  id: string;
  title: string;
  subtitle: string;
  movers: Security[];
  closed: boolean;
}) {
  return (
    <section className="card card-flush" aria-labelledby={id}>
      <div className="card-head">
        <h2 id={id}>{title}</h2>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
      <ul className="mover-list">
        {movers.map((s) => (
          <MoverRow key={s.ticker} security={s} closed={closed} />
        ))}
      </ul>
    </section>
  );
}

export function MarketOverview() {
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const res = await fetch("/api/market-overview", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setState({ kind: "ready", overview: await res.json() });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.kind === "loading") return <Loading />;

  if (state.kind === "error") {
    return (
      <div className="alert alert-danger" role="alert">
        <strong>The market overview is unavailable right now.</strong> We could not reach market
        data. Nothing you have saved is affected, so try again in a moment.
        <div>
          <button className="btn btn-secondary btn-sm" type="button" onClick={load}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const { overview } = state;
  const closed = overview.market_state === "closed";
  const asOf = formatAsOf(overview.as_of);
  const noMovers = overview.gainers.length === 0 && overview.losers.length === 0;
  const when = closed ? "at the last close" : "today";

  return (
    <div className="stack">
      {!noMovers &&
        (closed ? (
          <div className="alert alert-info" role="status">
            <strong>Market is closed.</strong> Showing the last close from {asOf}.
          </div>
        ) : (
          <div className="alert alert-info" role="status">
            <strong>Market is open.</strong> Prices are delayed about 15 minutes. Last updated{" "}
            {asOf}.
          </div>
        ))}
      <section aria-labelledby="indices-heading" className="stack">
        <h2 id="indices-heading" className="index-heading">
          Indices
        </h2>
        <div className="index-grid">
          {overview.indices.map((i) => (
            <IndexStatCard key={i.name} index={i} closed={closed} />
          ))}
        </div>
      </section>
      {noMovers ? (
        <div className="empty-state" role="status">
          <h2>No top movers to show yet</h2>
          <p className="text-muted">
            Top gainers and losers appear once the market has traded for a few minutes. The
            indices above show {closed ? "the last close" : "delayed values"}.
          </p>
          <button className="btn btn-secondary" type="button" onClick={load}>
            Check again
          </button>
        </div>
      ) : (
        <>
          <div className="mover-grid">
            <MoverCard
              id="gainers-heading"
              title="Top gainers"
              subtitle={`Biggest percentage gains ${when}`}
              movers={overview.gainers}
              closed={closed}
            />
            <MoverCard
              id="losers-heading"
              title="Top losers"
              subtitle={`Biggest percentage losses ${when}`}
              movers={overview.losers}
              closed={closed}
            />
          </div>
          <p className="text-sm text-faint">
            Movers are common stocks and ETFs listed on NYSE or Nasdaq that are covered by stock
            search. OTC stocks and other security types are not included.
          </p>
        </>
      )}
    </div>
  );
}

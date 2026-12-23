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

type State = { status: "loading" } | { status: "error" } | { status: "ready"; data: Overview };

export function MarketOverview() {
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/market-overview", { cache: "no-store" });
      if (!res.ok) throw new Error(`Market overview answered ${res.status}`);
      setState({ status: "ready", data: (await res.json()) as Overview });
    } catch {
      setState({ status: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === "loading") return <Loading />;
  if (state.status === "error") {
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

  const { data } = state;
  const closed = data.market_state === "closed";
  const when = closed ? "at the last close" : "today";
  const empty = data.gainers.length === 0 && data.losers.length === 0;

  return (
    <div className="stack">
      {!empty && (
        <div className="alert alert-info" role="status">
          {closed ? (
            <>
              <strong>Market is closed.</strong> Showing the last close from{" "}
              {formatAsOf(data.as_of)}.
            </>
          ) : (
            <>
              <strong>Market is open.</strong> Prices are delayed about 15 minutes. Last updated{" "}
              {formatAsOf(data.as_of)}.
            </>
          )}
        </div>
      )}
      <section aria-labelledby="indices-h" className="stack">
        <h2 id="indices-h" className="index-heading">
          Indices
        </h2>
        <div className="index-grid">
          {data.indices.map((index) => (
            <IndexStatCard key={index.name} index={index} closed={closed} />
          ))}
        </div>
      </section>
      {empty ? (
        <div className="empty-state" role="status">
          <h2>No top movers to show yet</h2>
          <p className="text-muted">
            Top gainers and losers appear once the market has traded for a few minutes. The indices
            above show {closed ? "the last close" : "the latest delayed values"}.
          </p>
          <button className="btn btn-secondary" type="button" onClick={load}>
            Check again
          </button>
        </div>
      ) : (
        <>
          <div className="mover-grid">
            <MoverCard id="gainers-h" title="Top gainers" subtitle={`Biggest percentage gains ${when}`} movers={data.gainers} closed={closed} />
            <MoverCard id="losers-h" title="Top losers" subtitle={`Biggest percentage losses ${when}`} movers={data.losers} closed={closed} />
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
        {movers.map((security) => (
          <MoverRow key={security.ticker} security={security} closed={closed} />
        ))}
      </ul>
    </section>
  );
}

function Loading() {
  return (
    <div className="stack" aria-busy="true">
      <p className="text-muted" role="status">
        Loading the market overview…
      </p>
      <div className="index-grid">
        {[0, 1, 2].map((n) => (
          <div key={n} className="skeleton skel-card" />
        ))}
      </div>
      <div className="mover-grid">
        {[0, 1].map((card) => (
          <div key={card} className="card">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="skeleton skel-row" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

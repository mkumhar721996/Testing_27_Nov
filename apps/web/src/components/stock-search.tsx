"use client";

import { type FormEvent, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { StockResultRow } from "@/components/stock-result-row";
import { type RawSecurity, type Security, toSecurity } from "@/lib/securities";

type SearchState =
  | { kind: "default" }
  | { kind: "loading" }
  | { kind: "results"; term: string; rows: Security[] }
  | { kind: "empty" }
  | { kind: "error" };

const SUGGESTIONS = ["AAPL", "Coca-Cola", "SPY"];

export function StockSearch() {
  const [text, setText] = useState("");
  const [state, setState] = useState<SearchState>({ kind: "default" });
  const inputRef = useRef<HTMLInputElement>(null);
  const latest = useRef(0);

  async function run(raw: string) {
    const term = raw.trim();
    if (!term) {
      setState({ kind: "default" });
      return;
    }
    const id = ++latest.current;
    setState({ kind: "loading" });
    let next: SearchState;
    try {
      const res = await fetch(`/api/securities/search?q=${encodeURIComponent(term)}`);
      if (!res.ok) throw new Error(`search failed: ${res.status}`);
      const rows = ((await res.json()) as RawSecurity[]).map(toSecurity);
      next = rows.length ? { kind: "results", term, rows } : { kind: "empty" };
    } catch {
      next = { kind: "error" };
    }
    if (id === latest.current) setState(next);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void run(text);
  }

  function suggest(term: string) {
    setText(term);
    void run(term);
  }

  function clear() {
    setText("");
    setState({ kind: "default" });
    inputRef.current?.focus();
  }

  return (
    <>
      <form className="search-form" role="search" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="q">Ticker or company name</label>
          <input
            ref={inputRef}
            className="input"
            id="q"
            name="q"
            type="search"
            autoComplete="off"
            placeholder="For example AAPL or Coca-Cola"
            aria-describedby="q-hint"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <span className="field-hint" id="q-hint">
            Press Enter to search.
          </span>
        </div>
        <button className="btn btn-primary" type="submit" disabled={state.kind === "loading"}>
          <Icon name="search" />
          <span>Search</span>
        </button>
      </form>

      {state.kind === "default" && (
        <div className="empty-state">
          <h2>Search for a stock</h2>
          <p className="text-muted">
            Type a ticker such as AAPL, or part of a company name, to see matching stocks and ETFs.
          </p>
          <div className="cluster" role="group" aria-label="Try a search">
            {SUGGESTIONS.map((term) => (
              <button key={term} className="chip" type="button" onClick={() => suggest(term)}>
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      {state.kind === "loading" && (
        <div aria-busy="true">
          <p className="text-muted" role="status">
            Searching stocks…
          </p>
          <div className="skeleton skel-row" />
          <div className="skeleton skel-row" />
          <div className="skeleton skel-row" />
        </div>
      )}

      {state.kind === "results" && (
        <>
          <p className="text-muted" role="status">
            {state.rows.length} {state.rows.length === 1 ? "stock" : "stocks"} matched “{state.term}”
          </p>
          <div className="card card-flush">
            <ul className="result-list" aria-label="Search results">
              {state.rows.map((security) => (
                <li key={security.ticker}>
                  <StockResultRow security={security} />
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-faint">
            Search covers common stocks and ETFs on NYSE and Nasdaq. OTC stocks and other security
            types are not included.
          </p>
        </>
      )}

      {state.kind === "empty" && (
        <div className="empty-state" role="status">
          <h2>No stocks matched your search</h2>
          <p className="text-muted">
            Check the spelling or try a ticker symbol. OTC stocks and preferred shares are not
            covered.
          </p>
          <button className="btn btn-secondary" type="button" onClick={clear}>
            Clear search
          </button>
        </div>
      )}

      {state.kind === "error" && (
        <div className="alert alert-danger" role="alert">
          <strong>Search is unavailable right now.</strong> We could not reach market data. Your
          search text is kept, so you can try again.
          <div>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => run(text)}>
              Try again
            </button>
          </div>
        </div>
      )}
    </>
  );
}

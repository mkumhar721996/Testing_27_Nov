"use client";

import { useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/icon";
import { StockResultRow } from "@/components/stock-result-row";
import { toSecurity, type RawSecurity, type Security } from "@/lib/securities";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "done"; term: string; results: Security[] };

const SUGGESTIONS = ["AAPL", "Coca-Cola", "SPY"];

export function StockSearch() {
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const latest = useRef(0);

  async function run(raw: string) {
    const term = raw.trim();
    if (!term) return;
    const id = ++latest.current;
    setState({ status: "loading" });
    try {
      const res = await fetch(`/api/securities/search?q=${encodeURIComponent(term)}`);
      if (!res.ok) throw new Error(`search failed: ${res.status}`);
      const results = ((await res.json()) as RawSecurity[]).map(toSecurity);
      if (id === latest.current) setState({ status: "done", term, results });
    } catch {
      if (id === latest.current) setState({ status: "error" });
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void run(text);
  }

  function useSuggestion(term: string) {
    setText(term);
    void run(term);
  }

  function clear() {
    latest.current++;
    setText("");
    setState({ status: "idle" });
  }

  return (
    <>
      <form className="search-form" role="search" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="stock-query">Ticker or company name</label>
          <input
            className="input"
            id="stock-query"
            name="q"
            type="search"
            autoComplete="off"
            placeholder="For example AAPL or Coca-Cola"
            aria-describedby="stock-query-hint"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <span className="field-hint" id="stock-query-hint">
            Press Enter to search.
          </span>
        </div>
        <button className="btn btn-primary" type="submit">
          <Icon name="search" />
          <span>Search</span>
        </button>
      </form>

      {state.status === "idle" && (
        <div className="empty-state">
          <h2>Search for a stock</h2>
          <p className="text-muted">
            Type a ticker such as AAPL, or part of a company name, to see matching stocks and ETFs.
          </p>
          <div className="cluster" role="group" aria-label="Try a search">
            {SUGGESTIONS.map((term) => (
              <button key={term} className="chip" type="button" onClick={() => useSuggestion(term)}>
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      {state.status === "loading" && (
        <div aria-busy="true">
          <p className="text-muted" role="status">
            Searching stocks…
          </p>
          <div className="skeleton skel-row" />
          <div className="skeleton skel-row" />
          <div className="skeleton skel-row" />
        </div>
      )}

      {state.status === "done" && state.results.length > 0 && (
        <div className="stack">
          <p className="text-muted" role="status">
            {state.results.length} {state.results.length === 1 ? "stock" : "stocks"} matched “
            {state.term}”
          </p>
          <div className="card card-flush">
            <ul className="result-list" aria-label="Search results">
              {state.results.map((security) => (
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
        </div>
      )}

      {state.status === "done" && state.results.length === 0 && (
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

      {state.status === "error" && (
        <div className="alert alert-danger" role="alert">
          <strong>Search is unavailable right now.</strong> We could not reach market data. Your
          search text is kept, so you can try again.
          <div>
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              onClick={() => void run(text)}
            >
              Try again
            </button>
          </div>
        </div>
      )}
    </>
  );
}

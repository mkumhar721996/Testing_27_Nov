"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icon";

export type Expense = {
  id: string;
  organization_id: string;
  owner_sub: string;
  date: string;
  merchant: string;
  category: string;
  amount: string;
  notes: string;
  status: "draft" | "submitted" | "approved";
};

type Filters = {
  search: string;
  category: string;
  status: string;
  date_from: string;
  date_to: string;
  amount_min: string;
  amount_max: string;
};

type Load = { status: "loading" } | { status: "error" } | { status: "ready" };

const NO_FILTERS: Filters = {
  search: "",
  category: "",
  status: "",
  date_from: "",
  date_to: "",
  amount_min: "",
  amount_max: "",
};

const STATUSES = [
  { id: "draft", label: "Draft", badge: "badge" },
  { id: "submitted", label: "Submitted", badge: "badge badge-primary" },
  { id: "approved", label: "Approved", badge: "badge badge-success" },
] as const;

function toQuery(filters: Filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim()) params.set(key, value.trim());
  }
  return params.toString();
}

export function ExpensesView({
  orgId,
  currency,
  isAdmin,
  onAddExpense = () => {},
}: {
  orgId: string;
  currency: string;
  isAdmin: boolean;
  onAddExpense?: () => void;
}) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [draft, setDraft] = useState<Filters>(NO_FILTERS);
  const [applied, setApplied] = useState<Filters>(NO_FILTERS);

  const base = `/api/organizations/${encodeURIComponent(orgId)}/expenses`;
  const query = toQuery(applied);
  const filtered = query !== "";
  const money = new Intl.NumberFormat(undefined, { style: "currency", currency });

  const fetchExpenses = useCallback(async () => {
    setLoad({ status: "loading" });
    try {
      const res = await fetch(`${base}?${query}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const body = await res.json();
      setExpenses(body.items);
      setCategories(body.categories);
      setLoad({ status: "ready" });
    } catch {
      setLoad({ status: "error" });
    }
  }, [base, query]);

  useEffect(() => {
    void fetchExpenses();
  }, [fetchExpenses]);

  const field = (key: keyof Filters) => ({
    value: draft[key],
    onChange: (e: { target: { value: string } }) => setDraft({ ...draft, [key]: e.target.value }),
  });

  function apply(e: FormEvent) {
    e.preventDefault();
    setApplied(draft);
  }

  function clear() {
    setDraft(NO_FILTERS);
    setApplied(NO_FILTERS);
  }

  const addExpense = (
    <button className="btn btn-primary" type="button" onClick={onAddExpense}>
      <Icon name="plus" />
      Add expense
    </button>
  );

  const empty = load.status === "ready" && expenses.length === 0;

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Expenses</h1>
        {!(empty && !filtered) && <div className="page-actions">{addExpense}</div>}
      </div>
      <div className="page-body">
        <form className="toolbar expenses-filters" onSubmit={apply}>
          <div className="field">
            <label htmlFor="expense-search">Search</label>
            <input
              id="expense-search"
              className="input"
              type="search"
              placeholder="Merchant or notes"
              {...field("search")}
            />
          </div>
          <div className="field">
            <label htmlFor="expense-category">Category</label>
            <select id="expense-category" className="select" {...field("category")}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="expense-status">Status</label>
            <select id="expense-status" className="select" {...field("status")}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <fieldset className="field expenses-range">
            <legend>Date range</legend>
            <label htmlFor="expense-from">From</label>
            <input id="expense-from" className="input" type="date" {...field("date_from")} />
            <label htmlFor="expense-to">To</label>
            <input id="expense-to" className="input" type="date" {...field("date_to")} />
          </fieldset>
          <fieldset className="field expenses-range">
            <legend>Amount</legend>
            <label htmlFor="expense-min">Min amount</label>
            <input
              id="expense-min"
              className="input"
              type="number"
              min="0"
              step="0.01"
              {...field("amount_min")}
            />
            <label htmlFor="expense-max">Max amount</label>
            <input
              id="expense-max"
              className="input"
              type="number"
              min="0"
              step="0.01"
              {...field("amount_max")}
            />
          </fieldset>
          <div className="expenses-actions">
            <button className="btn btn-primary" type="submit">
              <Icon name="filter" />
              Apply filters
            </button>
            <button className="btn btn-ghost" type="button" onClick={clear}>
              Clear filters
            </button>
            {empty ? (
              <button className="btn" type="button" disabled>
                Export CSV
              </button>
            ) : (
              <a className="btn" href={`${base}/export?${query}`}>
                Export CSV
              </a>
            )}
          </div>
        </form>

        {load.status === "loading" && (
          <div aria-busy="true">
            <p className="text-muted" role="status">
              Loading expenses.
            </p>
            <div className="stack">
              {[0, 1, 2].map((row) => (
                <div className="skeleton expenses-skeleton" key={row} />
              ))}
            </div>
          </div>
        )}
        {load.status === "error" && (
          <div className="alert alert-danger" role="alert">
            <strong>We could not load the expenses.</strong> Nothing was changed. Check your
            connection and try again.
            <div className="expenses-actions">
              <button
                className="btn btn-primary btn-sm"
                type="button"
                onClick={() => void fetchExpenses()}
              >
                Try again
              </button>
            </div>
          </div>
        )}
        {empty && !filtered && (
          <div className="empty-state">
            <p>No expenses yet. Add an expense to start tracking what you spend.</p>
            {addExpense}
          </div>
        )}
        {empty && filtered && (
          <div className="empty-state">
            <p>No expenses match these filters</p>
            <button className="btn" type="button" onClick={clear}>
              Clear filters
            </button>
          </div>
        )}
        {load.status === "ready" && expenses.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  {isAdmin && <th scope="col">Owner</th>}
                  <th scope="col">Merchant</th>
                  <th scope="col">Category</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((e) => {
                  const status = STATUSES.find((s) => s.id === e.status);
                  return (
                    <tr key={e.id}>
                      <td>{e.date}</td>
                      {isAdmin && <td>{e.owner_sub}</td>}
                      <td>{e.merchant}</td>
                      <td>{e.category}</td>
                      <td>{money.format(Number(e.amount))}</td>
                      <td>
                        <span className={status?.badge ?? "badge"}>{status?.label ?? e.status}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

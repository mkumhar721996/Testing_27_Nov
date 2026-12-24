"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { formatMoney, type Expense } from "@/lib/expenses";
import type { Organization } from "../../organizations-view";
import { ExpenseForm } from "./expense-form";

type Load = "loading" | "error" | "forbidden" | "ready";
type Screen = { name: "list" } | { name: "form"; expense: Expense | null } | { name: "forbidden" };

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function Status({ expense }: { expense: Expense }) {
  if (expense.status === "submitted") return <span className="badge badge-info">Submitted</span>;
  if (expense.status === "approved") return <span className="badge badge-success">Approved</span>;
  return (
    <>
      <span className="badge">Draft</span>
      {expense.returned && <span className="badge badge-warning">Returned</span>}
    </>
  );
}

export function ExpensesView({ orgId }: { orgId: string }) {
  const [load, setLoad] = useState<Load>("loading");
  const [org, setOrg] = useState<Organization | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [screen, setScreen] = useState<Screen>({ name: "list" });
  const [message, setMessage] = useState<string | null>(null);

  const fetchAll = useCallback(
    async (showLoading: boolean) => {
      if (showLoading) setLoad("loading");
      try {
        const [orgs, list] = await Promise.all([
          fetch("/api/organizations", { cache: "no-store" }),
          fetch(`/api/organizations/${orgId}/expenses`, { cache: "no-store" }),
        ]);
        if (list.status === 403) {
          setLoad("forbidden");
          return;
        }
        if (!orgs.ok || !list.ok) throw new Error(String(list.status));
        const found = ((await orgs.json()) as Organization[]).find((o) => o.id === orgId);
        if (!found) throw new Error("organization not found");
        setOrg(found);
        setExpenses(await list.json());
        setLoad("ready");
      } catch {
        setLoad("error");
      }
    },
    [orgId],
  );

  useEffect(() => {
    void fetchAll(true);
  }, [fetchAll]);

  function backToList(note: string | null = null) {
    setMessage(note);
    setScreen({ name: "list" });
    void fetchAll(load !== "ready");
  }

  const isAdmin = org?.role === "admin";
  const addExpense = (
    <button className="btn btn-primary" type="button" onClick={() => setScreen({ name: "form", expense: null })}>
      <Icon name="plus" />
      Add expense
    </button>
  );

  const owners = new Set(expenses.map((e) => e.owner_sub)).size;

  return (
    <div className="page">
      <nav className="tabs" aria-label="Expense tracker sections">
        <Link className="tab" href="/organizations">
          <Icon name="users" />
          Organizations
        </Link>
        <Link className="tab is-active" href={`/organizations/${orgId}/expenses`} aria-current="page">
          <Icon name="tag" />
          Expenses
        </Link>
      </nav>

      <div className="page-header">
        <div className="page-title">
          <h1>Expenses</h1>
          {org && (
            <p className="exp-sub">
              {isAdmin
                ? `All expenses in ${org.name}, recorded by ${owners} ${owners === 1 ? "member" : "members"}. You see everything as an admin.`
                : `Your expenses in ${org.name}. Only you and admins can see them.`}
            </p>
          )}
        </div>
        {screen.name === "list" && load === "ready" && <div className="page-actions">{addExpense}</div>}
      </div>

      <div className="page-body">
        {screen.name === "form" && org && (
          <ExpenseForm
            key={screen.expense?.id ?? "new"}
            orgId={orgId}
            currency={org.currency}
            expense={screen.expense}
            onDone={backToList}
            onCancel={() => backToList()}
            onForbidden={() => setScreen({ name: "forbidden" })}
          />
        )}

        {(screen.name === "forbidden" || (screen.name === "list" && load === "forbidden")) && (
          <div className="empty-state">
            <h3>You can&apos;t edit this expense</h3>
            <p>
              Only its owner or an admin can edit a draft, and members only see their own expenses.
            </p>
            <button className="btn btn-primary" type="button" onClick={() => backToList()}>
              Back to expenses
            </button>
          </div>
        )}

        {screen.name === "list" && (
          <>
            {message && (
              <div className="alert alert-success" role="status">
                {message}
              </div>
            )}
            {load === "loading" && (
              <div className="card stack" aria-busy="true">
                <p className="text-muted" role="status">
                  Loading expenses
                </p>
                {[0, 1, 2].map((row) => (
                  <div className="skel-row" key={row}>
                    {[0, 1, 2, 3, 4].map((cell) => (
                      <span className="skeleton" key={cell} />
                    ))}
                  </div>
                ))}
              </div>
            )}
            {load === "error" && (
              <div className="alert alert-danger" role="alert">
                <div className="stack stack-sm">
                  <strong>Expenses didn&apos;t load</strong>
                  <span>
                    Your connection may have dropped. Nothing you saved was lost. Try again in a
                    moment.
                  </span>
                  <div>
                    <button className="btn btn-secondary" type="button" onClick={() => void fetchAll(true)}>
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            )}
            {load === "ready" && org && expenses.length === 0 && (
              <div className="empty-state">
                <h3>No expenses yet</h3>
                <p>Record your first expense with its receipt. It is saved as a draft.</p>
                {addExpense}
              </div>
            )}
            {load === "ready" && org && expenses.length > 0 && (
              <div className="state-block">
                <div className="table-wrap">
                  <table
                    className="table"
                    aria-label={isAdmin ? "All expenses in the organization" : "Your expenses"}
                  >
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Merchant</th>
                        {isAdmin && <th scope="col">Owner</th>}
                        <th scope="col">Category</th>
                        <th scope="col" className="num">
                          Amount
                        </th>
                        <th scope="col">Status</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((expense) => (
                        <tr key={expense.id}>
                          <td>{dateFormat.format(new Date(`${expense.date}T00:00:00Z`))}</td>
                          <td className="merchant">{expense.merchant}</td>
                          {isAdmin && <td>{expense.is_owner ? "You" : expense.owner_sub}</td>}
                          <td>{expense.category}</td>
                          <td className="num">{formatMoney(expense.amount, org.currency)}</td>
                          <td>
                            <Status expense={expense} />
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className={`btn btn-sm ${expense.can_edit ? "btn-secondary" : "btn-ghost"}`}
                                aria-label={`${expense.can_edit ? "Edit" : "View"} ${expense.merchant}`}
                                onClick={() => setScreen({ name: "form", expense })}
                              >
                                {expense.can_edit ? "Edit" : "View"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

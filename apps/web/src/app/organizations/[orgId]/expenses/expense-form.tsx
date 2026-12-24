"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  formatSize,
  validateExpense,
  type Category,
  type Expense,
  type ExpenseErrors,
} from "@/lib/expenses";
import { ReceiptDrop, type CurrentReceipt } from "./receipt-drop";

type Props = {
  orgId: string;
  currency: string;
  expense: Expense | null;
  onDone: (message: string) => void;
  onCancel: () => void;
  onForbidden: () => void;
};

const FIELD_IDS = {
  amount: "expense-amount",
  date: "expense-date",
  merchant: "expense-merchant",
  categoryId: "expense-category",
} as const;

const STATUS_LABEL = { draft: "Draft", submitted: "Submitted", approved: "Approved" } as const;

export function ExpenseForm({ orgId, currency, expense, onDone, onCancel, onForbidden }: Props) {
  const [saved, setSaved] = useState<Expense | null>(expense);
  const [categories, setCategories] = useState<Category[]>([]);
  const [amount, setAmount] = useState(expense?.amount ?? "");
  const [date, setDate] = useState(expense?.date ?? "");
  const [merchant, setMerchant] = useState(expense?.merchant ?? "");
  const [categoryId, setCategoryId] = useState(expense?.category_id ?? "");
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [staged, setStaged] = useState<File | null>(null);
  const [stagedUrl, setStagedUrl] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [errors, setErrors] = useState<ExpenseErrors>({});
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const base = `/api/organizations/${orgId}/expenses`;
  const locked = saved !== null && !saved.can_edit;

  useEffect(() => {
    let active = true;
    fetch(`/api/organizations/${orgId}/categories`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((list: Category[]) => active && setCategories(list))
      .catch(() => active && setCategories([]));
    return () => {
      active = false;
    };
  }, [orgId]);

  useEffect(() => {
    if (!staged || !staged.type.startsWith("image/") || typeof URL.createObjectURL !== "function") {
      setStagedUrl(null);
      return;
    }
    const url = URL.createObjectURL(staged);
    setStagedUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [staged]);

  let current: CurrentReceipt | null = null;
  if (staged) {
    current = { name: staged.name, size: staged.size, type: staged.type, previewUrl: stagedUrl };
  } else if (saved?.receipt && !removed) {
    current = {
      name: saved.receipt.filename,
      size: saved.receipt.size_bytes,
      type: saved.receipt.content_type,
      previewUrl: `${base}/${saved.id}/receipt`,
    };
  }

  function stageFile(file: File) {
    setStaged(file);
    setReceiptError(null);
  }

  function removeReceipt() {
    setReceiptError(null);
    if (staged) setStaged(null);
    else setRemoved(true);
  }

  async function uploadReceipt(id: string, file: File): Promise<string | null> {
    const res = await fetch(`${base}/${id}/receipt?filename=${encodeURIComponent(file.name)}`, {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (res.ok) return null;
    const body = await res.json().catch(() => null);
    return typeof body?.detail === "string" ? body.detail : "The receipt could not be attached. Try again.";
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateExpense({ amount, date, merchant, categoryId, notes });
    setErrors(found);
    setFormError(null);
    const firstInvalid = (Object.keys(FIELD_IDS) as (keyof typeof FIELD_IDS)[]).find((key) => found[key]);
    if (firstInvalid) {
      document.getElementById(FIELD_IDS[firstInvalid])?.focus();
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(saved ? `${base}/${saved.id}` : base, {
        method: saved ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amount.trim().replace(",", "."),
          date,
          merchant: merchant.trim(),
          category_id: categoryId,
          notes,
        }),
      });
      if (res.status === 403) {
        onForbidden();
        return;
      }
      if (res.status === 409) {
        setFormError("This expense is locked and can't be edited.");
        return;
      }
      if (!res.ok) {
        setFormError(
          res.status === 422
            ? "The expense wasn't saved. Check the fields and the category, then try again."
            : "The expense wasn't saved. Try again in a moment.",
        );
        return;
      }
      const wasNew = saved === null;
      const result: Expense = await res.json();
      setSaved(result);

      if (removed && result.receipt) {
        await fetch(`${base}/${result.id}/receipt`, { method: "DELETE" });
        setRemoved(false);
      }
      if (staged) {
        const problem = await uploadReceipt(result.id, staged);
        if (problem) {
          setReceiptError(problem);
          setStaged(null);
          return;
        }
      }
      onDone(wasNew ? "Expense saved as a draft." : `Changes saved. ${merchant.trim()} is still a draft.`);
    } catch {
      setFormError("The expense wasn't saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  const status = saved ? (saved.returned ? "draft" : saved.status) : null;
  const title = !saved ? "Add expense" : locked ? "View expense" : "Edit expense";
  const adminEditing = saved !== null && !saved.is_owner && saved.can_edit;

  function field(key: keyof typeof FIELD_IDS) {
    return {
      id: FIELD_IDS[key],
      className: errors[key] ? "input is-invalid" : "input",
      disabled: locked,
      "aria-invalid": errors[key] ? true : undefined,
      "aria-describedby": errors[key] ? `${FIELD_IDS[key]}-err` : undefined,
    };
  }

  const fieldError = (key: keyof typeof FIELD_IDS) =>
    errors[key] ? (
      <p className="field-error" id={`${FIELD_IDS[key]}-err`}>
        {errors[key]}
      </p>
    ) : null;

  return (
    <form className="card form-card" onSubmit={submit} noValidate aria-labelledby="expense-form-title">
      <div className="form-head">
        <h3 id="expense-form-title">{title}</h3>
        {status && <span className="badge">{STATUS_LABEL[status]}</span>}
      </div>
      <div className="stack">
        {formError && (
          <div className="alert alert-danger" role="alert">
            {formError}
          </div>
        )}
        {saved?.returned && (
          <div className="alert alert-info">
            <div>
              <strong>Returned for changes.</strong>{" "}
              {saved.returned.reason ? `${saved.returned.reason} ` : ""}It is a draft again, so you
              can edit it.
            </div>
          </div>
        )}
        {adminEditing && (
          <div className="alert alert-info">
            <strong>Editing as an admin.</strong> This draft was recorded by another member.
          </div>
        )}
        {locked && saved && (
          <div className="alert alert-warning" role="status">
            <div>
              <strong>
                {saved.status === "draft"
                  ? "You can't edit this expense."
                  : `${STATUS_LABEL[saved.status]} expenses are locked.`}
              </strong>{" "}
              {saved.status === "draft"
                ? "Only its owner or an admin can edit a draft."
                : "They can't be edited."}
            </div>
          </div>
        )}

        <div className="form-grid">
          <div className="field">
            <label htmlFor={FIELD_IDS.amount}>{`Amount in ${currency} (required)`}</label>
            <input
              {...field("amount")}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {fieldError("amount")}
          </div>
          <div className="field">
            <label htmlFor={FIELD_IDS.date}>Date (required)</label>
            <input {...field("date")} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            {fieldError("date")}
          </div>
        </div>
        <div className="field">
          <label htmlFor={FIELD_IDS.merchant}>Merchant (required)</label>
          <input
            {...field("merchant")}
            autoComplete="off"
            placeholder="e.g. Café Berlin"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
          />
          {fieldError("merchant")}
        </div>
        <div className="field">
          <label htmlFor={FIELD_IDS.categoryId}>Category (required)</label>
          <select
            {...field("categoryId")}
            className={errors.categoryId ? "select is-invalid" : "select"}
            aria-describedby={`expense-category-hint${errors.categoryId ? " expense-category-err" : ""}`}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Choose a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <p className="field-hint" id="expense-category-hint">
            Your organization&apos;s categories, managed in Categories &amp; Budgets.
          </p>
          {fieldError("categoryId")}
        </div>
        <div className="field">
          <label htmlFor="expense-notes">Notes (optional)</label>
          <textarea
            id="expense-notes"
            className="textarea"
            placeholder="Who it was for, or what it covered"
            disabled={locked}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <ReceiptDrop
          current={current}
          onAttach={stageFile}
          onRemove={removeReceipt}
          locked={locked}
          error={receiptError}
        />
        {staged && (
          <p className="field-hint">{`${staged.name} (${formatSize(staged.size)}) is attached when you save.`}</p>
        )}

        <div className="cluster form-actions">
          {locked ? (
            <button type="button" className="btn btn-primary" onClick={onCancel}>
              Back to expenses
            </button>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={onCancel}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saved ? "Save changes" : "Save draft"}
              </button>
            </>
          )}
        </div>
      </div>
    </form>
  );
}

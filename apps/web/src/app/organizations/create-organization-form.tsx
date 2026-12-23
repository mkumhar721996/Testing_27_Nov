"use client";

import { useState, type FormEvent } from "react";
import { SUPPORTED_CURRENCIES } from "@/lib/currencies";
import type { Organization } from "./organizations-view";

type Props = {
  onCreated: (organization: Organization) => void;
  onCancel: () => void;
};

type Errors = { name?: string; currency?: string; form?: string };

const unsupported = (code: string) =>
  `${code} is not supported. Choose ${SUPPORTED_CURRENCIES.slice(0, -1).join(", ")} or ${SUPPORTED_CURRENCIES.at(-1)}.`;

export function CreateOrganizationForm({ onCreated, onCancel }: Props) {
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    const next: Errors = {};
    if (!trimmed) {
      next.name = "Enter an organization name.";
      next.form = "Nothing was created. Enter a name to continue.";
    }
    if (!currency) next.currency = "Choose a currency from the list. You cannot change it later.";
    if (next.name || next.currency) {
      setErrors(next);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, currency }),
      });
      if (res.status === 201) {
        onCreated(await res.json());
        return;
      }
      if (res.status === 422) {
        const body = await res.json().catch(() => null);
        const fields: unknown[] = (body?.detail ?? []).map((d: { loc: unknown[] }) => d.loc.at(-1));
        const found: Errors = {};
        if (fields.includes("currency")) found.currency = unsupported(currency);
        if (fields.includes("name")) found.name = "Enter an organization name.";
        if (found.currency || found.name) {
          setErrors(found);
          return;
        }
      }
      setErrors({ form: "Nothing was created. Try again in a moment." });
    } catch {
      setErrors({ form: "Nothing was created. Check your connection and try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit} noValidate aria-labelledby="new-org-title">
      <h2 className="text-xl" id="new-org-title">
        New organization
      </h2>
      {errors.form && (
        <div className="alert alert-danger" role="alert">
          {errors.form}
        </div>
      )}
      <div className="field">
        <label htmlFor="org-name">Organization name</label>
        <input
          className={errors.name ? "input is-invalid" : "input"}
          id="org-name"
          name="org-name"
          placeholder="e.g. Northwind Studio"
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "org-name-err" : undefined}
        />
        {errors.name && (
          <p className="field-error" id="org-name-err" role="alert">
            {errors.name}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="org-currency">Currency</label>
        <select
          className={errors.currency ? "input is-invalid" : "input"}
          id="org-currency"
          name="org-currency"
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          aria-invalid={errors.currency ? true : undefined}
          aria-describedby={errors.currency ? "org-currency-err" : "org-currency-hint"}
        >
          <option value="">Choose a currency</option>
          {SUPPORTED_CURRENCIES.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
        {errors.currency ? (
          <p className="field-error" id="org-currency-err" role="alert">
            {errors.currency}
          </p>
        ) : (
          <p className="field-hint" id="org-currency-hint">
            Every expense and budget uses this currency. You cannot change it after you create the
            organization.
          </p>
        )}
      </div>
      <p className="field-hint">You become the first admin of this organization.</p>
      <div className="panel-actions">
        <button className="btn" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          Create organization
        </button>
      </div>
    </form>
  );
}

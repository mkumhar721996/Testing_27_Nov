"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { FieldErrors, Service } from "@/lib/provider-api";
import { cleanPrice, validatePrice } from "@/lib/price";

type Props = {
  service?: Service;
  onSave: (name: string, price: string) => Promise<FieldErrors>;
  onClose: () => void;
};

export function ServiceDialog({ service, onSave, onClose }: Props) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const priceField = useRef<HTMLInputElement>(null);

  useEffect(() => nameField.current?.focus(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = (nameField.current?.value ?? "").trim();
    const rawPrice = priceField.current?.value ?? "";
    const found: FieldErrors = {};
    if (!name) found.name = "Enter a service name.";
    const priceError = validatePrice(rawPrice);
    if (priceError) found.price = priceError;
    setErrors(found);
    if (found.name) return nameField.current?.focus();
    if (found.price) return priceField.current?.focus();

    setSaving(true);
    const result = await onSave(name, cleanPrice(rawPrice));
    setSaving(false);
    setErrors(result);
    if (result.name) nameField.current?.focus();
    else if (result.price) priceField.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") onClose();
  }

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-title"
        onKeyDown={onKeyDown}
      >
        <form className="stack" noValidate onSubmit={submit}>
          <h2 id="svc-title" className="text-xl">
            {service ? "Edit service" : "Add a service"}
          </h2>
          <div className="field">
            <label htmlFor="svc-name">Service name</label>
            <input
              className="input"
              id="svc-name"
              ref={nameField}
              defaultValue={service?.name ?? ""}
              autoComplete="off"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby="svc-name-msg"
            />
            <span className="field-error" id="svc-name-msg" role="alert">
              {errors.name}
            </span>
          </div>
          <div className="field">
            <label htmlFor="svc-price">Fixed price (AUD)</label>
            <input
              className="input"
              id="svc-price"
              ref={priceField}
              defaultValue={service?.price ?? ""}
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={errors.price ? true : undefined}
              aria-describedby="svc-price-hint svc-price-msg"
            />
            <span className="field-hint" id="svc-price-hint">
              A positive amount with up to two decimal places, like 89.50.
            </span>
            <span className="field-error" id="svc-price-msg" role="alert">
              {errors.price}
            </span>
          </div>
          <p className="text-muted text-sm">
            Customers see this once operations staff approve it. Bookings already made keep the
            price they were booked at.
          </p>
          {errors.form && (
            <span className="field-error" role="alert">
              {errors.form}
            </span>
          )}
          <div className="modal-actions">
            <button className="btn btn-ghost" type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save service"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

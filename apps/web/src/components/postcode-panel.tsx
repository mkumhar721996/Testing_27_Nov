"use client";

import { useState, type FormEvent } from "react";
import type { Postcode } from "@/lib/provider-api";

type Props = {
  postcodes: Postcode[];
  onAdd: (code: string) => Promise<string | null>;
  onRemove: (code: string) => void;
};

export function PostcodePanel({ postcodes, onAdd, onRemove }: Props) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = value.trim();
    let message: string | null = null;
    if (!/^[0-9]{4}$/.test(code)) message = "Enter a 4-digit postcode, like 2000.";
    else if (postcodes.some((p) => p.code === code)) message = `You already serve ${code}.`;
    else message = await onAdd(code);
    setError(message ?? "");
    if (!message) setValue("");
  }

  return (
    <div className="panel">
      <h2 className="text-lg">Postcodes served</h2>
      {postcodes.length > 0 ? (
        <div className="pc-chips" role="list" aria-label="Postcodes served">
          {postcodes.map((postcode) => (
            <span className="pc-chip" role="listitem" key={postcode.code}>
              <code>{postcode.code}</code>
              {postcode.pending && <span className="badge badge-warning">Awaiting approval</span>}
              <button
                type="button"
                aria-label={`Remove postcode ${postcode.code}`}
                onClick={() => onRemove(postcode.code)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-muted">
          No postcodes yet. Add the postcodes you serve so customers there can find you.
        </p>
      )}
      <form className="pc-form" noValidate onSubmit={submit}>
        <div className="field">
          <label htmlFor="pc-new">Add a postcode</label>
          <input
            className="input"
            id="pc-new"
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby="pc-new-msg"
          />
          <span className="field-error" id="pc-new-msg" role="alert">
            {error}
          </span>
        </div>
        <button className="btn btn-secondary pc-submit" type="submit">
          Add postcode
        </button>
      </form>
    </div>
  );
}

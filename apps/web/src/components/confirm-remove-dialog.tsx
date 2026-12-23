"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";

type Props = {
  title: string;
  body: string;
  confirmLabel: string;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmRemoveDialog({ title, body, confirmLabel, error, onConfirm, onClose }: Props) {
  const keep = useRef<HTMLButtonElement>(null);

  useEffect(() => keep.current?.focus(), []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") onClose();
  }

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="rm-title"
        aria-describedby="rm-body"
        onKeyDown={onKeyDown}
      >
        <h2 id="rm-title" className="text-xl">
          {title}
        </h2>
        <p id="rm-body" className="text-muted">
          {body}
        </p>
        {error && (
          <span className="field-error" role="alert">
            {error}
          </span>
        )}
        <div className="modal-actions">
          <button className="btn btn-ghost" type="button" ref={keep} onClick={onClose}>
            Keep it
          </button>
          <button className="btn btn-danger" type="button" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}

"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { RECEIPT_TYPES, formatSize, validateReceipt } from "@/lib/expenses";

export type CurrentReceipt = { name: string; size: number; type: string; previewUrl: string | null };

type Props = {
  current: CurrentReceipt | null;
  onAttach: (file: File) => void;
  onRemove: () => void;
  locked?: boolean;
  error?: string | null;
};

export function ReceiptDrop({ current, onAttach, onRemove, locked = false, error = null }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const message = localError ?? error;

  function choose(files: FileList | File[] | null | undefined) {
    const file = files?.[0];
    if (!file) return;
    if (files.length > 1) {
      setLocalError("Attach one receipt at a time.");
      return;
    }
    if (current) {
      setLocalError(
        `Only one receipt can be attached to an expense. ${current.name} is still attached. Remove it first to use ${file.name}.`,
      );
      return;
    }
    const problem = validateReceipt(file);
    setLocalError(problem);
    if (!problem) onAttach(file);
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    if (!locked) choose(event.dataTransfer.files);
  }

  function openPicker() {
    input.current?.click();
  }

  const isImage = current?.type.startsWith("image/");

  return (
    <div className="field">
      <span className="field-label" id={`${id}-label`}>
        Receipt (one image or PDF, up to 10 MB)
      </span>
      {!locked && (
        <input
          ref={input}
          type="file"
          hidden
          tabIndex={-1}
          accept={RECEIPT_TYPES.join(",")}
          onChange={(event) => {
            choose(event.target.files);
            event.target.value = "";
          }}
        />
      )}
      {current ? (
        <div className="receipt-tile">
          <div className="receipt-thumb">
            {isImage && current.previewUrl ? (
              <img src={current.previewUrl} alt={`Preview of ${current.name}`} />
            ) : (
              <span>{isImage ? "Image" : "PDF"}</span>
            )}
          </div>
          <div className="receipt-meta">
            <strong>{current.name}</strong>
            <div className="text-muted text-sm">
              <span className="badge badge-primary">{isImage ? "Image" : "PDF"}</span>{" "}
              {formatSize(current.size)}. Attached to this expense.
            </div>
            <div className="actions">
              {!isImage && current.previewUrl && (
                <a
                  className="btn btn-ghost btn-sm"
                  href={current.previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open receipt
                </a>
              )}
              {!locked && (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setLocalError(null);
                      onRemove();
                    }}
                  >
                    Remove receipt
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={openPicker}>
                    Attach another file
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`drop${message ? " is-invalid" : ""}`}
          role="group"
          aria-labelledby={`${id}-label`}
          aria-describedby={message ? `${id}-error` : undefined}
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
        >
          <span className="text-muted">
            {locked ? "No receipt is attached." : "Drop a file here or choose one."}
          </span>
          {!locked && (
            <button type="button" className="btn btn-secondary" onClick={openPicker}>
              Choose file
            </button>
          )}
        </div>
      )}
      {message && (
        <p className="field-error" id={`${id}-error`} role="alert">
          {message}
        </p>
      )}
    </div>
  );
}

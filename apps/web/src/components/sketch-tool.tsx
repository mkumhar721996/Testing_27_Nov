"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

const MESSAGES: Record<string, string> = {
  too_large: "This file is too large. Choose an image up to 10 MB.",
  unsupported_type: "This file type is not supported. Choose a PNG, JPEG or WebP image.",
  unreadable: "This file could not be read as an image. Choose a different file.",
};
const GENERIC = "The sketch could not be created. Try again.";

type Sketch = { url: string; name: string };

async function errorMessage(res: Response) {
  try {
    const body = (await res.json()) as { code?: string };
    return (body.code && MESSAGES[body.code]) || GENERIC;
  } catch {
    return GENERIC;
  }
}

export function SketchTool() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sketch, setSketch] = useState<Sketch | null>(null);
  const urlRef = useRef<string | null>(null);

  const clearSketch = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setSketch(null);
  };
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    clearSketch();
    setError(null);
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/sketch", { method: "POST", body });
      if (res.ok) {
        const url = URL.createObjectURL(await res.blob());
        urlRef.current = url;
        setSketch({ url, name: file.name });
      } else {
        setError(await errorMessage(res));
      }
    } catch {
      setError(GENERIC);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="sketch-file">Image file</label>
        <input
          id="sketch-file"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "sketch-error" : undefined}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setError(null);
          }}
        />
        {error && (
          <div id="sketch-error" className="alert alert-danger field-error" role="alert">
            {error}
          </div>
        )}
      </div>
      <div className="cluster">
        <button type="submit" className="btn btn-primary" disabled={!file || busy}>
          {busy ? "Creating sketch" : "Create sketch"}
        </button>
        {sketch && (
          <a className="btn btn-secondary" href={sketch.url} download="sketch.png">
            Download PNG
          </a>
        )}
      </div>
      {busy && (
        <div aria-busy="true">
          <span className="skeleton" style={{ aspectRatio: "16 / 9" }} />
        </div>
      )}
      {sketch && (
        // eslint-disable-next-line @next/next/no-img-element -- a blob URL cannot use next/image
        <img
          src={sketch.url}
          alt={`Line drawing of ${sketch.name}`}
          style={{
            aspectRatio: "16 / 9",
            width: "100%",
            objectFit: "contain",
            borderRadius: "var(--radius-card)",
            background: "var(--color-surface-subtle)",
          }}
        />
      )}
      {!sketch && !busy && !error && <div className="empty-state">
        <p>Choose a PNG, JPEG or WebP image up to 10 MB to see it as a line drawing.</p>
      </div>}
    </form>
  );
}

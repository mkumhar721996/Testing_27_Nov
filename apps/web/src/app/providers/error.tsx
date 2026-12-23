"use client";

export default function ProvidersError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="wrap stack">
      <div className="alert alert-danger" role="alert">
        <strong>Results didn&apos;t load.</strong> Check your connection and try again. Your search is kept.
        <div style={{ marginTop: "var(--space-1)" }}>
          <button className="btn btn-secondary" type="button" onClick={reset}>
            Try again
          </button>
        </div>
      </div>
    </main>
  );
}

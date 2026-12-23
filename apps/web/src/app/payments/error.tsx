"use client";

export default function PaymentsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="container page">
      <div className="alert alert-danger" role="alert">
        <p>Payments could not be loaded.</p>
        <button type="button" className="btn btn-secondary" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}

"use client";

export default function OrganizationsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="container page">
      <div className="page-header">
        <h1 className="page-title">Organizations</h1>
      </div>
      <div className="page-body">
        <div className="alert alert-danger" role="alert">
          <strong>We could not load your organizations.</strong> Check your connection and try
          again.
          <div className="org-actions" style={{ marginTop: "var(--space-1)" }}>
            <button className="btn btn-primary btn-sm" type="button" onClick={reset}>
              Try again
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

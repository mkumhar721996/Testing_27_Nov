"use client";

import { PublicTopBar } from "@/components/public-top-bar";

export default function ProviderError({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <PublicTopBar />
      <main className="container page">
        <div className="alert alert-danger" role="alert">
          <strong>This profile didn&apos;t load.</strong> Check your connection and try again.
          <div style={{ marginTop: "var(--space-1)" }}>
            <button className="btn btn-secondary" type="button" onClick={reset}>
              Try again
            </button>
          </div>
        </div>
      </main>
    </>
  );
}

import { PublicTopBar } from "@/components/public-top-bar";

export default function ProviderLoading() {
  return (
    <>
      <PublicTopBar />
      <main className="container page">
        <section aria-busy="true" aria-label="Loading provider profile">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className="skeleton"
              style={{ height: "var(--space-6)", marginBottom: "var(--space-1)" }}
            />
          ))}
        </section>
      </main>
    </>
  );
}

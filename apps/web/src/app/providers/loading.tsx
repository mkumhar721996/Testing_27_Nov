import { PublicTopBar } from "@/components/catalog/public-top-bar";

export default function Loading() {
  return (
    <>
      <PublicTopBar />
      <main className="wrap stack">
        <section aria-busy="true" aria-label="Loading results">
          <div className="skeleton sk" />
          <div className="skeleton sk" />
          <div className="skeleton sk" />
          <div className="skeleton sk" />
        </section>
      </main>
    </>
  );
}

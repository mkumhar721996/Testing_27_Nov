import { TopBar } from "@/components/top-bar";

export default function Loading() {
  return (
    <>
      <TopBar />
      <main className="container page" aria-busy="true">
        <div className="page-header">
          <h1 className="page-title">Payments</h1>
        </div>
        <div className="page-body">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton" style={{ height: "var(--density-row-height)", marginBottom: "var(--space-2)" }} />
          ))}
        </div>
      </main>
    </>
  );
}

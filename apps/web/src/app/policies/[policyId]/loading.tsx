export default function Loading() {
  return (
    <main className="container page" aria-busy="true">
      <div className="page-header">
        <h1 className="page-title">Policy details</h1>
      </div>
      <div className="page-body stack">
        <div className="skeleton" style={{ height: "var(--control-height-lg)" }} />
        <div className="skeleton" style={{ height: "var(--control-height-lg)" }} />
      </div>
    </main>
  );
}

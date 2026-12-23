export default function Loading() {
  return (
    <main className="container page" aria-busy="true">
      <div className="page-header">
        <h1 className="page-title">Organizations</h1>
      </div>
      <div className="page-body stack">
        {[40, 35].map((width) => (
          <div className="skel-row" key={width}>
            <div className="stack-sm" style={{ flex: 1 }}>
              <div className="skeleton" style={{ height: "var(--space-3)", width: `${width}%` }} />
              <div className="skeleton" style={{ height: "var(--space-2)", width: "60%" }} />
            </div>
            <div
              className="skeleton"
              style={{ height: "var(--control-height-md)", width: "var(--space-8)" }}
            />
          </div>
        ))}
      </div>
    </main>
  );
}

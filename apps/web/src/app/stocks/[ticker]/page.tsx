import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { apiGet } from "@/lib/api";
import { SECURITY_TYPE_LABEL, toSecurity, type RawSecurity } from "@/lib/securities";

type Loaded = { kind: "found"; raw: RawSecurity } | { kind: "missing" } | { kind: "error" };

async function load(ticker: string): Promise<Loaded> {
  let res: Response;
  try {
    res = await apiGet(`/securities/${encodeURIComponent(ticker)}`);
  } catch (error) {
    // No token means the session is gone; a failed fetch means the API is unreachable.
    if (error instanceof TypeError) return { kind: "error" };
    redirect("/signin");
  }
  if (res.status === 401) redirect("/signin");
  if (res.status === 404) return { kind: "missing" };
  if (!res.ok) return { kind: "error" };
  return { kind: "found", raw: (await res.json()) as RawSecurity };
}

function BackLink() {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <Link className="btn btn-ghost btn-sm" href="/stocks">
        <Icon name="search" />
        <span>Back to search</span>
      </Link>
    </nav>
  );
}

export default async function StockPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  const loaded = await load(ticker);

  return (
    <>
      <TopBar />
      <main className="container page">
        <BackLink />
        {loaded.kind === "found" && <Detail raw={loaded.raw} />}
        {loaded.kind === "missing" && (
          <div className="page-body">
            <div className="empty-state">
              <h1>We could not find that stock</h1>
              <p className="text-muted">
                It may not be a common stock or ETF on NYSE or Nasdaq. Try another search.
              </p>
              <Link className="btn btn-secondary" href="/stocks">
                Back to search
              </Link>
            </div>
          </div>
        )}
        {loaded.kind === "error" && (
          <div className="page-body">
            <div className="alert alert-danger" role="alert">
              <strong>This stock is unavailable right now.</strong> We could not load it. Try again
              in a moment.
            </div>
          </div>
        )}
      </main>
    </>
  );
}

function Detail({ raw }: { raw: RawSecurity }) {
  const security = toSecurity(raw);
  return (
    <>
      <div className="page-header">
        <div className="detail-head">
          <h1 className="page-title">{security.name}</h1>
          <span className="ticker text-lg">{security.ticker}</span>
        </div>
        <div className="cluster">
          <span className="badge badge-primary">{security.exchange}</span>
          <span className="badge">{SECURITY_TYPE_LABEL[security.securityType]}</span>
        </div>
      </div>
      <div className="page-body stack">
        <div className="card stack">
          <p className="text-muted">Delayed price and price chart load here.</p>
          <div className="skeleton skel-row" />
          <div className="skeleton skel-row" />
        </div>
      </div>
    </>
  );
}

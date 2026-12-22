import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { apiGet } from "@/lib/api";
import { SECURITY_TYPE_LABELS, toSecurity } from "@/lib/securities";

type Props = { params: Promise<{ ticker: string }> };

export default async function StockPage({ params }: Props) {
  const { ticker } = await params;

  let res: Response | null = null;
  try {
    res = await apiGet(`/securities/${encodeURIComponent(ticker)}`);
  } catch (error) {
    // No access token can be obtained: the session is gone.
    if (!(error instanceof TypeError)) redirect("/signin");
  }
  if (res?.status === 401) redirect("/signin");

  let body: ReactNode;
  if (res?.status === 404) {
    body = (
      <div className="empty-state">
        <h2>We could not find that stock</h2>
        <p className="text-muted">
          It may be misspelled, or it is not a common stock or ETF on NYSE or Nasdaq.
        </p>
        <Link className="btn btn-secondary" href="/stocks">
          Back to search
        </Link>
      </div>
    );
  } else if (!res?.ok) {
    body = (
      <div className="alert alert-danger" role="alert">
        <strong>This stock is unavailable right now.</strong> Go back to search and try again.
      </div>
    );
  } else {
    const security = toSecurity(await res.json());
    body = (
      <>
        <div className="page-header">
          <div className="detail-head">
            <h1 className="page-title">{security.name}</h1>
            <span className="ticker text-lg">{security.ticker}</span>
          </div>
          <div className="cluster">
            <span className="badge badge-primary">{security.exchange}</span>
            <span className="badge">{SECURITY_TYPE_LABELS[security.securityType]}</span>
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

  return (
    <>
      <TopBar />
      <main className="container page">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link className="btn btn-ghost btn-sm touch-target" href="/stocks">
            <Icon name="search" />
            <span>Back to search</span>
          </Link>
        </nav>
        {body}
      </main>
    </>
  );
}

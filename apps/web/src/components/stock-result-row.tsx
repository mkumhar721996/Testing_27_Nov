"use client";

import { useRouter } from "next/navigation";
import { SECURITY_TYPE_LABELS, type Security } from "@/lib/securities";

export function StockResultRow({ security }: { security: Security }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="result-row"
      onClick={() => router.push(`/stocks/${encodeURIComponent(security.ticker)}`)}
    >
      <span className="ticker">{security.ticker}</span>
      <span className="result-name">{security.name}</span>
      <span className="cluster">
        <span className="badge badge-primary">{security.exchange}</span>
        <span className="badge">{SECURITY_TYPE_LABELS[security.securityType]}</span>
      </span>
    </button>
  );
}

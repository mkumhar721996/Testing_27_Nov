import Link from "next/link";
import { ConfirmationSheet } from "@/components/confirmation-sheet";
import { PrintButton } from "@/components/print-button";
import { TopBar } from "@/components/top-bar";
import { fetchConfirmation } from "@/lib/payments-api";

export default async function ConfirmationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const confirmation = await fetchConfirmation(id);
  return (
    <>
      <div className="no-print">
        <TopBar />
      </div>
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">Payment confirmation</h1>
        </div>
        <div className="page-body">
          <ConfirmationSheet confirmation={confirmation} />
          <div className="no-print" style={{ display: "flex", gap: "var(--space-3)", marginTop: "var(--space-4)" }}>
            <a className="btn btn-secondary" href={`/api/payments/${encodeURIComponent(id)}/confirmation/pdf`} download>
              Download PDF
            </a>
            <PrintButton />
            <Link href="/payments">Back to payments</Link>
          </div>
        </div>
      </main>
    </>
  );
}

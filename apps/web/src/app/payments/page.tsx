import { PaymentsList } from "@/components/payments-list";
import { TopBar } from "@/components/top-bar";
import { fetchPayments } from "@/lib/payments-api";

export default async function PaymentsPage() {
  const payments = await fetchPayments();
  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">Payments</h1>
        </div>
        <div className="page-body">
          <PaymentsList payments={payments} />
        </div>
      </main>
    </>
  );
}

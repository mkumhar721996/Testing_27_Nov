import { MarketOverview } from "@/components/market-overview";
import { TopBar } from "@/components/top-bar";

export default function MarketPage() {
  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">Market overview</h1>
          <p className="text-muted">
            How the main US indices are doing, and which NYSE and Nasdaq stocks and ETFs moved the
            most today.
          </p>
        </div>
        <div className="page-body stack">
          <MarketOverview />
        </div>
      </main>
    </>
  );
}

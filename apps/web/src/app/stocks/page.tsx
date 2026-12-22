import { StockSearch } from "@/components/stock-search";
import { TopBar } from "@/components/top-bar";

export default function StocksPage() {
  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">Search stocks</h1>
          <p className="text-muted">
            Find a US common stock or ETF on NYSE or Nasdaq by ticker symbol or company name.
          </p>
        </div>
        <div className="page-body stack">
          <StockSearch />
        </div>
      </main>
    </>
  );
}

import { notFound, redirect } from "next/navigation";
import { MarketAlert } from "@/components/market-alert";
import { PriceChart } from "@/components/price-chart";
import { PriceFigure, StockTitle } from "@/components/price-header";
import { TopBar } from "@/components/top-bar";
import { TradingStats } from "@/components/trading-stats";
import { getHistory, getQuote } from "@/lib/stocks-server";

export const dynamic = "force-dynamic";

export default async function StockPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  const [quote, history] = await Promise.all([getQuote(symbol), getHistory(symbol, "1D")]);
  if (quote === "unauthorized") redirect("/signin");
  if (quote === "not_found") notFound();

  return (
    <>
      <TopBar />
      <main className="container page">
        <StockTitle quote={quote} />
        <div className="page-body stack">
          <MarketAlert quote={quote} />
          <PriceFigure quote={quote} />
          <div className="detail-grid">
            <PriceChart symbol={quote.symbol} initial={typeof history === "string" ? null : history} />
            <TradingStats quote={quote} />
          </div>
          <p className="text-sm text-faint">
            Prices come from a delayed feed and may differ slightly from what the exchange shows
            live.
          </p>
        </div>
      </main>
    </>
  );
}

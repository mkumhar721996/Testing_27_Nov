import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MarketAlert } from "@/components/market-alert";
import { PriceChart } from "@/components/price-chart";
import { PriceHeader } from "@/components/price-header";
import { TopBar } from "@/components/top-bar";
import { TradingStats } from "@/components/trading-stats";
import { isValidSymbol, MARKET_OVERVIEW_HREF } from "@/lib/stocks";
import { getHistory, getQuote, UnauthorizedError } from "@/lib/stocks-server";

export const dynamic = "force-dynamic";

export default async function StockPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  if (!isValidSymbol(symbol)) notFound();
  let quote, history;
  try {
    [quote, history] = await Promise.all([getQuote(symbol), getHistory(symbol, "1D")]);
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect("/signin");
    throw error;
  }
  if (!quote || !history) notFound();

  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-header">
          <Link className="btn btn-ghost btn-sm back-link" href={MARKET_OVERVIEW_HREF}>
            Back to market overview
          </Link>
          <div className="title-row">
            <h1 className="page-title">{quote.name ?? quote.symbol}</h1>
            {quote.name && <span className="ticker">{quote.symbol}</span>}
            {quote.exchange && <span className="badge badge-primary">{quote.exchange}</span>}
            {quote.security_type && <span className="badge">{quote.security_type}</span>}
          </div>
        </div>
        <div className="page-body stack">
          <MarketAlert quote={quote} />
          <PriceHeader quote={quote} />
          <div className="detail-grid">
            <PriceChart symbol={quote.symbol} initial={history} marketClosed={quote.market_state === "closed"} />
            <TradingStats quote={quote} />
          </div>
          <p className="text-sm text-faint">
            Prices come from a delayed feed and may differ slightly from what the exchange shows live.
          </p>
        </div>
      </main>
    </>
  );
}

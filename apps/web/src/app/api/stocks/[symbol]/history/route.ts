import { NextResponse } from "next/server";
import { isValidSymbol, STOCK_RANGES, type StockRange } from "@/lib/stocks";
import { getHistory, UnauthorizedError } from "@/lib/stocks-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const range = new URL(request.url).searchParams.get("range");
  if (!STOCK_RANGES.some((r) => r.id === range)) return new NextResponse(null, { status: 400 });
  const { symbol } = await params;
  if (!isValidSymbol(symbol)) return new NextResponse(null, { status: 404 });
  try {
    const history = await getHistory(symbol, range as StockRange);
    if (!history) return new NextResponse(null, { status: 404 });
    return NextResponse.json(history);
  } catch (error) {
    if (error instanceof UnauthorizedError) return new NextResponse(null, { status: 401 });
    return new NextResponse(null, { status: 502 });
  }
}

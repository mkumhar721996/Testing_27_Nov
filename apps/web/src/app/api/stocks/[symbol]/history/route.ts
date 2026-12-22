import { NextResponse } from "next/server";
import { isHistoryRange } from "@/lib/stocks";
import { getHistory } from "@/lib/stocks-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const range = new URL(request.url).searchParams.get("range");
  if (!isHistoryRange(range)) return new NextResponse(null, { status: 400 });

  const { symbol } = await params;
  const result = await getHistory(symbol, range);
  if (result === "unauthorized") return new NextResponse(null, { status: 401 });
  if (result === "not_found") return new NextResponse(null, { status: 404 });
  if (result === "unavailable") return new NextResponse(null, { status: 502 });
  return NextResponse.json(result);
}

import { proxyGet } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  return proxyGet(`/securities/${encodeURIComponent(ticker)}`);
}

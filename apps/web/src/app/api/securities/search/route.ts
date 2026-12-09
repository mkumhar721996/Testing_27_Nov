import { proxyGet } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return proxyGet(`/securities/search?q=${encodeURIComponent(q)}`);
}

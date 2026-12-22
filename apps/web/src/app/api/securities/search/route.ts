import { forward } from "../proxy";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return forward(`/securities/search?q=${encodeURIComponent(q)}`);
}

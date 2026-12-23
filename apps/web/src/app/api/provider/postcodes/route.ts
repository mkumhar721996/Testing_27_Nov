import { proxyToApi } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return proxyToApi("/provider/postcodes", { method: "POST", body: await request.text() });
}

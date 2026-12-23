import { proxyToApi } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

export async function GET() {
  return proxyToApi("/provider/profile");
}

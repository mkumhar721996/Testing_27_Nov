import { proxyToApi } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

export async function DELETE(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return proxyToApi(`/provider/postcodes/${encodeURIComponent(code)}`, { method: "DELETE" });
}

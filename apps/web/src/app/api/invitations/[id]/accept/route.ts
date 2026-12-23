import { proxyToApi } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyToApi(`/invitations/${encodeURIComponent(id)}/accept`, { method: "POST" });
}

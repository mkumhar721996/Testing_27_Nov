import { proxyToApi } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  const { id } = await params;
  return proxyToApi(`/provider/services/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: await request.text(),
  });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  return proxyToApi(`/provider/services/${encodeURIComponent(id)}`, { method: "DELETE" });
}

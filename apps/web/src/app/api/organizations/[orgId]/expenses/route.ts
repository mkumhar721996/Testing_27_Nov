import { proxyToApi } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ orgId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { orgId } = await params;
  return proxyToApi(`/organizations/${encodeURIComponent(orgId)}/expenses`);
}

export async function POST(request: Request, { params }: Context) {
  const { orgId } = await params;
  return proxyToApi(`/organizations/${encodeURIComponent(orgId)}/expenses`, {
    method: "POST",
    body: await request.text(),
    contentType: "application/json",
  });
}

import { proxyToApi } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ orgId: string; expenseId: string }> };

async function receiptPath({ params }: Context) {
  const { orgId, expenseId } = await params;
  return `/organizations/${encodeURIComponent(orgId)}/expenses/${encodeURIComponent(expenseId)}/receipt`;
}

export async function GET(_request: Request, context: Context) {
  return proxyToApi(await receiptPath(context));
}

// The file travels as the raw body (no multipart), so the API can count bytes against the 10 MB limit.
export async function POST(request: Request, context: Context) {
  const filename = new URL(request.url).searchParams.get("filename") ?? "receipt";
  return proxyToApi(`${await receiptPath(context)}?filename=${encodeURIComponent(filename)}`, {
    method: "POST",
    body: await request.arrayBuffer(),
    contentType: request.headers.get("content-type"),
  });
}

export async function DELETE(_request: Request, context: Context) {
  return proxyToApi(await receiptPath(context), { method: "DELETE" });
}

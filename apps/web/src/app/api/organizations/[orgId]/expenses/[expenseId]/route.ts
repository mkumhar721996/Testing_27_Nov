import { proxyToApi } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ orgId: string; expenseId: string }> };

async function expensePath({ params }: Context) {
  const { orgId, expenseId } = await params;
  return `/organizations/${encodeURIComponent(orgId)}/expenses/${encodeURIComponent(expenseId)}`;
}

export async function GET(_request: Request, context: Context) {
  return proxyToApi(await expensePath(context));
}

export async function PATCH(request: Request, context: Context) {
  return proxyToApi(await expensePath(context), {
    method: "PATCH",
    body: await request.text(),
    contentType: "application/json",
  });
}

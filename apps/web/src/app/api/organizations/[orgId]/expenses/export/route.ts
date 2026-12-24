import { type OrgContext, proxyExpenses } from "@/lib/expenses-proxy";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: OrgContext) {
  return proxyExpenses(request, context, "/export");
}

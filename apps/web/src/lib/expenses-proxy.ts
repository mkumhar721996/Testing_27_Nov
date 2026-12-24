import { NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";

export type OrgContext = { params: Promise<{ orgId: string }> };

/** Forwards a GET with the caller's access token and the same query string to the API. */
export async function proxyExpenses(request: Request, { params }: OrgContext, suffix = "") {
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    return new NextResponse(null, { status: 401 });
  }

  const { orgId } = await params;
  const { search } = new URL(request.url);
  let upstream: Response;
  try {
    upstream = await fetch(
      `${process.env.API_BASE_URL}/organizations/${encodeURIComponent(orgId)}/expenses${suffix}${search}`,
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
    );
  } catch {
    return new NextResponse(null, { status: 502 });
  }
  if (upstream.status === 401) return new NextResponse(null, { status: 401 });

  const headers = new Headers();
  for (const name of ["Content-Type", "Content-Disposition"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers });
}

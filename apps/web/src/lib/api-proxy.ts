import { NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";

type ProxyInit = { method?: string; body?: string };

/** Forwards a request to the Application API with the caller's Auth0 access token. */
export async function proxyToApi(path: string, init: ProxyInit = {}): Promise<NextResponse> {
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    return new NextResponse(null, { status: 401 });
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";

  let upstream: Response;
  try {
    upstream = await fetch(`${process.env.API_BASE_URL}${path}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body,
      cache: "no-store",
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }

  const text = await upstream.text();
  return new NextResponse(text || null, {
    status: upstream.status,
    headers: text ? { "Content-Type": "application/json" } : undefined,
  });
}

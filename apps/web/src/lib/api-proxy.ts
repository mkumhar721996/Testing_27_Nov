import { NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";

// Response headers the browser needs to show a receipt safely.
const PASS_THROUGH = ["content-type", "content-disposition", "x-content-type-options", "content-security-policy"];

type ProxyInit = { method?: string; body?: BodyInit | null; contentType?: string | null };

/** Calls the Application API as the signed-in user and returns its answer unchanged (binary safe). */
export async function proxyToApi(path: string, init: ProxyInit = {}): Promise<NextResponse> {
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    return new NextResponse(null, { status: 401 });
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (init.contentType) headers["Content-Type"] = init.contentType;

  let upstream: Response;
  try {
    upstream = await fetch(`${process.env.API_BASE_URL}${path}`, {
      method: init.method,
      headers,
      body: init.body,
      cache: "no-store",
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
  if (upstream.status === 401) return new NextResponse(null, { status: 401 });

  const body = await upstream.arrayBuffer();
  const responseHeaders = new Headers();
  for (const name of PASS_THROUGH) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  return new NextResponse(body.byteLength ? body : null, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

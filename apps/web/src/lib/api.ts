import { NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";

export class NoAccessToken extends Error {}

/** Calls the api with the signed-in person's access token; the browser never holds it. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    throw new NoAccessToken();
  }
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${process.env.API_BASE_URL}${path}`, { ...init, headers, cache: "no-store" });
}

/** Forwards a request to the api: 401 stays 401, a failed fetch is 502, other answers pass through. */
export async function proxyToApi(path: string, init: RequestInit = {}): Promise<NextResponse> {
  let upstream: Response;
  try {
    upstream = await apiFetch(path, init);
  } catch (error) {
    if (error instanceof NoAccessToken) return new NextResponse(null, { status: 401 });
    return new NextResponse(null, { status: 502 });
  }
  if (upstream.status === 401) return new NextResponse(null, { status: 401 });
  const body = await upstream.json().catch(() => null);
  return body === null
    ? new NextResponse(null, { status: upstream.status })
    : NextResponse.json(body, { status: upstream.status });
}

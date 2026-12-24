import { NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";

export const dynamic = "force-dynamic";

const unauthorized = () => new NextResponse(null, { status: 401 });

async function callApi(init: RequestInit & { headers?: Record<string, string> }) {
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    return unauthorized();
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${process.env.API_BASE_URL}/organizations`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
  if (upstream.status === 401) return unauthorized();
  const body = await upstream.text();
  return new NextResponse(body || null, {
    status: upstream.status,
    headers: body ? { "Content-Type": "application/json" } : undefined,
  });
}

export async function GET() {
  return callApi({});
}

export async function POST(request: Request) {
  return callApi({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: await request.text(),
  });
}

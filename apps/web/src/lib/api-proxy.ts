import { NextResponse } from "next/server";
import { apiGet } from "@/lib/api";

/** Forward a GET to the Application API; the access token never leaves the server. */
export async function proxyGet(path: string): Promise<NextResponse> {
  let upstream: Response;
  try {
    upstream = await apiGet(path);
  } catch (error) {
    // A failed fetch means the API is unreachable; anything else means no token, so no session.
    return new NextResponse(null, { status: error instanceof TypeError ? 502 : 401 });
  }
  if (!upstream.ok) return new NextResponse(null, { status: upstream.status });
  return NextResponse.json(await upstream.json());
}

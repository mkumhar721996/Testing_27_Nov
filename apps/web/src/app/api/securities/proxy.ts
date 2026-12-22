import { NextResponse } from "next/server";
import { apiGet } from "@/lib/api";

/** Forward a GET to the Application API: 401 without a token, 502 when it is unreachable. */
export async function forward(path: string): Promise<NextResponse> {
  let upstream: Response;
  try {
    upstream = await apiGet(path);
  } catch (error) {
    // apiGet throws when no access token can be obtained; a failed fetch is a TypeError.
    if (error instanceof TypeError) return new NextResponse(null, { status: 502 });
    return new NextResponse(null, { status: 401 });
  }
  if (!upstream.ok) return new NextResponse(null, { status: upstream.status });
  return NextResponse.json(await upstream.json());
}

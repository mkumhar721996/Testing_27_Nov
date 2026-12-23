import { NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    return new NextResponse(null, { status: 401 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(
      `${process.env.API_BASE_URL}/payments/${encodeURIComponent(id)}/confirmation.pdf`,
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
    );
  } catch {
    return new NextResponse(null, { status: 502 });
  }
  if (!upstream.ok) return new NextResponse(null, { status: upstream.status });
  return new NextResponse(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/pdf",
      "Content-Disposition": upstream.headers.get("content-disposition") ?? "attachment",
    },
  });
}

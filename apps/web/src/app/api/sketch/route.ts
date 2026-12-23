import { NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let token: string;
  try {
    token = (await auth0.getAccessToken()).token;
  } catch {
    return new NextResponse(null, { status: 401 });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    file = null;
  }
  if (!(file instanceof Blob)) return new NextResponse(null, { status: 400 });

  let upstream: Response;
  try {
    upstream = await fetch(`${process.env.API_BASE_URL}/sketch`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/octet-stream" },
      body: await file.arrayBuffer(),
      cache: "no-store",
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream" },
  });
}

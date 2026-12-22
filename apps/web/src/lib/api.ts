import { auth0 } from "@/lib/auth0";

export type ApiResult<T> = { status: number; body: T | null; detail?: string };

// Server-side only: the browser never holds the API token. Never throws; a network
// failure or a missing session comes back as status 502.
export async function fetchApi<T>(path: string): Promise<ApiResult<T>> {
  try {
    const { token } = await auth0.getAccessToken();
    const res = await fetch(`${process.env.API_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (res.ok) return { status: res.status, body: json as T };
    return { status: res.status, body: null, detail: json?.detail };
  } catch {
    return { status: 502, body: null };
  }
}

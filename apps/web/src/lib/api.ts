import { auth0 } from "@/lib/auth0";

/** Server-side GET to the Application API with the signed-in user's access token. */
export async function apiGet(path: string): Promise<Response> {
  const { token } = await auth0.getAccessToken();
  return fetch(`${process.env.API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

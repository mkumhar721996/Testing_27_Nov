import { auth0 } from "@/lib/auth0";

export type OrganizationItem = {
  id: string;
  name: string;
  role: "admin" | "member";
  member_count: number;
  active: boolean;
};

export type ActiveOrganization = { id: string; name: string };

async function getJson<T>(path: string): Promise<T> {
  const { token } = await auth0.getAccessToken();
  const response = await fetch(`${process.env.API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GET ${path} failed with ${response.status}`);
  return response.json() as Promise<T>;
}

export function getOrganizations(): Promise<OrganizationItem[]> {
  return getJson<OrganizationItem[]>("/organizations");
}

export async function getActiveOrganization(): Promise<ActiveOrganization | null> {
  const body = await getJson<{ organization: ActiveOrganization | null }>("/me/active-organization");
  return body.organization;
}

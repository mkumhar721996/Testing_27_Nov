import { OrganizationInvite } from "@/components/organization-invite";
import { TopBar } from "@/components/top-bar";
import { apiFetch } from "@/lib/api";

type Organization = { id: string; name: string; role: "admin" | "member" };

async function loadOrganizations(): Promise<Organization[]> {
  try {
    const res = await apiFetch("/organizations");
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

export default async function OrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<{ joined?: string }>;
}) {
  const [{ joined }, organizations] = await Promise.all([searchParams, loadOrganizations()]);
  const joinedOrg = organizations.find((org) => org.id === joined);

  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">Organizations</h1>
        </div>
        <div className="page-body">
          {joinedOrg && (
            <div className="alert alert-success" role="status">
              You accepted the invitation and are now a member of {joinedOrg.name}.
            </div>
          )}
          {organizations.length === 0 ? (
            <div className="empty-state">
              <p>Your organizations will appear here.</p>
            </div>
          ) : (
            <ul className="stack list-plain">
              {organizations.map((org) => (
                <li key={org.id} className="list-row org-row">
                  <div className="org-title">
                    <span className="org-name">{org.name}</span>
                    <span className="badge">{org.role === "admin" ? "Admin" : "Member"}</span>
                  </div>
                  {org.role === "admin" && <OrganizationInvite orgId={org.id} orgName={org.name} />}
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}

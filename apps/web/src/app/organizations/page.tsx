import { AppTopBar } from "@/components/app-top-bar";
import { OrganizationList } from "@/components/organization-list";
import { getOrganizations } from "@/lib/organizations-api";

export const dynamic = "force-dynamic";

export default async function OrganizationsPage() {
  const organizations = await getOrganizations();
  return (
    <>
      <AppTopBar />
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">Organizations</h1>
        </div>
        <div className="page-body">
          <OrganizationList organizations={organizations} />
        </div>
      </main>
    </>
  );
}

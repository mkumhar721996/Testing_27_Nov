import { notFound } from "next/navigation";
import { TopBar } from "@/components/top-bar";
import { auth0 } from "@/lib/auth0";
import { ExpensesView } from "./expenses-view";

export const dynamic = "force-dynamic";

type Organization = { currency: string; role: "admin" | "member" };

async function loadOrganization(orgId: string): Promise<Organization | null> {
  const { token } = await auth0.getAccessToken();
  const res = await fetch(`${process.env.API_BASE_URL}/organizations/${encodeURIComponent(orgId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return res.ok ? res.json() : null;
}

export default async function ExpensesPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const organization = await loadOrganization(orgId);
  if (!organization) notFound();
  return (
    <>
      <TopBar />
      <main className="container page">
        <ExpensesView
          orgId={orgId}
          currency={organization.currency}
          isAdmin={organization.role === "admin"}
        />
      </main>
    </>
  );
}

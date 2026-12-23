import { InvitationNotice, type InvitationView } from "@/components/invitation-notice";
import { TopBar } from "@/components/top-bar";
import { apiFetch } from "@/lib/api";

async function loadInvitation(id: string): Promise<InvitationView | null> {
  try {
    const res = await apiFetch(`/invitations/${encodeURIComponent(id)}`);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export default async function InvitationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const invitation = await loadInvitation(id);

  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">Invitation</h1>
        </div>
        <div className="page-body">
          <InvitationNotice invitation={invitation} />
        </div>
      </main>
    </>
  );
}

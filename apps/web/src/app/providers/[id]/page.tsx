import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { ProviderProfileView } from "@/components/provider-profile";
import { PublicTopBar } from "@/components/public-top-bar";
import { getProvider } from "@/lib/providers";

export const dynamic = "force-dynamic";

export default async function ProviderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProvider(id);
  if (!profile) notFound();
  return (
    <>
      <PublicTopBar />
      <main className="container page stack">
        <BackLink />
        <ProviderProfileView profile={profile} />
      </main>
    </>
  );
}

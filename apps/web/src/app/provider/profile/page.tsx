import { ProviderProfile } from "@/components/provider-profile";
import { TopBar } from "@/components/top-bar";

export default function ProviderProfilePage() {
  return (
    <>
      <TopBar />
      <main className="container page stack">
        <div className="page-header">
          <h1 className="page-title">My provider profile</h1>
          <p className="text-muted">
            Changes to services, prices and postcodes go live once operations staff approve them.
          </p>
        </div>
        <ProviderProfile />
      </main>
    </>
  );
}

import { TopBar } from "@/components/top-bar";
import { OrganizationsView } from "./organizations-view";

export default function OrganizationsPage() {
  return (
    <>
      <TopBar />
      <main className="container page">
        <OrganizationsView />
      </main>
    </>
  );
}

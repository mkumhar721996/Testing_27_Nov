import { type ActiveOrganization, getActiveOrganization } from "@/lib/organizations-api";
import { TopBar } from "./top-bar";

export async function AppTopBar() {
  // A failed lookup must not break the screen: the header falls back to the product name.
  let activeOrganization: ActiveOrganization | null = null;
  try {
    activeOrganization = await getActiveOrganization();
  } catch {
    activeOrganization = null;
  }
  return <TopBar activeOrganization={activeOrganization} />;
}

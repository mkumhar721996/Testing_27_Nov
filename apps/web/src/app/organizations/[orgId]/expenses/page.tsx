import { TopBar } from "@/components/top-bar";
import { ExpensesView } from "./expenses-view";

export default async function ExpensesPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return (
    <>
      <TopBar />
      <main className="container page">
        <ExpensesView orgId={orgId} />
      </main>
    </>
  );
}

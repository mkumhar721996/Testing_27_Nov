import { PolicyDetails } from "@/components/policy-details";
import { TopBar } from "@/components/top-bar";
import { fetchPolicy } from "@/lib/policies";

export const dynamic = "force-dynamic";

export default async function PolicyPage({ params }: { params: Promise<{ policyId: string }> }) {
  const { policyId } = await params;
  const result = await fetchPolicy(policyId);

  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">Policy details</h1>
        </div>
        <div className="page-body">
          {result.kind === "ok" && <PolicyDetails policy={result.policy} />}
          {result.kind === "not_found" && (
            <div className="empty-state">
              <p>Policy not found</p>
            </div>
          )}
          {result.kind === "error" && (
            <div className="alert alert-danger" role="alert">
              We could not load this policy. Try again later.
            </div>
          )}
        </div>
      </main>
    </>
  );
}

import { RecordPage } from "@/components/record-page";
import { fetchApi } from "@/lib/api";

type Policy = { id: string; customer_id: string; number: string; status: string };

export default async function PoliciesPage() {
  const result = await fetchApi<Policy[]>("/policies");
  return (
    <RecordPage
      title="Policies"
      emptyText="No policies to show."
      result={result}
      columns={[
        { id: "number", label: "Policy number", render: (p) => p.number },
        { id: "status", label: "Status", render: (p) => p.status },
      ]}
    />
  );
}

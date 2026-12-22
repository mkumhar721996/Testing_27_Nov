import { RecordPage } from "@/components/record-page";
import { fetchApi } from "@/lib/api";

type Customer = { id: string; name: string };

export default async function CustomersPage() {
  const result = await fetchApi<Customer[]>("/customers");
  return (
    <RecordPage
      title="Customers"
      emptyText="No customers to show."
      result={result}
      columns={[{ id: "name", label: "Name", render: (c) => c.name }]}
    />
  );
}

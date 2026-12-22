import { RecordTable, type Column } from "@/components/record-table";
import { TopBar } from "@/components/top-bar";
import type { ApiResult } from "@/lib/api";

export const NO_POLICY_MESSAGE = "No policy found for this account";

// One read-only list page: loading is each route's loading.tsx; this covers the rest.
export function RecordPage<T extends { id: string }>({
  title,
  emptyText,
  columns,
  result,
}: {
  title: string;
  emptyText: string;
  columns: Column<T>[];
  result: ApiResult<T[]>;
}) {
  let content;
  if (result.status === 403 && result.detail === NO_POLICY_MESSAGE) {
    content = (
      <div className="empty-state">
        <p>{NO_POLICY_MESSAGE}</p>
      </div>
    );
  } else if (result.body === null) {
    content = (
      <div className="alert alert-danger" role="alert">
        {title} could not be loaded.
      </div>
    );
  } else if (result.body.length === 0) {
    content = (
      <div className="empty-state">
        <p>{emptyText}</p>
      </div>
    );
  } else {
    content = <RecordTable columns={columns} rows={result.body} />;
  }

  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">{title}</h1>
        </div>
        <div className="page-body">{content}</div>
      </main>
    </>
  );
}

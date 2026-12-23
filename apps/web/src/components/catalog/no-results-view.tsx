import { providersHref } from "@/lib/catalog";

type Props = { categoryName: string; category?: string; postcode?: string };

export function NoResultsView({ categoryName, category, postcode }: Props) {
  return (
    <div className="empty-state" role="status">
      <h2 className="text-xl">No {categoryName} providers match this search</h2>
      <p className="text-muted">
        {postcode ? `Providers cover ${postcode}, but none` : "No providers"} offer this service. Clear the
        filters or try another category.
      </p>
      <div className="cluster">
        <a className="btn btn-primary" href="/providers">
          Clear filters
        </a>
        <a className="btn btn-secondary" href={providersHref({ category, postcode }, "#search")}>
          Change search
        </a>
      </div>
    </div>
  );
}

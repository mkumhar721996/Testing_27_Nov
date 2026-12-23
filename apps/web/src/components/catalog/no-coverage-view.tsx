import { providersHref } from "@/lib/catalog";

type Props = { category?: string; postcode: string };

export function NoCoverageView({ category, postcode }: Props) {
  return (
    <div className="empty-state" role="status">
      <h2 className="text-xl">No provider covers {postcode}</h2>
      <p className="text-muted">
        No provider covers this address. Check the postcode or pick a different address.
      </p>
      <div className="cluster">
        <a className="btn btn-primary" href={providersHref({ category, postcode }, "#search")}>
          Change search
        </a>
        <a className="btn btn-secondary" href="/providers">
          Clear filters
        </a>
      </div>
    </div>
  );
}

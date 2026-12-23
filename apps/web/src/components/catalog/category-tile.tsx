import Link from "next/link";
import { countLabel, providersHref, type Category } from "@/lib/catalog";

export function CategoryTile({ category, postcode }: { category: Category; postcode?: string }) {
  return (
    <Link className="cat" href={providersHref({ category: category.slug, postcode })}>
      <strong>{category.name}</strong>
      <span className="text-muted text-sm">{category.description}</span>
      <span className="badge" style={{ paddingBlock: "var(--space-1)" }}>
        {countLabel(category.provider_count, "provider")}
      </span>
    </Link>
  );
}

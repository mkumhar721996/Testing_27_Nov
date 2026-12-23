import { formatPrice, formatRating, type Provider } from "@/lib/catalog";

function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
}

export function ProviderRow({ provider }: { provider: Provider }) {
  const rating = formatRating(provider.rating);
  return (
    <div className="prov" data-testid="provider-row">
      <span className="avatar" aria-hidden="true">
        {initials(provider.name)}
      </span>
      <span className="stack-sm">
        <span className="font-semibold">{provider.name}</span>
        <span className="text-muted text-sm">serves {provider.postcodes.join(", ")}</span>
      </span>
      <span className="prov-meta stack-sm">
        <span>
          {rating ? (
            <>
              <span className="font-semibold">{rating}</span>{" "}
              <span className="text-muted text-sm">({provider.review_count} reviews)</span>
            </>
          ) : (
            <span className="badge">Not rated yet</span>
          )}
        </span>
        <span className="text-sm">{formatPrice(provider.price_cents, provider.unit)}</span>
      </span>
    </div>
  );
}

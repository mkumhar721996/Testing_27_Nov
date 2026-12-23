import { CategoryTile } from "@/components/catalog/category-tile";
import { NoCoverageView } from "@/components/catalog/no-coverage-view";
import { NoResultsView } from "@/components/catalog/no-results-view";
import { ProviderRow } from "@/components/catalog/provider-row";
import { PublicTopBar } from "@/components/catalog/public-top-bar";
import { SearchForm } from "@/components/catalog/search-form";
import { SortMenu } from "@/components/catalog/sort-menu";
import { countLabel, fetchCategories, fetchProviders, type SortKey } from "@/lib/catalog";

type SearchParams = { category?: string; postcode?: string; sort?: string };

export default async function ProvidersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const category = params.category || undefined;
  const postcode = params.postcode?.trim() || undefined;
  const sort: SortKey = params.sort === "price" ? "price" : "rating";
  const searched = Boolean(category || postcode);

  const categories = await fetchCategories();
  const result = searched ? await fetchProviders({ category, postcode, sort }) : null;
  const categoryName = categories.find((c) => c.slug === category)?.name ?? category ?? "";

  return (
    <>
      <PublicTopBar />
      <main className="wrap stack">
        <div className="page-header">
          <h1 className="page-title">Find a provider</h1>
          <p className="text-muted">Choose a service and enter your postcode. No account needed.</p>
        </div>
        <SearchForm categories={categories} category={category} postcode={postcode} />

        {result === null && (
          <section aria-labelledby="h-cats">
            <h2 id="h-cats" className="text-xl" style={{ margin: "var(--space-3) 0 var(--space-2)" }}>
              Service categories
            </h2>
            <div className="cats">
              {categories.map((c) => (
                <CategoryTile key={c.slug} category={c} postcode={postcode} />
              ))}
            </div>
          </section>
        )}

        {result?.outcome === "results" && (
          <section aria-labelledby="h-res">
            <div className="results-head">
              <div>
                <h2 id="h-res" className="text-xl">
                  {postcode ? `${categoryName || "Providers"} near ${postcode}` : categoryName || "All providers"}
                </h2>
                <p className="text-muted text-sm" role="status">
                  {countLabel(result.providers.length, "provider")}
                  {postcode ? ` cover ${postcode}` : ""}
                </p>
              </div>
              <div className="cluster">
                <a className="btn btn-ghost" href="/providers">
                  Clear filters
                </a>
                <SortMenu category={category} postcode={postcode} sort={sort} />
              </div>
            </div>
            <div className="provs">
              {result.providers.map((p) => (
                <ProviderRow key={p.id} provider={p} />
              ))}
            </div>
          </section>
        )}

        {result?.outcome === "no_results" && (
          <NoResultsView categoryName={categoryName} category={category} postcode={postcode} />
        )}
        {result?.outcome === "no_coverage" && postcode && (
          <NoCoverageView category={category} postcode={postcode} />
        )}
      </main>
    </>
  );
}

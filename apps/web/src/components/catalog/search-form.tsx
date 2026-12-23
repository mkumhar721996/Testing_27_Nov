import { Icon } from "@/components/icon";
import type { Category } from "@/lib/catalog";

type Props = { categories: Category[]; category?: string; postcode?: string };

export function SearchForm({ categories, category, postcode }: Props) {
  return (
    <form id="search" className="searchbar" method="get" action="/providers" aria-label="Search providers">
      <div className="field">
        <label htmlFor="f-cat">Service category</label>
        <select className="input" id="f-cat" name="category" defaultValue={category ?? ""}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="f-pc">Postcode</label>
        <input
          className="input"
          id="f-pc"
          name="postcode"
          inputMode="numeric"
          autoComplete="postal-code"
          defaultValue={postcode ?? ""}
        />
      </div>
      <button className="btn btn-primary" type="submit">
        <Icon name="search" />
        Search providers
      </button>
    </form>
  );
}

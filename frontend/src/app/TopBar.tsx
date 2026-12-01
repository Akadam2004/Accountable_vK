import { SiteSearch } from "../features/search/SiteSearch";

/** The bar across the top of the content area: the search at the left (spec 4.4, S1). */
export function TopBar() {
  return (
    <div className="top-bar" data-testid="top-bar">
      <SiteSearch />
    </div>
  );
}

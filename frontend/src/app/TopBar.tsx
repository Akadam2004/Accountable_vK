import { SiteSearch } from "../features/search/SiteSearch";
import { UserMenu } from "./UserMenu";

/** The bar across the top of the content area: the search at the left, and the user menu at
 * the right end (spec 4.4, S1, U9). */
export function TopBar() {
  return (
    <div className="top-bar" data-testid="top-bar">
      <SiteSearch />
      <UserMenu />
    </div>
  );
}

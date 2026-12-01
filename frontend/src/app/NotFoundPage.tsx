import { Link } from "react-router";
import { PageHeader } from "../ui/PageHeader";

/** The header row (spec 4.4) holds the way out, "Go to the dashboard", as its primary action. */
export function NotFoundPage() {
  return (
    <div className="not-found">
      <PageHeader title="Page not found">
        <Link to="/" className="btn btn--primary">
          Go to the dashboard
        </Link>
      </PageHeader>
      <p className="muted">There's nothing at this address.</p>
    </div>
  );
}

import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <div className="not-found">
      <h1>Page not found</h1>
      <p className="muted">There's nothing at this address.</p>
      <p>
        <Link to="/" className="link">
          Go to the dashboard
        </Link>
      </p>
    </div>
  );
}

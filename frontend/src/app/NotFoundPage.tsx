import { Link } from "react-router";
import { ModeToggle } from "../ui/ModeToggle";

export function NotFoundPage() {
  return (
    <div className="not-found">
      <header className="title-row">
        <h1>Page not found</h1>
        <ModeToggle />
      </header>
      <p className="muted">There's nothing at this address.</p>
      <p>
        <Link to="/" className="link">
          Go to the dashboard
        </Link>
      </p>
    </div>
  );
}

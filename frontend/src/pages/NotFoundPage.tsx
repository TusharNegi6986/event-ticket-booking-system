import { Link } from "react-router-dom";

import { EmptyState } from "../components/States";
import { pageContainer, primaryButton } from "../components/ui";

export default function NotFoundPage() {
  return (
    <div className={`${pageContainer} max-w-2xl`}>
      <EmptyState
        title="Page not found"
        description="The page you are looking for does not exist."
        action={
          <Link to="/events" className={primaryButton}>
            Browse events
          </Link>
        }
      />
    </div>
  );
}

import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { setPageMeta } from "@/lib/pageMeta";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    setPageMeta({
      title: "Page not found | Summit Trinity",
      description: "That page does not exist. Head home, or request a seat with Summit Trinity.",
      path: location.pathname,
    });
    // Kept out of console.error so a missing page never reads as an app failure.
    console.warn("404: no route for", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">That page does not exist</h1>
        <div className="flex flex-col items-center gap-3">
          <Link
            to="/apply/rookie"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 text-base font-bold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Request a seat
          </Link>
          <Link to="/recruiting" className="inline-flex min-h-11 items-center text-primary underline hover:text-primary/90">
            See the role
          </Link>
          <Link to="/" className="inline-flex min-h-11 items-center text-primary underline hover:text-primary/90">
            Return to Home
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;

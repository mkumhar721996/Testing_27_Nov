import Link from "next/link";
import { PublicTopBar } from "@/components/public-top-bar";

export default function ProviderNotFound() {
  return (
    <>
      <PublicTopBar />
      <main className="container page">
        <div className="empty-state">
          <p>This provider isn&apos;t available.</p>
          <Link className="btn btn-secondary" href="/">
            Back to results
          </Link>
        </div>
      </main>
    </>
  );
}

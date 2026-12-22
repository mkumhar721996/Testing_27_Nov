import { TopBar } from "@/components/top-bar";

export default function Loading() {
  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-body">
          <div className="skeleton" style={{ height: "var(--density-row-height)" }} />
        </div>
      </main>
    </>
  );
}

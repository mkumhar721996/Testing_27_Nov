import { TopBar } from "@/components/top-bar";

export default function Loading() {
  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-body stack" aria-busy="true">
          <p className="text-muted" role="status">
            Loading the price and chart…
          </p>
          <div className="skeleton skel-price" />
          <div className="detail-grid">
            <div className="skeleton skel-chart" />
            <div className="skeleton skel-stats" />
          </div>
        </div>
      </main>
    </>
  );
}

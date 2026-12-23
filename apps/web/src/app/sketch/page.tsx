import { SketchTool } from "@/components/sketch-tool";
import { TopBar } from "@/components/top-bar";

export default function SketchPage() {
  return (
    <>
      <TopBar />
      <main className="container page">
        <div className="page-header">
          <h1 className="page-title">Sketch</h1>
        </div>
        <div className="page-body">
          <SketchTool />
        </div>
      </main>
    </>
  );
}

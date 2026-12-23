"use client";

import { useRouter } from "next/navigation";

export function RefreshButton() {
  const router = useRouter();
  return (
    <button className="btn btn-secondary btn-sm" type="button" onClick={() => router.refresh()}>
      Check for a new price
    </button>
  );
}

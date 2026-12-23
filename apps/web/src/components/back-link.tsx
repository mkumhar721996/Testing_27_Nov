"use client";

import { useRouter } from "next/navigation";

export function BackLink() {
  const router = useRouter();
  return (
    <button className="btn btn-ghost back" type="button" onClick={() => router.back()}>
      Back to results
    </button>
  );
}

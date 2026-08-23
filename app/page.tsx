// NewsPulse: the live surface. Reads the same APIs and stored snapshots as the console.

import { Suspense } from "react";
import { Newsroom } from "@/components/site/newsroom";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-surface" />}>
      <Newsroom />
    </Suspense>
  );
}

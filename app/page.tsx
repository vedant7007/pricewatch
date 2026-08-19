// Dashboard route: renders the app shell and mounts the client dashboard.

import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";
import { Panel, PanelSkeleton } from "@/components/panel";
import { TopBar } from "@/components/top-bar";

function DashboardFallback() {
  return (
    <div className="mx-auto grid w-full max-w-[92rem] gap-5 px-4 pt-5 sm:px-6 lg:grid-cols-3">
      <Panel title="Collector health" eyebrow="Loading" className="lg:col-span-2">
        <PanelSkeleton lines={5} />
      </Panel>
      <Panel title="Changes" eyebrow="Loading">
        <PanelSkeleton lines={4} />
      </Panel>
      <Panel title="Price history" eyebrow="Loading" className="lg:col-span-3">
        <PanelSkeleton lines={6} />
      </Panel>
    </div>
  );
}

export default function Home() {
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main>
        {/* Suspense boundary is required because the dashboard reads the view from the URL. */}
        <Suspense fallback={<DashboardFallback />}>
          <Dashboard />
        </Suspense>
      </main>
    </div>
  );
}

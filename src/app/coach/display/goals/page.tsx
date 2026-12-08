import { Suspense } from "react";
import GoalDisplayClient from "./GoalDisplayClient";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 p-6 text-white">Loading…</div>}>
      <GoalDisplayClient />
    </Suspense>
  );
}

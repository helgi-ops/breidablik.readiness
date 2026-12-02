"use client";

export const dynamic = "force-dynamic";

import { useState } from "react";
import PostTrainingCard from "@/components/coach/PostTrainingCard";
import PagePurpose from "@/components/coach/PagePurpose";

export default function PostTrainingPage() {
  const [date, setDate] = useState<string>("");
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Post-Training Report</h1>
          <PagePurpose
            en="review how today's session compared to what was planned"
            is="fara yfir hvernig æfing dagsins var miðað við áætlun"
          />
          <p className="text-sm text-slate-500">
            Three questions after every session: did we do enough compared with what a match demands (Vector Pro
            teams), where did the load come from (each drill and each set), and did the session land where the plan
            asked? All read the captured session — at squad level and per player — so you can review on screen
            without downloading.
            Download this page as a PDF to send it; the dashboard&apos;s fuller report (GPS, RPE and IMA pages) is still
            under Export → Post-Training.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            title="Pick a day (empty = most recent session)"
            className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
          />
        </div>
      </div>
      <PostTrainingCard date={date || undefined} />
    </div>
  );
}

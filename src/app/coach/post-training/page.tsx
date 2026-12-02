"use client";

export const dynamic = "force-dynamic";

import { useState } from "react";
import PostTrainingCard from "@/components/coach/PostTrainingCard";

export default function PostTrainingPage() {
  const [date, setDate] = useState<string>("");
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <PostTrainingCard date={date || undefined} onDateChange={setDate} />
    </div>
  );
}

"use client";

export const dynamic = "force-dynamic";

/** Renamed route → the VALD Assessment page, /coach/force-plate?player=… (one page since 2026-12-06). */
import * as React from "react";
import { useRouter, useParams } from "next/navigation";

export default function RtpPlayerMoved() {
  const router = useRouter();
  const params = useParams();
  React.useEffect(() => {
    const id = Array.isArray(params?.playerId) ? params.playerId[0] : params?.playerId;
    router.replace(id ? `/coach/force-plate?player=${encodeURIComponent(id)}` : "/coach/force-plate");
  }, [router, params]);
  return null;
}

"use client";

export const dynamic = "force-dynamic";

/** Old per-player route → the single VALD Assessment page (/coach/force-plate?player=…), 2026-12-06. Keeps links working. */
import * as React from "react";
import { useRouter, useParams } from "next/navigation";

export default function ForcePlatePlayerMoved() {
  const router = useRouter();
  const params = useParams();
  React.useEffect(() => {
    const id = Array.isArray(params?.playerId) ? params.playerId[0] : params?.playerId;
    router.replace(id ? `/coach/force-plate?player=${encodeURIComponent(id)}` : "/coach/force-plate");
  }, [router, params]);
  return null;
}

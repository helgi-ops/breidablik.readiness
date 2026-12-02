"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { throttleAsync } from "@/lib/client/throttleAsync";

export function useUnreadCount(
  playerId: string | null,
  viewerRole: "player" | "coach",
  refreshKey?: string | number | boolean
): number {
  const supabase = getSupabaseClient();
  const [count, setCount] = useState(0);

  // Fetch unread count
  const fetchUnreadCount = async () => {
    if (!playerId) return; // no player → the hook returns 0 below

    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) {
        setCount(0);
        return;
      }

      const res = await fetch(
        `/api/messages/unread-count?playerId=${playerId}&role=${viewerRole}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!res.ok) {
        setCount(0);
        return;
      }

      const data_response = await res.json();
      setCount(data_response.count ?? 0);
    } catch {
      setCount(0);
    }
  };

  // Fetch on open, when playerId / refreshKey change (e.g. leaving the chat tab), and when the app comes back
  // to the foreground. No Realtime channel: one per app open held a connection for a badge (2 Dec 2026).
  useEffect(() => {
    if (!playerId) return;
    void fetchUnreadCount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId, viewerRole, refreshKey]);

  useEffect(() => {
    if (!playerId) return;
    const refresh = throttleAsync(fetchUnreadCount, 4000);
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    const onPageShow = (e: PageTransitionEvent) => { if (e.persisted) void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId, viewerRole]);

  return playerId ? count : 0;
}

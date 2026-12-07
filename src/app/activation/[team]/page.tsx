/**
 * /activation/[team] — the team's pre-training activation menu for the gym TV and players' phones.
 * Public on purpose (a TV / OptiSigns screen can't log in) and holds no player data: only the exercise menu and
 * the demo-clip URLs from `exercise_library`. `?tv=1` = the one-screen TV layout with a QR code to this page.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { activationMenu, videoNames } from "@/lib/micropulse/activation/catalogue";
import ActivationClient from "./ActivationClient";

export const revalidate = 3600; // new library clips show within the hour

export const metadata: Metadata = {
  title: "Activation before training",
  robots: { index: false, follow: false },
};

export default async function ActivationPage({ params, searchParams }: {
  params: Promise<{ team: string }>;
  searchParams: Promise<{ tv?: string }>;
}) {
  const { team } = await params;
  const { tv } = await searchParams;
  const menu = activationMenu(team);
  if (!menu) notFound();

  const videos: Record<string, string> = {};
  const names = videoNames(menu);
  if (names.length) {
    try {
      const { data } = await getSupabaseServer().from("exercise_library").select("name, video_url").in("name", names);
      for (const r of (data ?? []) as Array<{ name: string; video_url: string | null }>) if (r.video_url) videos[r.name] = r.video_url;
    } catch {
      // No clips is fine: the menu still shows, just without the play buttons.
    }
  }

  return <ActivationClient menu={menu} videos={videos} tv={tv === "1"} />;
}

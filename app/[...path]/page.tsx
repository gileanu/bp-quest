import { notFound } from "next/navigation"
import { FestivalApp } from "@/components/festival-app"
import { createSeed } from "@/lib/seed"

const routes = new Set([
  "explore",
  "quests",
  "artists",
  "creator-hub",
  "leaderboard",
  "rewards",
  "squad",
  "profile",
  "wrapped",
  "artist",
  "artist/studio",
  "artist/campaigns",
  "artist/submissions",
  "artist/crowdcam",
  "artist/analytics",
  "sponsor",
  "sponsor/campaigns",
  "sponsor/quests",
  "sponsor/submissions",
  "sponsor/analytics",
  "organizer",
  "organizer/quests",
  "organizer/live",
  "organizer/analytics",
])
export default async function FestivalPage({
  params,
}: {
  params: Promise<{ path: string[] }>
}) {
  const { path } = await params
  if (!routes.has(path.join("/"))) notFound()
  return <FestivalApp initialState={createSeed()} />
}

import { FestivalApp } from "@/components/festival-app"
import { createSeed } from "@/lib/seed"

export default function Page() {
  return <FestivalApp initialState={createSeed()} />
}

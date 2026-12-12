import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading your festival"
      className="mx-auto max-w-7xl space-y-7 p-7 md:ml-56 md:p-10"
    >
      <Skeleton className="h-6 w-44 rounded-md" />
      <Skeleton className="h-10 w-3/4 rounded-md" />
      <Skeleton className="h-80 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-5 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-64 rounded-xl" />
        ))}
      </div>
      <span className="sr-only">Finding your next great moment…</span>
    </div>
  )
}

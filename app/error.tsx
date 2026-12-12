"use client"

import Link from "next/link"
import { Waves } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-start justify-center gap-6 px-8">
      <Waves className="text-primary" size={36} />
      <p className="eyebrow">A SMALL BREAK IN THE SET</p>
      <h1 className="text-3xl font-semibold tracking-tight">
        Let’s find the rhythm again.
      </h1>
      <p className="text-sm leading-7 text-muted-foreground">
        This page couldn’t load. Your completed quests and server-saved progress
        are still there.
      </p>
      <div className="button-row">
        <Button className="primary-action" onClick={reset}>
          Try again
        </Button>
        <Link href="/" className="secondary-action">
          Back to the festival
        </Link>
      </div>
    </main>
  )
}

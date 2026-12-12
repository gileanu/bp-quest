import Link from "next/link"
import { Compass } from "lucide-react"

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-start justify-center gap-6 px-8">
      <Compass size={40} className="text-primary" />
      <p className="eyebrow">404 · A LITTLE OFF THE BEATEN TRACK</p>
      <h1 className="text-3xl font-semibold tracking-tight">
        The good energy is this way.
      </h1>
      <p className="text-sm leading-7 text-muted-foreground">
        We couldn’t find that stage. Let’s get you back to the music.
      </p>
      <Link href="/" className="primary-action">
        Back to your festival →
      </Link>
    </main>
  )
}

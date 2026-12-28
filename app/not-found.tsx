import Link from 'next/link'
import { Hammer } from 'lucide-react'

// Shown for addresses that don't exist
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Hammer className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-semibold text-foreground">This page doesn&apos;t exist</h1>
        <p className="text-sm text-muted-foreground">The link may be old or mistyped.</p>
        <Link href="/dashboard" className="text-sm font-medium text-ember hover:underline">
          Go to your dashboard
        </Link>
      </div>
    </main>
  )
}

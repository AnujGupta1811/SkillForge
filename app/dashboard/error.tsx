'use client' // Error boundaries must be Client Components

import { useEffect } from 'react'
import Link from 'next/link'
import { ErrorState } from '@/components/error-state'

// Shown when a dashboard page crashes while rendering, instead of a blank screen
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="flex w-full max-w-md flex-col items-center gap-4">
        <ErrorState
          title="Something went wrong on this page"
          message="It may be a temporary problem. Try again, or go back to your dashboard."
          onRetry={retry}
          className="w-full"
        />
        <Link href="/dashboard" className="text-sm font-medium text-ember hover:underline">
          Back to dashboard
        </Link>
      </div>
    </main>
  )
}

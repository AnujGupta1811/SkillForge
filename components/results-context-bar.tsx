// components/results-context-bar.tsx
import Link from "next/link"
import { SlidersHorizontal } from "lucide-react"

interface ResultsContextBarProps {
  skill: string
  difficulty: string
  sources: string[]
  changeHref?: string
}

export function ResultsContextBar({
  skill,
  difficulty,
  sources,
  changeHref = "/dashboard/intake",
}: ResultsContextBarProps) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Showing results for:</span>
        <span className="font-medium text-foreground">{skill}</span>
        <span aria-hidden className="text-muted-foreground/60">
          ·
        </span>
        <span className="font-medium text-foreground">{difficulty}</span>
        <span aria-hidden className="text-muted-foreground/60">
          ·
        </span>
        <span className="text-muted-foreground">{sources.join(", ")}</span>
      </div>
      <Link
        href={changeHref}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ember hover:text-ember-strong transition-colors"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Change filters
      </Link>
    </div>
  )
}

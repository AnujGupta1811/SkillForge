// components/problem-card.tsx
"use client"

import { useState } from "react"
import { ChevronDown, Check, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"

export type ProblemSource = "GitHub Issues" | "Hacker News" | "Stack Overflow"
export type ProblemDifficulty = "Beginner" | "Intermediate" | "Advanced"

export interface Problem {
  id: string
  source: ProblemSource
  difficulty: ProblemDifficulty
  title: string
  description: string
  tags: string[]
  aiSummary: string
}

interface ProblemCardProps {
  problem: Problem
  selected: boolean
  onSelect: (id: string) => void
}

const sourceStyles: Record<ProblemSource, string> = {
  "GitHub Issues": "bg-info-soft text-info",
  "Hacker News": "bg-warning-soft text-warning",
  "Stack Overflow": "bg-warning-soft text-warning",
}

const difficultyStyles: Record<ProblemDifficulty, string> = {
  Beginner: "bg-success-soft text-success",
  Intermediate: "bg-warning-soft text-warning",
  Advanced: "bg-destructive-soft text-destructive",
}

export function ProblemCard({ problem, selected, onSelect }: ProblemCardProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <article
      className={cn(
        "rounded-xl border bg-card p-5 transition-all sm:p-6",
        selected ? "border-ember ring-2 ring-ember-soft" : "border-border hover:border-input",
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {/* Left side */}
        <div className="flex-1 min-w-0">
          {/* Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                sourceStyles[problem.source],
              )}
            >
              {problem.source}
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                difficultyStyles[problem.difficulty],
              )}
            >
              {problem.difficulty}
            </span>
          </div>

          {/* Title */}
          <h3 className="mt-3 text-lg font-semibold leading-snug text-foreground text-pretty">
            {problem.title}
          </h3>

          {/* Description */}
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground text-pretty">{problem.description}</p>

          {/* Tags */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {problem.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* AI Summary toggle */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-ember hover:text-ember-strong transition-colors"
            aria-expanded={expanded}
            aria-controls={`ai-summary-${problem.id}`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {expanded ? "Hide AI summary" : "View AI summary"}
            <ChevronDown
              className={cn("h-3.5 w-3.5 transition-transform duration-200", expanded && "rotate-180")}
            />
          </button>

          {/* Expandable AI summary */}
          <div
            id={`ai-summary-${problem.id}`}
            className={cn(
              "grid transition-all duration-300 ease-in-out",
              expanded ? "mt-3 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
            )}
          >
            <div className="overflow-hidden">
              <div className="rounded-lg border border-ember/30 bg-ember-soft p-3">
                <p className="text-sm leading-6 text-muted-foreground text-pretty">{problem.aiSummary}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Select button */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => onSelect(problem.id)}
            className={cn(
              "inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-medium transition-all sm:w-auto",
              selected
                ? "border-ember bg-primary text-primary-foreground hover:bg-primary/90"
                : "border-ember bg-card text-ember hover:bg-ember-soft",
            )}
            aria-pressed={selected}
          >
            {selected ? (
              <>
                Selected
                <Check className="h-4 w-4" />
              </>
            ) : (
              "Select"
            )}
          </button>
        </div>
      </div>
    </article>
  )
}

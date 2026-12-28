// components/project-context-bar.tsx
"use client"

import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { cn } from "@/lib/utils"

interface ProjectContextBarProps {
    title: string
    source: string
    difficulty: string
    changeHref?: string
}

const sourceStyles: Record<string, string> = {
    "GitHub Issues": "bg-info-soft text-info",
    "Hacker News": "bg-warning-soft text-warning",
    "Stack Overflow": "bg-warning-soft text-warning",
}

const difficultyStyles: Record<string, string> = {
    Beginner: "bg-success-soft text-success",
    Intermediate: "bg-warning-soft text-warning",
    Advanced: "bg-destructive-soft text-destructive",
}

export function ProjectContextBar({
    title,
    source,
    difficulty,
    changeHref = "/dashboard/problems",
}: ProjectContextBarProps) {
    return (
        <div className="rounded-lg border border-border bg-muted/50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Generating project for:
                    </p>
                    <h2 className="mt-1 text-base font-semibold text-foreground text-pretty">{title}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span
                            className={cn(
                                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                                sourceStyles[source] ?? "bg-muted text-muted-foreground",
                            )}
                        >
                            {source}
                        </span>
                        <span
                            className={cn(
                                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                                difficultyStyles[difficulty] ?? "bg-muted text-muted-foreground",
                            )}
                        >
                            {difficulty}
                        </span>
                    </div>
                </div>

                <Link
                    href={changeHref}
                    className="inline-flex shrink-0 items-center gap-1 self-start text-sm font-medium text-ember hover:text-ember-strong transition-colors"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change problem
                </Link>
            </div>
        </div>
    )
}

// app/dashboard/problems/page.tsx
"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Loader2, Search, SearchX } from "lucide-react"
import Link from "next/link"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { Sidebar } from "@/components/sidebar"
import { ResultsContextBar } from "@/components/results-context-bar"
import { ProblemCard, type Problem } from "@/components/problem-card"
import { cn } from "@/lib/utils"

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-ember" />
        Finding the best problems for you…
      </div>
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-6 animate-pulse"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-3">
                <div className="flex gap-2">
                  <div className="h-5 w-24 rounded-full bg-muted" />
                  <div className="h-5 w-20 rounded-full bg-muted" />
                </div>
                <div className="h-6 w-3/4 rounded bg-muted" />
                <div className="space-y-2">
                  <div className="h-3 w-full rounded bg-muted" />
                  <div className="h-3 w-5/6 rounded bg-muted" />
                </div>
                <div className="flex gap-1.5">
                  <div className="h-5 w-14 rounded-md bg-muted" />
                  <div className="h-5 w-14 rounded-md bg-muted" />
                  <div className="h-5 w-14 rounded-md bg-muted" />
                </div>
              </div>
              <div className="h-9 w-24 rounded-lg bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function ProblemsPage() {
  const router = useRouter()

  // ── Results from the last search (saved by the search page in this browser session) ──
  const [problems, setProblems] = useState<Problem[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [searchContext, setSearchContext] = useState<{
    skill: string
    subtopics: string[]
    difficulty: string
  } | null>(null)

  useEffect(() => {
    try {
      const storedProblems = sessionStorage.getItem('problems')
      if (storedProblems) {
        const parsed = JSON.parse(storedProblems)
        setProblems(Array.isArray(parsed) ? parsed : [])
        setHasSearched(true)
      }
      const storedContext = sessionStorage.getItem('searchContext')
      if (storedContext) setSearchContext(JSON.parse(storedContext))
    } catch {
      // Unreadable saved results: show the "search first" state
    }
    setLoading(false)
  }, [])

  const handleSelect = (id: string) => {
    setSelectedId((prev) => (prev === id ? null : id))
    // Store selected problem for the generator page
    const selected = problems.find((p) => p.id === id)
    if (selected) {
      sessionStorage.setItem("selectedProblem", JSON.stringify(selected))
    }
  }

  const handleGenerate = () => {
    if (selectedId) {
      router.push("/dashboard/generate")
    }
  }

  return (
    <div className="flex min-h-screen bg-card pt-14 lg:pt-0">
      <Sidebar activeHref="/dashboard/problems" />

      <div className="flex flex-1 flex-col">
        <main className="flex-1 px-4 py-6 pb-28 sm:px-8 sm:py-8 sm:pb-28">
          <div className="mx-auto w-full max-w-4xl space-y-6">
            {/* Heading */}
            <header className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground text-balance sm:text-3xl">
                Problems we found for you
              </h1>
              <p className="text-sm leading-6 text-muted-foreground text-pretty">
                Pick one problem to work on. The AI will generate a project idea based on your choice.
              </p>
            </header>

            {/* Context bar */}
            {searchContext && (
              <ResultsContextBar
                skill={searchContext.skill}
                difficulty={searchContext.difficulty}
                sources={["GitHub", "Hacker News", "Stack Overflow"]}
              />
            )}

            {/* Results */}
            {loading ? (
              <LoadingSkeleton />
            ) : !hasSearched ? (
              <EmptyState
                icon={Search}
                title="Search for problems first"
                description="Tell SkillForge your skill and level, and it will find real problems to work on."
                action={<Button asChild><Link href="/dashboard/intake">Find a problem</Link></Button>}
              />
            ) : problems.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title="No matching problems found"
                description="Try a broader skill, another level, or more sources."
                action={<Button asChild variant="outline"><Link href="/dashboard/intake">New search</Link></Button>}
              />
            ) : (
              <div className="space-y-4">
                {problems.map((p) => (
                  <ProblemCard
                    key={p.id}
                    problem={p}
                    selected={selectedId === p.id}
                    onSelect={handleSelect}
                  />
                ))}
              </div>
            )}
          </div>
        </main>

        {/* Sticky bottom action bar */}
        {problems.length > 0 && (
        <div className="sticky bottom-0 left-0 right-0 border-t border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
            <p className="text-sm font-medium text-muted-foreground">
              {selectedId ? "1 problem selected" : "No problem selected"}
            </p>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={!selectedId}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all",
                selectedId
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "cursor-not-allowed bg-muted text-muted-foreground",
              )}
            >
              Generate project idea
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  )
}

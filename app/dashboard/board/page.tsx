// app/dashboard/board/page.tsx
"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Plus, SearchX, Loader2 } from "lucide-react"
import { Sidebar } from "@/components/sidebar"
import { Button } from "@/components/ui/button"
import { ProjectCard } from "@/components/project-card"
import { ContributeModal } from "@/components/contribute-modal"
import { FiltersBar, type BoardFilters, type SortOption } from "@/components/filters-bar"
import { createClient } from "@/lib/supabase/client"
import { ErrorState, errorMessageFrom } from "@/components/error-state"
import type { ProjectListItem } from "@/lib/types"

const DEFAULT_FILTERS: BoardFilters = {
  search: "",
  stack: "All stacks",
  sort: "newest" as SortOption,
}

function ProjectCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 animate-pulse">
      <div className="flex items-start justify-between">
        <div className="h-5 w-3/4 rounded bg-muted" />
        <div className="h-5 w-16 rounded-full bg-muted" />
      </div>
      <div className="space-y-1.5">
        <div className="h-3 w-full rounded bg-muted" />
        <div className="h-3 w-2/3 rounded bg-muted" />
      </div>
      <div className="flex gap-1.5">
        <div className="h-5 w-14 rounded-full bg-muted" />
        <div className="h-5 w-16 rounded-full bg-muted" />
        <div className="h-5 w-12 rounded-full bg-muted" />
      </div>
      <div className="space-y-1.5">
        <div className="h-3 w-full rounded bg-muted" />
        <div className="h-1.5 w-full rounded bg-muted" />
      </div>
      <div className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-full bg-muted" />
        <div className="h-3 w-24 rounded bg-muted" />
      </div>
      <div className="border-t border-border pt-4">
        <div className="flex items-center justify-between">
          <div className="flex gap-1">
            <div className="h-7 w-7 rounded-full bg-muted" />
            <div className="h-7 w-7 rounded-full bg-muted" />
          </div>
          <div className="h-8 w-24 rounded bg-muted" />
        </div>
      </div>
    </div>
  )
}

export default function BoardPage() {
  const router = useRouter()
  const [projects, setProjects] = useState<ProjectListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filters, setFilters] = useState<BoardFilters>(DEFAULT_FILTERS)
  const [selected, setSelected] = useState<ProjectListItem | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [currentUserId, setCurrentUserId] = useState<string>("")

  const fetchProjects = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) setCurrentUserId(user.id)

      const res = await fetch("/api/projects")
      if (res.ok) {
        const data = await res.json()
        setProjects(data)
      } else {
        setLoadError(await errorMessageFrom(res, "The project list couldn't be loaded."))
      }
    } catch (err) {
      console.error("Failed to fetch projects:", err)
      setLoadError("The project list couldn't be loaded. Check your connection.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  // Derive unique tech stacks from projects
  const availableStacks = useMemo(() => {
    const stacks = new Set<string>()
    projects.forEach((p) => p.tech_stack.forEach((t) => stacks.add(t)))
    return Array.from(stacks).sort()
  }, [projects])

  // Client-side filtering and sorting
  const filtered = useMemo(() => {
    let result = projects.filter((p) => {
      const q = filters.search.trim().toLowerCase()
      if (q) {
        const haystack = `${p.name} ${p.pitch} ${p.tech_stack.join(" ")}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      if (filters.stack !== "All stacks" && !p.tech_stack.includes(filters.stack)) {
        return false
      }
      return true
    })

    // Sorting
    switch (filters.sort) {
      case "newest":
        result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        break
      case "most_contributors":
        result.sort((a, b) => b.contributors.length - a.contributors.length)
        break
      case "most_progress":
        result.sort((a, b) => {
          const pctA = a.feature_total > 0 ? a.feature_done / a.feature_total : 0
          const pctB = b.feature_total > 0 ? b.feature_done / b.feature_total : 0
          return pctB - pctA
        })
        break
    }

    return result
  }, [projects, filters])

  const handleView = (project: ProjectListItem) => {
    setSelected(project)
    setModalOpen(true)
  }

  return (
    <div className="flex min-h-screen bg-card pt-14 lg:pt-0">
      <Sidebar activeHref="/dashboard/board" />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-6 py-8 lg:px-10">
          {/* Header */}
          <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">Project board</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Browse open projects and contribute to features that match your skills.
              </p>
            </div>
            <Button
              onClick={() => router.push("/dashboard/intake")}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Start a project
            </Button>
          </header>

          {/* Filters */}
          <div className="mt-6">
            <FiltersBar
              filters={filters}
              onChange={setFilters}
              availableStacks={availableStacks}
            />
            {!loading && (
              <p className="mt-3 text-xs text-muted-foreground">
                Showing {filtered.length} project{filtered.length === 1 ? "" : "s"}
              </p>
            )}
          </div>

          {/* Loading skeletons */}
          {loading ? (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <ProjectCardSkeleton key={i} />
              ))}
            </div>
          ) : loadError ? (
            <ErrorState className="mt-16" title="Couldn't load projects" message={loadError} onRetry={fetchProjects} />
          ) : filtered.length === 0 ? (
            /* Empty state */
            <div className="mt-16 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <SearchX className="h-6 w-6 text-muted-foreground" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-foreground">
                {projects.length === 0
                  ? "No projects yet"
                  : "No projects match your filters"}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {projects.length === 0
                  ? "Be the first to start a project for your team."
                  : "Try adjusting your filters or start a new project."}
              </p>
              {projects.length === 0 ? (
                <Button
                  onClick={() => router.push("/dashboard/intake")}
                  className="mt-5 bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Start a project
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  className="mt-5 border-ember bg-card text-ember hover:bg-ember-soft hover:text-ember"
                >
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            /* Project cards grid */
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((project) => (
                <ProjectCard key={project.id} project={project} currentUserId={currentUserId} onView={handleView} />
              ))}
            </div>
          )}
        </div>
      </main>

      <ContributeModal project={selected} open={modalOpen} onOpenChange={setModalOpen} />
    </div>
  )
}

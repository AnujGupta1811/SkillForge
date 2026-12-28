// components/project-timeline.tsx
"use client"

import { useRouter } from "next/navigation"

export interface ProjectRow {
  id: string
  name: string
  status: string
  feature_total: number
  feature_done: number
  role: "lead" | "contributor"
}

interface ProjectTimelineProps {
  projects?: ProjectRow[]
  hideHeader?: boolean
}

const roleStyles = {
  lead: "bg-ember-soft text-ember-strong",
  contributor: "bg-muted text-muted-foreground",
}

const roleLabels = {
  lead: "Lead",
  contributor: "Contributor",
}

function getStatusStyle(status: string) {
  switch (status) {
    case "active":
      return "bg-success-soft text-success"
    case "completed":
      return "bg-info-soft text-info"
    case "archived":
      return "bg-muted text-muted-foreground"
    default:
      return "bg-muted text-muted-foreground"
  }
}

function getStatusLabel(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export function ProjectTimeline({
  projects = [],
  hideHeader = false,
}: ProjectTimelineProps) {
  const router = useRouter()

  return (
    <div className="space-y-4">
      {!hideHeader && (
        <div>
          <h3 className="text-lg font-semibold text-foreground">My projects</h3>
          <p className="text-sm text-muted-foreground">
            Projects you have created or contributed to.
          </p>
        </div>
      )}

      {projects.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No projects yet — find a problem to get started
        </p>
      ) : (
        <div className="space-y-3">
          {projects.map((project) => {
            const pct =
              project.feature_total > 0
                ? Math.round((project.feature_done / project.feature_total) * 100)
                : 0

            return (
              <button
                key={project.id}
                onClick={() =>
                  router.push(`/dashboard/workspace/${project.id}`)
                }
                className="w-full rounded-xl border border-border bg-card p-5 text-left transition-shadow hover:shadow-md focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {/* Left: name + badges */}
                  <div className="space-y-2">
                    <p className="text-base font-semibold text-foreground">
                      {project.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ${roleStyles[project.role]}`}
                      >
                        {roleLabels[project.role]}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ${getStatusStyle(project.status)}`}
                      >
                        {getStatusLabel(project.status)}
                      </span>
                    </div>
                  </div>

                  {/* Right: progress bar */}
                  <div className="min-w-[140px] space-y-1">
                    <p className="text-xs text-muted-foreground">
                      {project.feature_done} / {project.feature_total} features done
                    </p>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ember-soft">
                      <div
                        className="h-full rounded-full bg-ember transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

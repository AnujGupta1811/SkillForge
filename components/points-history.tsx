// components/points-history.tsx
"use client"

import { CheckSquare, FolderOpen, Zap, Star, type LucideIcon } from "lucide-react"

export interface PointEventRow {
  event_type: string
  points: number
  created_at: string
  metadata?: Record<string, unknown> | null
}

interface PointsHistoryProps {
  events?: PointEventRow[]
  totalPoints?: number
}

const EVENT_LABELS: Record<string, string> = {
  project_published: "Published a project",
  feature_completed: "Completed a feature",
  contribution_approved: "Contribution approved",
}

const EVENT_ICONS: Record<string, { icon: LucideIcon; color: string }> = {
  project_published: { icon: FolderOpen, color: "text-ember" },
  feature_completed: { icon: CheckSquare, color: "text-success" },
  contribution_approved: { icon: Star, color: "text-warning" },
}

function getEventLabel(type: string): string {
  if (EVENT_LABELS[type]) return EVENT_LABELS[type]
  // format snake_case → Title Case
  return type
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
}

function getEventIcon(type: string) {
  return EVENT_ICONS[type] ?? { icon: Zap, color: "text-ember" }
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

export function PointsHistory({ events = [], totalPoints }: PointsHistoryProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-foreground">Points history</h3>
        {totalPoints !== undefined && (
          <p className="text-sm text-muted-foreground">
            How you earned your {totalPoints} points.
          </p>
        )}
      </div>

      {events.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No point activity yet</p>
      ) : (
        <>
          <div className="divide-y divide-border">
            {events.map((event, index) => {
              const { icon: Icon, color } = getEventIcon(event.event_type)
              return (
                <div
                  key={index}
                  className="flex items-center justify-between py-4 first:pt-0"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-lg bg-muted/50 ${color}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {getEventLabel(event.event_type)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(event.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-success">
                      +{event.points} pts
                    </p>
                  </div>
                </div>
              )
            })}
          </div>

          {totalPoints !== undefined && (
            <div className="border-t border-border pt-4 text-right">
              <p className="text-sm font-bold text-ember">
                Total: {totalPoints} points
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}

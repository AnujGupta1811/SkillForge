// components/kanban-board.tsx
"use client"

import { KanbanCard, type ColumnId, statusToColumn } from "@/components/kanban-card"
import type { Feature } from "@/lib/types"

const columns: { id: ColumnId; label: string; bg: string; headerColor: string; pillBg: string }[] = [
  { id: "todo", label: "To Do", bg: "var(--muted)", headerColor: "var(--muted-foreground)", pillBg: "var(--border)" },
  { id: "in_progress", label: "In Progress", bg: "var(--muted)", headerColor: "var(--ember-strong)", pillBg: "var(--ember-soft)" },
  { id: "in_review", label: "In Review", bg: "var(--muted)", headerColor: "var(--warning)", pillBg: "var(--warning-soft)" },
  { id: "done", label: "Done", bg: "var(--muted)", headerColor: "var(--success)", pillBg: "var(--success-soft)" },
]

interface KanbanBoardProps {
  features: Feature[]
  currentUserId: string
  isLeadEngineer: boolean
  myPendingFeatureIds: Set<string>
  onStartFeature: (feature: Feature) => void
  onRequestContribute: (feature: Feature) => void
  onSubmit: (feature: Feature) => void
  onApprove: (feature: Feature) => void
  onRequestChanges: (feature: Feature) => void
}

export function KanbanBoard({
  features,
  currentUserId,
  isLeadEngineer,
  myPendingFeatureIds,
  onStartFeature,
  onRequestContribute,
  onSubmit,
  onApprove,
  onRequestChanges,
}: KanbanBoardProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {columns.map((col) => {
        const colFeatures = features.filter(
          (f) => statusToColumn(f.status) === col.id
        )
        return (
          <section
            key={col.id}
            className="flex max-h-[720px] flex-col rounded-xl p-4"
            style={{ backgroundColor: col.bg }}
            aria-label={`${col.label} column`}
          >
            <header className="mb-4 flex items-center justify-between">
              <h3
                className="text-sm font-semibold uppercase tracking-wide"
                style={{ color: col.headerColor }}
              >
                {col.label}
              </h3>
              <span
                className="inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-xs font-semibold"
                style={{ backgroundColor: col.pillBg, color: col.headerColor }}
              >
                {colFeatures.length}
              </span>
            </header>

            <div className="flex flex-col gap-3 overflow-y-auto pr-1">
              {colFeatures.length === 0 ? (
                <p
                  className="rounded-lg border border-dashed py-6 text-center text-xs"
                  style={{ borderColor: "var(--border)", color: "var(--muted-foreground)" }}
                >
                  No tasks
                </p>
              ) : (
                colFeatures.map((feature) => (
                  <KanbanCard
                    key={feature.id}
                    feature={feature}
                    currentUserId={currentUserId}
                    isLeadEngineer={isLeadEngineer}
                    myPendingFeatureIds={myPendingFeatureIds}
                    onStartFeature={onStartFeature}
                    onRequestContribute={onRequestContribute}
                    onSubmit={onSubmit}
                    onApprove={onApprove}
                    onRequestChanges={onRequestChanges}
                  />
                ))
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}

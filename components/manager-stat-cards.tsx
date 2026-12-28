import { Users, FolderOpen, CheckCircle2, Trophy } from "lucide-react"

interface ManagerStatCardsProps {
  stats: {
    total_engineers: number
    total_projects: number
    total_features_completed: number
    avg_points: number
  } | null
  isLoading?: boolean
}

// Team summary: four plain numbers, read left to right
export function ManagerStatCards({ stats, isLoading }: ManagerStatCardsProps) {
  const cards = [
    { label: "Engineers", value: stats?.total_engineers ?? 0, icon: Users },
    { label: "Projects", value: stats?.total_projects ?? 0, icon: FolderOpen },
    { label: "Features completed", value: stats?.total_features_completed ?? 0, icon: CheckCircle2 },
    { label: "Average points", value: stats?.avg_points ?? 0, icon: Trophy },
  ]

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-col gap-1">
            {isLoading ? (
              <span className="h-8 w-12 rounded-md bg-muted motion-safe:animate-pulse" aria-hidden="true" />
            ) : (
              <span className="text-2xl font-bold tabular-nums text-foreground">{card.value}</span>
            )}
            <span className="text-sm text-muted-foreground">{card.label}</span>
          </div>
          <card.icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        </div>
      ))}
    </div>
  )
}

"use client"

import { useState } from "react"
import { ChevronUp, ChevronDown, Trophy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { formatDistanceToNow } from "date-fns"

export interface Engineer {
    id: string
    full_name: string
    avatar_url: string | null
    email: string
    role: string
    points: number
    projects_created: number
    features_completed: number
    contributions_approved: number
    last_active: string | null
    activity_score: number
}

interface EngineerTableProps {
    engineers: Engineer[]
    onRowClick: (engineer: Engineer) => void
}

type SortField = "name" | "role" | "points" | "activity_score" | "features_completed" | "last_active"
type SortDirection = "asc" | "desc"

const roleConfig: Record<string, { bg: string; text: string; label: string; order: number }> = {
    manager: { bg: "bg-info-soft", text: "text-info", label: "Manager", order: 1 },
    platform_admin: { bg: "bg-info-soft", text: "text-info", label: "Admin", order: 2 },
    lead_engineer: { bg: "bg-ember-soft", text: "text-ember-strong", label: "Lead Engineer", order: 3 },
    engineer: { bg: "bg-muted", text: "text-muted-foreground", label: "Engineer", order: 4 },
}


// Arrow showing whether (and which way) a column is sorted
function SortIcon({ active, direction }: { active: boolean; direction: SortDirection }) {
    if (!active) return <ChevronUp className="ml-1 h-4 w-4 opacity-30" aria-hidden="true" />
    return direction === "asc"
        ? <ChevronUp className="ml-1 h-4 w-4" aria-hidden="true" />
        : <ChevronDown className="ml-1 h-4 w-4" aria-hidden="true" />
}

// Column header that sorts the table; a real button so it works with the keyboard
function SortableHead({ label, active, direction, onSort }: {
    label: string
    active: boolean
    direction: SortDirection
    onSort: () => void
}) {
    return (
        <TableHead
            className="text-foreground"
            aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
        >
            <button
                type="button"
                onClick={onSort}
                className="inline-flex items-center rounded font-medium hover:text-ember focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
                {label}
                <SortIcon active={active} direction={direction} />
            </button>
        </TableHead>
    )
}

export function EngineerTable({ engineers, onRowClick }: EngineerTableProps) {
    const [sortField, setSortField] = useState<SortField>("activity_score")
    const [sortDirection, setSortDirection] = useState<SortDirection>("desc")

    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDirection(sortDirection === "asc" ? "desc" : "asc")
        } else {
            setSortField(field)
            setSortDirection("desc")
        }
    }

    const sortedEngineers = [...engineers].sort((a, b) => {
        let comparison = 0

        switch (sortField) {
            case "name":
                comparison = (a.full_name || a.email).localeCompare(b.full_name || b.email)
                break
            case "role":
                comparison = (roleConfig[a.role]?.order || 99) - (roleConfig[b.role]?.order || 99)
                break
            case "points":
                comparison = (a.points || 0) - (b.points || 0)
                break
            case "activity_score":
                comparison = a.activity_score - b.activity_score
                break
            case "features_completed":
                comparison = a.features_completed - b.features_completed
                break
            case "last_active":
                const dateA = a.last_active ? new Date(a.last_active).getTime() : 0
                const dateB = b.last_active ? new Date(b.last_active).getTime() : 0
                comparison = dateA - dateB
                break
        }

        return sortDirection === "asc" ? comparison : -comparison
    })


    return (
        <div className="rounded-xl border border-border bg-card">
            <Table>
                <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <SortableHead label="Engineer" active={sortField === "name"} direction={sortDirection} onSort={() => handleSort("name")} />
                        <SortableHead label="Role" active={sortField === "role"} direction={sortDirection} onSort={() => handleSort("role")} />
                        <SortableHead label="Activity" active={sortField === "activity_score"} direction={sortDirection} onSort={() => handleSort("activity_score")} />
                        <SortableHead label="Features done" active={sortField === "features_completed"} direction={sortDirection} onSort={() => handleSort("features_completed")} />
                        <SortableHead label="Points" active={sortField === "points"} direction={sortDirection} onSort={() => handleSort("points")} />
                        <SortableHead label="Last active" active={sortField === "last_active"} direction={sortDirection} onSort={() => handleSort("last_active")} />
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sortedEngineers.map((engineer) => {
                        const role = roleConfig[engineer.role] || roleConfig.engineer

                        return (
                            <TableRow
                                key={engineer.id}
                                className="cursor-pointer border-border hover:bg-ember-soft"
                                onClick={() => onRowClick(engineer)}
                            >
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-8 w-8">
                                            <AvatarImage src={engineer.avatar_url || ""} />
                                            <AvatarFallback className="bg-ember-soft text-ember-strong text-xs">
                                                {(engineer.full_name || engineer.email || "?").substring(0, 2).toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); onRowClick(engineer) }}
                                            className="flex flex-col rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                            aria-label={`Open details for ${engineer.full_name || engineer.email}`}
                                        >
                                            <span className="font-medium text-foreground">{engineer.full_name || engineer.email}</span>
                                            <span className="text-xs text-muted-foreground">{engineer.email}</span>
                                        </button>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <Badge className={`${role.bg} ${role.text} hover:${role.bg} border-none`}>
                                        {role.label}
                                    </Badge>
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2">
                                        <div className="h-2 w-20 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                                            <div
                                                className="h-full rounded-full bg-ember"
                                                style={{ width: `${Math.min(engineer.activity_score, 100)}%` }}
                                            />
                                        </div>
                                        <span className="text-sm font-medium tabular-nums text-foreground">
                                            {engineer.activity_score}
                                        </span>
                                    </div>
                                </TableCell>
                                <TableCell className="text-sm tabular-nums text-foreground">
                                    {engineer.features_completed}
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-1 font-medium tabular-nums text-foreground">
                                        <Trophy className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                                        {engineer.points || 0}
                                    </div>
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground">
                                    {engineer.last_active ? formatDistanceToNow(new Date(engineer.last_active), { addSuffix: true }) : "Never"}
                                </TableCell>
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
            <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
                Activity: 3 per feature done, 2 per approved request and 1 per project, shown against the most active
                person (100). Last active is the last time someone earned points.
            </p>
        </div>
    )
}

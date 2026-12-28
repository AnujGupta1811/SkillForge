"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetFooter,
    SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ErrorState, InlineError, errorMessageFrom } from "@/components/error-state"
import { downloadFile } from "@/lib/download"
import {
    Lightbulb,
    FolderKanban,
    Puzzle,
    Trophy,
    CheckCircle2,
    Star,
    GitPullRequest,
    PlusCircle,
} from "lucide-react"
import { formatDistanceToNow, format } from "date-fns"

interface EngineerDrawerProps {
    engineerId: string | null
    open: boolean
    onOpenChange: (open: boolean) => void
}

const roleConfig: Record<string, { bg: string; text: string; label: string }> = {
    manager: { bg: "bg-info-soft", text: "text-info", label: "Manager" },
    platform_admin: { bg: "bg-info-soft", text: "text-info", label: "Admin" },
    lead_engineer: { bg: "bg-ember-soft", text: "text-ember-strong", label: "Lead Engineer" },
    engineer: { bg: "bg-muted", text: "text-muted-foreground", label: "Engineer" },
}

const eventIconMap: Record<string, any> = {
    feature_completed: Puzzle,
    project_created: FolderKanban,
    contribution_approved: CheckCircle2,
    default: Star
}

export function EngineerDrawer({
    engineerId,
    open,
    onOpenChange,
}: EngineerDrawerProps) {
    const [data, setData] = useState<any>(null)
    const [isLoading, setIsLoading] = useState(false)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [attempt, setAttempt] = useState(0)
    const [downloading, setDownloading] = useState(false)
    const [downloadError, setDownloadError] = useState<string | null>(null)

    // This engineer's contributions as CSV (the server checks the manager role and company)
    const downloadContributions = async () => {
        if (!engineerId) return
        setDownloading(true)
        setDownloadError(null)
        try {
            await downloadFile(`/api/manager/report?engineer=${engineerId}`, 'skillforge-contributions.csv')
        } catch (e) {
            setDownloadError(e instanceof Error ? e.message : "The file couldn't be downloaded.")
        } finally {
            setDownloading(false)
        }
    }

    useEffect(() => {
        if (!engineerId || !open) return

        async function fetchEngineer() {
            setIsLoading(true)
            setLoadError(null)
            try {
                const res = await fetch(`/api/manager/engineer/${engineerId}`)
                if (res.ok) {
                    setData(await res.json())
                } else {
                    setLoadError(await errorMessageFrom(res, "This engineer's details couldn't be loaded."))
                }
            } catch (e) {
                console.error(e)
                setLoadError("This engineer's details couldn't be loaded. Check your connection.")
            } finally {
                setIsLoading(false)
            }
        }

        fetchEngineer()
    }, [engineerId, open, attempt])

    if (!engineerId) return null

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="w-full overflow-y-auto bg-card px-6 sm:max-w-md flex flex-col h-full border-l border-border">
                {loadError && !isLoading ? (
                    <div className="flex-1 flex items-center justify-center">
                        <SheetTitle className="sr-only">Engineer details</SheetTitle>
                        <ErrorState title="Couldn't load this engineer" message={loadError} onRetry={() => setAttempt((n) => n + 1)} />
                    </div>
                ) : isLoading || !data ? (
                    <div className="flex-1 flex items-center justify-center" role="status">
                        <SheetTitle className="sr-only">Loading engineer details</SheetTitle>
                        <div className="h-8 w-8 motion-safe:animate-spin rounded-full border-4 border-ember border-t-transparent" aria-hidden="true" />
                    </div>
                ) : (
                    <>
                        <SheetHeader className="border-b border-border pb-4 shrink-0">
                            <div className="flex items-start gap-4">
                                <Avatar className="h-12 w-12">
                                    <AvatarImage src={data.profile.avatar_url || ""} />
                                    <AvatarFallback className="bg-ember-soft text-ember-strong font-semibold">
                                        {(data.profile.full_name || data.profile.email || "?").substring(0, 2).toUpperCase()}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="flex-1">
                                    <SheetTitle className="text-xl font-bold text-foreground">{data.profile.full_name || data.profile.email}</SheetTitle>
                                    <p className="text-xs text-muted-foreground mb-1">{data.profile.email}</p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge className={`${roleConfig[data.profile.role]?.bg || roleConfig.engineer.bg} ${roleConfig[data.profile.role]?.text || roleConfig.engineer.text} hover:bg-opacity-80 border-none`}>
                                            {roleConfig[data.profile.role]?.label || 'Engineer'}
                                        </Badge>
                                        <div className="flex items-center gap-1 font-semibold text-foreground">
                                            <Trophy className="h-3 w-3 text-warning" />
                                            {data.profile.points}
                                        </div>
                                    </div>
                                    <Link
                                        href={`/dashboard?userId=${data.profile.id}`}
                                        className="mt-2 inline-flex text-sm font-medium text-ember hover:underline"
                                    >
                                        View full dashboard &rarr;
                                    </Link>
                                </div>
                            </div>
                        </SheetHeader>

                        <div className="flex-1 overflow-y-auto py-6 px-1 space-y-6">
                            {/* Stats Row */}
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { icon: FolderKanban, label: "Projects Created", value: data.stats.projects_created },
                                    { icon: Puzzle, label: "Features Done", value: data.stats.features_completed },
                                    { icon: CheckCircle2, label: "Contributions", value: data.stats.contributions_approved },
                                    { icon: Star, label: "Points This Month", value: data.stats.points_this_month },
                                ].map((stat) => (
                                    <div
                                        key={stat.label}
                                        className="rounded-lg bg-muted/50 p-3 text-center border border-border"
                                    >
                                        <stat.icon className="mx-auto h-5 w-5 text-ember" />
                                        <p className="mt-1 text-lg font-bold text-foreground">{stat.value}</p>
                                        <p className="text-xs text-muted-foreground">{stat.label}</p>
                                    </div>
                                ))}
                            </div>

                            {/* Current Projects */}
                            <div>
                                <h3 className="mb-3 text-sm font-semibold text-foreground">Active Projects</h3>
                                {data.projects.length > 0 ? (
                                    <div className="space-y-3">
                                        {data.projects.map((project: any) => (
                                            <div
                                                key={project.id}
                                                className="rounded-lg border border-border p-3"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="font-medium text-foreground truncate mr-2">{project.name}</span>
                                                    <Badge className={`${project.role === 'lead' ? 'bg-ember-soft text-ember-strong' : 'bg-info-soft text-info'} text-[10px] shrink-0 border-none`}>
                                                        {project.role === 'lead' ? 'Lead' : 'Contributor'}
                                                    </Badge>
                                                </div>
                                                <div className="mt-2 text-xs text-muted-foreground flex justify-between">
                                                    <span>{project.feature_done} / {project.feature_total} features done</span>
                                                    <span className="capitalize">{project.status}</span>
                                                </div>
                                                <div className="mt-1">
                                                    <Progress value={project.feature_total > 0 ? (project.feature_done / project.feature_total) * 100 : 0} className="h-1.5 bg-muted" />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">No active projects</p>
                                )}
                            </div>

                            {/* Recent Activity */}
                            <div>
                                <h3 className="mb-3 text-sm font-semibold text-foreground">Points History</h3>
                                {data.point_events.length > 0 ? (
                                    <div className="space-y-3">
                                        {data.point_events.map((event: any) => {
                                            const Icon = eventIconMap[event.event_type] || eventIconMap.default
                                            return (
                                                <div key={event.id} className="flex items-start gap-3">
                                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted/50 border border-border">
                                                        <Icon className="h-4 w-4 text-ember" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center justify-between">
                                                            <p className="text-sm font-medium text-foreground capitalize">{event.event_type.replace(/_/g, ' ')}</p>
                                                            <span className="text-sm font-semibold text-success">
                                                                +{event.points}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(event.created_at), { addSuffix: true })}</p>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">No recent activity</p>
                                )}
                            </div>
                        </div>

                        <SheetFooter className="border-t border-border pt-4 pb-6 shrink-0 mt-auto flex flex-col gap-2">
                            {downloadError && <InlineError message={downloadError} onDismiss={() => setDownloadError(null)} />}
                            <Button className="w-full" onClick={downloadContributions} disabled={downloading}>
                                {downloading ? "Preparing…" : "Download contributions (CSV)"}
                            </Button>
                            <Button
                                variant="outline"
                                className="w-full text-foreground"
                                onClick={() => onOpenChange(false)}
                            >
                                Close
                            </Button>
                        </SheetFooter>
                    </>
                )}
            </SheetContent>
        </Sheet>
    )
}

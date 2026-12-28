"use client"

import { useEffect, useState } from "react"
import { Sidebar } from "@/components/sidebar"
import { ManagerStatCards } from "@/components/manager-stat-cards"
import { ManagerFilters } from "@/components/manager-filters"
import { EngineerTable, type Engineer } from "@/components/engineer-table"
import { EngineerDrawer } from "@/components/engineer-drawer"
import { Download, Users, SearchX, AlertTriangle, CheckCircle2, Loader2, FileSpreadsheet } from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import { EmptyState } from "@/components/empty-state"
import { ErrorState, InlineError, errorMessageFrom } from "@/components/error-state"
import { downloadFile, saveTextFile } from "@/lib/download"
import { tableToCsv } from "@/lib/contribution-report"
import { Button } from "@/components/ui/button"

interface TeamStats {
    total_engineers: number
    total_projects: number
    total_features_completed: number
    avg_points: number
}

export function ManagerDashboardClient() {
    const [searchQuery, setSearchQuery] = useState("")
    const [roleFilter, setRoleFilter] = useState("all")
    const [selectedEngineer, setSelectedEngineer] = useState<Engineer | null>(null)
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)
    const [engineers, setEngineers] = useState<Engineer[]>([])
    const [stats, setStats] = useState<TeamStats | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)

    const [attempt, setAttempt] = useState(0)
    // The time the page was opened, for the 14-day check (kept stable across re-renders)
    const [openedAt] = useState(() => Date.now())

    // Loads the team; runs again when "Try again" bumps the attempt counter
    useEffect(() => {
        async function fetchTeam() {
            try {
                const res = await fetch('/api/manager/team')
                if (res.ok) {
                    const data = await res.json()
                    setEngineers(data.engineers || [])
                    setStats(data.stats || null)
                } else {
                    setLoadError(await errorMessageFrom(res, "Your team's data couldn't be loaded."))
                }
            } catch (e) {
                console.error("Failed to fetch team data", e)
                setLoadError("Your team's data couldn't be loaded. Check your connection.")
            } finally {
                setIsLoading(false)
            }
        }
        fetchTeam()
    }, [attempt])

    const retryFetchTeam = () => {
        setIsLoading(true)
        setLoadError(null)
        setAttempt((n) => n + 1)
    }

    const filteredEngineers = engineers.filter((engineer) => {
        const query = searchQuery.toLowerCase()
        const matchesSearch = engineer.full_name?.toLowerCase().includes(query) || engineer.email?.toLowerCase().includes(query)
        const matchesRole = roleFilter === "all" || engineer.role === roleFilter
        return matchesSearch && matchesRole
    })

    // People with no points in the last 14 days, longest-quiet first
    const fourteenDaysAgo = openedAt - 14 * 24 * 60 * 60 * 1000
    const inactiveEngineers = engineers
        .filter((e) => !e.last_active || new Date(e.last_active).getTime() < fourteenDaysAgo)
        .sort((a, b) => (a.last_active ? new Date(a.last_active).getTime() : 0) - (b.last_active ? new Date(b.last_active).getTime() : 0))

    const handleRowClick = (engineer: Engineer) => {
        setSelectedEngineer(engineer)
        setIsDrawerOpen(true)
    }

    // The summary table as shown (quoted cells, formula injection blocked)
    const exportSummary = () => {
        const csv = tableToCsv(
            ['Name', 'Email', 'Role', 'Points', 'Features done', 'Projects', 'Activity score', 'Last active'],
            filteredEngineers.map((e) => [
                e.full_name || e.email,
                e.email,
                e.role,
                e.points || 0,
                e.features_completed || 0,
                e.projects_created || 0,
                e.activity_score || 0,
                e.last_active || 'Never',
            ])
        )
        saveTextFile('\uFEFF' + csv, `skillforge-team-summary-${new Date().toISOString().slice(0, 10)}.csv`)
    }

    // Each engineer's contributions, built on the server for this manager's company only
    const [reportBusy, setReportBusy] = useState(false)
    const [reportError, setReportError] = useState<string | null>(null)
    const downloadReport = async () => {
        setReportBusy(true)
        setReportError(null)
        try {
            await downloadFile('/api/manager/report', 'skillforge-contributions.csv')
        } catch (e) {
            setReportError(e instanceof Error ? e.message : "The report couldn't be downloaded.")
        } finally {
            setReportBusy(false)
        }
    }

    return (
        <div className="flex min-h-screen bg-card pt-14 lg:pt-0">
            <Sidebar activeHref="/dashboard/manager" />

            <div className="flex flex-1 flex-col">
                <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
                    <div className="mx-auto max-w-6xl space-y-8">
                        {/* Header */}
                        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="space-y-1">
                                <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
                                    Your team
                                </h1>
                                <p className="text-sm text-muted-foreground">
                                    Who is active, what they are finishing, and who may need a nudge.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button onClick={downloadReport} disabled={reportBusy || isLoading || engineers.length === 0}>
                                    {reportBusy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />}
                                    {reportBusy ? "Preparing…" : "Download contributions"}
                                </Button>
                                <Button
                                    onClick={exportSummary}
                                    variant="outline"
                                    disabled={isLoading || filteredEngineers.length === 0}
                                >
                                    <Download className="h-4 w-4" aria-hidden="true" />
                                    Export summary
                                </Button>
                            </div>
                        </header>

                        {reportError && <InlineError message={reportError} onDismiss={() => setReportError(null)} />}

                        {/* Stats Section */}
                        <ManagerStatCards stats={stats} isLoading={isLoading} />

                        {/* Needs attention: no points earned in the last 14 days */}
                        {!isLoading && !loadError && engineers.length > 0 && (
                            inactiveEngineers.length > 0 ? (
                                <section aria-labelledby="attention-heading" className="rounded-xl border border-warning/30 bg-warning-soft p-4">
                                    <h2 id="attention-heading" className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                        <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                                        Needs attention: {inactiveEngineers.length} {inactiveEngineers.length === 1 ? "person has" : "people have"} not earned points in 14 days
                                    </h2>
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {inactiveEngineers.slice(0, 8).map((engineer) => (
                                            <button
                                                key={engineer.id}
                                                type="button"
                                                onClick={() => handleRowClick(engineer)}
                                                className="rounded-full border border-warning/30 bg-card px-3 py-1 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                            >
                                                {engineer.full_name || engineer.email}
                                                <span className="text-muted-foreground">
                                                    {" · "}
                                                    {engineer.last_active
                                                        ? formatDistanceToNow(new Date(engineer.last_active), { addSuffix: true })
                                                        : "never"}
                                                </span>
                                            </button>
                                        ))}
                                        {inactiveEngineers.length > 8 && (
                                            <span className="self-center text-xs text-muted-foreground">
                                                +{inactiveEngineers.length - 8} more (sort the table by Last active)
                                            </span>
                                        )}
                                    </div>
                                </section>
                            ) : (
                                <p className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">
                                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                    Everyone has earned points in the last 14 days.
                                </p>
                            )
                        )}

                        {/* Filters and Table Section */}
                        <div className="space-y-4">
                            <ManagerFilters
                                searchQuery={searchQuery}
                                onSearchChange={setSearchQuery}
                                roleFilter={roleFilter}
                                onRoleChange={setRoleFilter}
                                resultCount={filteredEngineers.length}
                            />

                            {isLoading ? (
                                <div className="space-y-4">
                                    {[...Array(5)].map((_, i) => (
                                        <div key={i} className="h-16 w-full animate-pulse rounded-lg bg-muted" />
                                    ))}
                                </div>
                            ) : loadError ? (
                                <ErrorState title="Couldn't load your team" message={loadError} onRetry={retryFetchTeam} />
                            ) : engineers.length === 0 ? (
                                <EmptyState
                                    icon={Users}
                                    title="No one from your company has joined yet"
                                    description="Engineers appear here after they sign up with their company email."
                                />
                            ) : filteredEngineers.length === 0 ? (
                                <EmptyState
                                    icon={SearchX}
                                    title="No engineers match your search"
                                    description="Try another name or role."
                                    action={
                                        <Button variant="outline" size="sm" onClick={() => { setSearchQuery(""); setRoleFilter("all") }}>
                                            Clear search
                                        </Button>
                                    }
                                />
                            ) : (
                                <EngineerTable
                                    engineers={filteredEngineers}
                                    onRowClick={handleRowClick}
                                />
                            )}
                        </div>
                    </div>
                </main>
            </div>

            <EngineerDrawer
                engineerId={selectedEngineer?.id || null}
                open={isDrawerOpen}
                onOpenChange={setIsDrawerOpen}
            />
        </div>
    )
}

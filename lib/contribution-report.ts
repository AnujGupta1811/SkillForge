// Builds the manager's "contributions per engineer" CSV. No database code here, so it can be tested on its own.
// Rows come from the points history (what each person earned, with dates) plus the work they have open now.

export type ReportInput = {
  engineers: { id: string; full_name: string | null; email: string; role: string }[]
  projects: { id: string; name: string; status: string | null }[]
  features: { id: string; title: string; project_id: string; status: string; assigned_to: string | null }[]
  contributions: { id: string; feature_id: string | null }[]
  pointEvents: {
    user_id: string
    event_type: string
    points: number
    metadata: Record<string, unknown> | null
    created_at: string
  }[]
}

export type ReportRow = {
  engineer: string
  email: string
  role: string
  activity: string
  project: string
  feature: string
  status: string
  date: string
  points: number
}

const ACTIVITY: Record<string, string> = {
  project_published: 'Published project',
  contribution_approved: 'Request approved',
  feature_completed: 'Completed feature',
}

const OPEN_WORK: Record<string, string> = { in_progress: 'In progress', in_review: 'In review' }

const capitalise = (text: string) => (text ? text[0].toUpperCase() + text.slice(1).replace(/_/g, ' ') : '')
const text = (value: unknown) => (typeof value === 'string' ? value : '')

export function buildContributionRows(input: ReportInput): ReportRow[] {
  const projects = new Map(input.projects.map((p) => [p.id, p]))
  const features = new Map(input.features.map((f) => [f.id, f]))
  const contributions = new Map(input.contributions.map((c) => [c.id, c]))
  const rowsByEngineer = new Map<string, ReportRow[]>(input.engineers.map((e) => [e.id, []]))

  const person = (id: string) => {
    const e = input.engineers.find((x) => x.id === id)!
    return { engineer: e.full_name || e.email, email: e.email, role: capitalise(e.role) }
  }

  // Earned contributions, from the points history. Only projects of this company are included.
  for (const event of input.pointEvents) {
    const rows = rowsByEngineer.get(event.user_id)
    if (!rows) continue
    const project = projects.get(text(event.metadata?.project_id))
    if (!project) continue

    let feature = ''
    let status = 'Done'
    if (event.event_type === 'feature_completed') {
      feature = features.get(text(event.metadata?.feature_id))?.title ?? '(feature removed)'
    } else if (event.event_type === 'contribution_approved') {
      const featureId = contributions.get(text(event.metadata?.contribution_id))?.feature_id
      feature = (featureId && features.get(featureId)?.title) || ''
      status = 'Approved'
    } else if (event.event_type === 'project_published') {
      status = capitalise(project.status ?? 'active')
    }

    rows.push({
      ...person(event.user_id),
      activity: ACTIVITY[event.event_type] ?? capitalise(event.event_type),
      project: project.name,
      feature,
      status,
      date: event.created_at.slice(0, 10),
      points: event.points,
    })
  }

  // Work in progress right now (no points yet, and no start date is recorded)
  for (const feature of input.features) {
    const rows = feature.assigned_to ? rowsByEngineer.get(feature.assigned_to) : undefined
    const status = OPEN_WORK[feature.status]
    const project = projects.get(feature.project_id)
    if (!rows || !status || !project) continue
    rows.push({ ...person(feature.assigned_to!), activity: 'Working on feature', project: project.name, feature: feature.title, status, date: '', points: 0 })
  }

  // One block per engineer (A to Z): open work first, then newest first. Nobody is left out.
  return [...input.engineers]
    .sort((a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email))
    .flatMap((e) => {
      const rows = rowsByEngineer.get(e.id)!
      if (rows.length === 0) {
        return [{ ...person(e.id), activity: 'No contributions yet', project: '', feature: '', status: '', date: '', points: 0 }]
      }
      return rows.sort((a, b) => (a.date === b.date ? 0 : a.date === '' ? -1 : b.date === '' ? 1 : b.date.localeCompare(a.date)))
    })
}

const HEADER = ['Engineer', 'Email', 'Role', 'Activity', 'Project', 'Feature', 'Status', 'Date', 'Points']

// One CSV cell. Text that starts like a formula (= + - @, tab, carriage return) gets a leading
// apostrophe so spreadsheet apps show it as text instead of running it (CSV/formula injection).
export function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  let cell = value
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`
  return /[",\r\n]/.test(cell) || cell !== cell.trim() ? `"${cell.replace(/"/g, '""')}"` : cell
}

export function toCsv(rows: ReportRow[]): string {
  const lines = rows.map((r) => [r.engineer, r.email, r.role, r.activity, r.project, r.feature, r.status, r.date, r.points].map(csvCell).join(','))
  return [HEADER.join(','), ...lines].join('\r\n') + '\r\n'
}

// General-purpose: any table of cells to CSV with the same protections (used for the team summary export)
export function tableToCsv(header: string[], rows: (string | number)[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

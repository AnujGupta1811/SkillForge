// In-memory stand-in for lib/supabase/server, used by the route tests.
// It runs the query-builder calls the API routes make (select / insert / update / delete with
// eq, neq, in, is, order, limit, single, maybeSingle, and rpc) against plain arrays.
// Row level security is not modelled: these tests check the routes' own permission checks.
// The database rules are checked separately against a copy of the real schema.
import { randomUUID } from 'node:crypto'

export type Row = Record<string, unknown>
type Result = { data: unknown; error: { message: string; code?: string } | null }

export const db = {
  tables: {} as Record<string, Row[]>,
  currentUserId: null as string | null,
  rpcCalls: [] as { fn: string; args: Row }[],
  failInsertInto: new Set<string>(),
  // Runs once, just before the next update, to imitate another request changing the row first
  beforeUpdate: null as null | ((table: string) => void),
}

export function resetDb(tables: Record<string, Row[]>, currentUserId: string | null = null) {
  db.tables = structuredClone(tables)
  db.currentUserId = currentUserId
  db.rpcCalls = []
  db.failInsertInto = new Set()
  db.beforeUpdate = null
}

export function rows(table: string): Row[] {
  db.tables[table] ??= []
  return db.tables[table]
}

export function find(table: string, id: string): Row | undefined {
  return rows(table).find((row) => row.id === id)
}

const DEFAULTS: Record<string, Row> = {
  contributions: { status: 'pending' },
  features: { status: 'todo', assigned_to: null, review_notes: null, review_comments: null },
  projects: { status: 'active' },
}

class Query implements PromiseLike<Result> {
  private table: string
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select'
  private filters: ((row: Row) => boolean)[] = []
  private payload: Row | Row[] | null = null
  private mode: 'many' | 'single' | 'maybeSingle' = 'many'
  private sortBy: { column: string; ascending: boolean } | null = null
  private max: number | null = null

  constructor(table: string) {
    this.table = table
  }

  // Column lists and joins are ignored: whole rows come back
  select() {
    return this
  }
  insert(values: Row | Row[]) {
    this.op = 'insert'
    this.payload = values
    return this
  }
  update(values: Row) {
    this.op = 'update'
    this.payload = values
    return this
  }
  delete() {
    this.op = 'delete'
    return this
  }
  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value)
    return this
  }
  neq(column: string, value: unknown) {
    this.filters.push((row) => row[column] !== value)
    return this
  }
  in(column: string, values: unknown[]) {
    this.filters.push((row) => values.includes(row[column]))
    return this
  }
  is(column: string, value: null) {
    this.filters.push((row) => (row[column] ?? null) === value)
    return this
  }
  order(column: string, options?: { ascending?: boolean }) {
    this.sortBy = { column, ascending: options?.ascending ?? true }
    return this
  }
  limit(count: number) {
    this.max = count
    return this
  }
  single() {
    this.mode = 'single'
    return this
  }
  maybeSingle() {
    this.mode = 'maybeSingle'
    return this
  }

  // Runs on a later tick, like a network call, so overlapping requests can interleave
  then<A = Result, B = never>(
    onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): PromiseLike<A | B> {
    return Promise.resolve().then(() => this.run()).then(onFulfilled, onRejected)
  }

  private run(): Result {
    const table = rows(this.table)
    const matching = () => table.filter((row) => this.filters.every((keep) => keep(row)))
    let data: Row[]

    if (this.op === 'insert') {
      if (db.failInsertInto.has(this.table)) {
        return { data: null, error: { message: `insert into ${this.table} failed (test)` } }
      }
      const list = Array.isArray(this.payload) ? this.payload : [this.payload as Row]
      data = list.map((values) => ({ id: randomUUID(), created_at: new Date().toISOString(), ...DEFAULTS[this.table], ...values }))
      table.push(...data)
    } else if (this.op === 'update') {
      const hook = db.beforeUpdate
      db.beforeUpdate = null
      hook?.(this.table)
      data = matching()
      for (const row of data) Object.assign(row, this.payload)
    } else if (this.op === 'delete') {
      const removed = matching()
      db.tables[this.table] = table.filter((row) => !removed.includes(row))
      data = removed
    } else {
      data = matching()
    }

    if (this.sortBy) {
      const { column, ascending } = this.sortBy
      data = [...data].sort((a, b) => (String(a[column]) < String(b[column]) ? -1 : 1) * (ascending ? 1 : -1))
    }
    if (this.max !== null) data = data.slice(0, this.max)

    const copies = data.map((row) => ({ ...row }))
    if (this.mode === 'many') return { data: copies, error: null }
    if (copies.length === 1) return { data: copies[0], error: null }
    if (copies.length === 0 && this.mode === 'maybeSingle') return { data: null, error: null }
    return { data: null, error: { code: 'PGRST116', message: `expected one row, got ${copies.length}` } }
  }
}

// Same once-per-achievement rule as the award_points database function
const ACHIEVEMENT_KEY: Record<string, string> = {
  feature_completed: 'feature_id',
  contribution_approved: 'contribution_id',
  project_published: 'project_id',
}

async function rpc(fn: string, args: Row): Promise<Result> {
  db.rpcCalls.push({ fn, args })

  // The older function the app used before award_points (adds points with no once-only check)
  if (fn === 'increment_points') {
    const user = find('users', args.user_id as string)
    if (user) user.points = (user.points as number) + (args.amount as number)
    return { data: null, error: null }
  }
  if (fn !== 'award_points') return { data: null, error: { message: `unknown function ${fn}` } }

  const eventType = args.p_event_type as string
  const metadata = args.p_metadata as Record<string, string>
  const key = ACHIEVEMENT_KEY[eventType]
  const events = rows('point_events')
  const alreadyGiven = events.some(
    (event) => event.event_type === eventType && (event.metadata as Record<string, string>)[key] === metadata[key]
  )
  if (alreadyGiven) return { data: false, error: null }

  events.push({ id: randomUUID(), user_id: args.p_user_id, event_type: eventType, points: args.p_amount, metadata })
  const user = find('users', args.p_user_id as string)
  if (user) user.points = (user.points as number) + (args.p_amount as number)
  return { data: true, error: null }
}

function client() {
  return {
    from: (table: string) => new Query(table),
    rpc,
    auth: {
      getUser: async () => {
        const user = db.currentUserId ? find('users', db.currentUserId) : undefined
        return { data: { user: user ? { id: user.id as string, email: user.email as string } : null }, error: null }
      },
      exchangeCodeForSession: async () => ({ error: null }),
      verifyOtp: async () => ({ error: null }),
    },
  }
}

export const createClient = async () => client()
export const createAdminClient = () => client()

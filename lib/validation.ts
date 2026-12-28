// Input checks for API routes. Each parser returns the cleaned value, or a message for a 400 response.
import { FEATURE_STATUSES, type FeatureStatus } from '@/lib/feature-rules'

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error })

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Trimmed text up to `max` characters ('' allowed); null if not text or too long
function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length <= max ? trimmed : null
}

// List of short texts: trims, drops blanks and repeats; null if anything is invalid
function cleanTextList(value: unknown, maxItems: number, maxLength: number): string[] | null {
  if (!Array.isArray(value) || value.length > maxItems) return null
  const items: string[] = []
  for (const item of value) {
    const text = cleanText(item, maxLength)
    if (text === null) return null
    if (text && !items.includes(text)) items.push(text)
  }
  return items
}

// ── Publish project ───────────────────────────────────────────────────────────

export type PublishProjectInput = {
  name: string
  pitch: string
  tech_stack: string[]
  features: { title: string; description: string }[]
  problem_id: string | null
}

export function parsePublishProject(body: unknown): Parsed<PublishProjectInput> {
  if (!isRecord(body)) return fail('Request body must be a JSON object')

  const name = cleanText(body.name, 100)
  if (!name) return fail('Project name is required (up to 100 characters)')

  const pitch = cleanText(body.pitch, 500)
  if (!pitch) return fail('Pitch is required (up to 500 characters)')

  const tech_stack = cleanTextList(body.tech_stack ?? [], 20, 50)
  if (!tech_stack) return fail('Tech stack must be a list of up to 20 items, each up to 50 characters')

  if (!Array.isArray(body.features) || body.features.length === 0 || body.features.length > 20) {
    return fail('A project needs between 1 and 20 features')
  }
  const features: PublishProjectInput['features'] = []
  for (const [index, feature] of body.features.entries()) {
    const title = isRecord(feature) ? cleanText(feature.title, 150) : null
    if (!title) return fail(`Feature ${index + 1} needs a title (up to 150 characters)`)
    const description = cleanText((feature as Record<string, unknown>).description ?? '', 2000)
    if (description === null) return fail(`Feature ${index + 1} description must be text up to 2000 characters`)
    features.push({ title, description })
  }

  const problem_id = body.problem_id ?? null
  if (problem_id !== null && !isUuid(problem_id)) return fail('problem_id must be a valid id')

  return { ok: true, value: { name, pitch, tech_stack, features, problem_id } }
}

// ── Feature update ────────────────────────────────────────────────────────────

export type FeatureUpdateInput = {
  status?: FeatureStatus
  assigned_to?: string
  review_notes?: string | null
  review_comments?: string | null
}

export function parseFeatureUpdate(body: unknown): Parsed<FeatureUpdateInput> {
  if (!isRecord(body)) return fail('Request body must be a JSON object')
  const value: FeatureUpdateInput = {}

  if (body.status !== undefined) {
    if (!FEATURE_STATUSES.includes(body.status as FeatureStatus)) {
      return fail(`status must be one of: ${FEATURE_STATUSES.join(', ')}`)
    }
    value.status = body.status as FeatureStatus
  }

  if (body.assigned_to !== undefined) {
    if (!isUuid(body.assigned_to)) return fail('assigned_to must be a valid user id')
    value.assigned_to = body.assigned_to
  }

  for (const field of ['review_notes', 'review_comments'] as const) {
    if (body[field] === undefined) continue
    if (body[field] === null) {
      value[field] = null
      continue
    }
    const text = cleanText(body[field], 5000)
    if (text === null) return fail(`${field} must be text up to 5000 characters`)
    value[field] = text || null
  }

  if (Object.keys(value).length === 0) return fail('Nothing to update')
  return { ok: true, value }
}

// ── Contribution request ──────────────────────────────────────────────────────

export function parseContributionRequest(body: unknown): Parsed<{ project_id: string; feature_ids: string[] }> {
  if (!isRecord(body)) return fail('Request body must be a JSON object')
  if (!isUuid(body.project_id)) return fail('project_id must be a valid id')

  const raw = body.feature_ids ?? (body.feature_id !== undefined ? [body.feature_id] : undefined)
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20 || !raw.every(isUuid)) {
    return fail('Choose between 1 and 20 features')
  }
  return { ok: true, value: { project_id: body.project_id, feature_ids: [...new Set(raw)] } }
}

// ── AI requests ───────────────────────────────────────────────────────────────

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const
export const PROBLEM_SOURCES = ['github', 'hackernews', 'stackoverflow'] as const

export type ProblemSearchInput = {
  skill: string
  subtopics: string[]
  difficulty: (typeof DIFFICULTIES)[number]
  sources: (typeof PROBLEM_SOURCES)[number][]
}

export function parseProblemSearch(body: unknown): Parsed<ProblemSearchInput> {
  if (!isRecord(body)) return fail('Request body must be a JSON object')

  const skill = cleanText(body.skill, 100)
  if (!skill) return fail('Skill is required (up to 100 characters)')

  const subtopics = cleanTextList(body.subtopics ?? [], 5, 100)
  if (!subtopics) return fail('Subtopics must be a list of up to 5 items, each up to 100 characters')

  const difficulty = typeof body.difficulty === 'string' ? body.difficulty.toLowerCase() : ''
  if (!DIFFICULTIES.includes(difficulty as ProblemSearchInput['difficulty'])) {
    return fail(`difficulty must be one of: ${DIFFICULTIES.join(', ')}`)
  }

  const sources = cleanTextList(body.sources, PROBLEM_SOURCES.length, 20)
  if (!sources || sources.length === 0 || !sources.every((s) => PROBLEM_SOURCES.includes(s as ProblemSearchInput['sources'][number]))) {
    return fail(`Choose at least one source: ${PROBLEM_SOURCES.join(', ')}`)
  }

  return {
    ok: true,
    value: {
      skill,
      subtopics,
      difficulty: difficulty as ProblemSearchInput['difficulty'],
      sources: sources as ProblemSearchInput['sources'],
    },
  }
}

export type GenerateProjectInput = {
  problem: { title: string; description: string; source: string; tags: string[] }
  skill: string
  difficulty: string
}

export function parseGenerateProject(body: unknown): Parsed<GenerateProjectInput> {
  if (!isRecord(body) || !isRecord(body.problem)) return fail('A problem is required')

  const title = cleanText(body.problem.title, 300)
  if (!title) return fail('Problem title is required (up to 300 characters)')
  const description = cleanText(body.problem.description ?? '', 5000)
  const source = cleanText(body.problem.source ?? '', 100)
  const tags = cleanTextList(body.problem.tags ?? [], 20, 50)
  if (description === null || source === null || tags === null) return fail('Problem details are too long or not text')

  // Skill and difficulty come from the search page and may be missing if the session was cleared
  const skill = cleanText(body.skill ?? '', 100)
  const difficulty = typeof body.difficulty === 'string' ? body.difficulty.toLowerCase() : ''
  if (skill === null) return fail('Skill must be text up to 100 characters')
  if (difficulty && !DIFFICULTIES.includes(difficulty as (typeof DIFFICULTIES)[number])) {
    return fail(`difficulty must be one of: ${DIFFICULTIES.join(', ')}`)
  }

  return { ok: true, value: { problem: { title, description, source, tags }, skill, difficulty } }
}

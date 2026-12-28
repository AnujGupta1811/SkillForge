// Rules for moving features across the board and deciding contribution requests.
// Kept free of database code so they can be tested on their own.

export const FEATURE_STATUSES = ['todo', 'in_progress', 'in_review', 'done'] as const
export type FeatureStatus = (typeof FEATURE_STATUSES)[number]

export const POINTS = {
  projectPublished: 50,
  featureCompleted: 20,
  contributionApproved: 10,
} as const

type Role = { isLead: boolean; isAssignee: boolean }
type MoveCheck = { ok: true } | { ok: false; status: 403 | 409; error: string }

// Every status change the app allows, and who may make it. Anything else is refused.
const ALLOWED_MOVES: { from: FeatureStatus; to: FeatureStatus; by: 'lead' | 'assignee' }[] = [
  { from: 'todo', to: 'in_progress', by: 'lead' }, // lead starts a feature themselves
  { from: 'in_progress', to: 'in_review', by: 'assignee' }, // whoever is doing the work submits it
  { from: 'in_review', to: 'in_progress', by: 'lead' }, // lead asks for changes
  { from: 'in_review', to: 'done', by: 'lead' }, // only the lead approves "done"; points are given here
]

export function checkFeatureMove(from: string, to: string, role: Role): MoveCheck {
  const move = ALLOWED_MOVES.find((m) => m.from === from && m.to === to)
  if (!move) {
    return { ok: false, status: 409, error: `A feature can't move from "${from}" to "${to}"` }
  }
  const allowed = move.by === 'lead' ? role.isLead : role.isAssignee
  if (!allowed) {
    const who = move.by === 'lead' ? 'the project lead' : 'the person assigned to it'
    return { ok: false, status: 403, error: `Only ${who} can move this feature to "${to}"` }
  }
  return { ok: true }
}

// A contribution request is decided once; approving it again used to add points again
export function canDecideContribution(status: string): boolean {
  return status === 'pending'
}

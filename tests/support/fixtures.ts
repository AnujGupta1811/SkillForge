// A small company used by the route tests: one project lead, two engineers, a manager,
// and someone from another company.
import type { NextRequest } from 'next/server'
import type { Row } from './fake-supabase'

export const ID = {
  lena: '00000000-0000-0000-0000-0000000000a1', // project lead, acme.test
  eve: '00000000-0000-0000-0000-0000000000a2', // engineer, acme.test
  sam: '00000000-0000-0000-0000-0000000000a3', // engineer, acme.test
  max: '00000000-0000-0000-0000-0000000000a4', // manager, acme.test
  olga: '00000000-0000-0000-0000-0000000000b1', // engineer, other.test

  acmeProject: '10000000-0000-0000-0000-000000000001',
  otherProject: '10000000-0000-0000-0000-000000000002',

  inReview: '20000000-0000-0000-0000-000000000001', // assigned to Eve, waiting for the lead
  inProgress: '20000000-0000-0000-0000-000000000002', // assigned to Eve
  todo: '20000000-0000-0000-0000-000000000003', // free; Sam and Eve both asked for it
  todo2: '20000000-0000-0000-0000-000000000004', // free
  todo3: '20000000-0000-0000-0000-000000000005', // free
  otherTodo: '20000000-0000-0000-0000-000000000006', // free, in the other company's project

  samRequest: '30000000-0000-0000-0000-000000000001',
  eveRequest: '30000000-0000-0000-0000-000000000002',
}

const user = (id: string, name: string, email: string, role = 'engineer'): Row => ({
  id,
  full_name: name,
  email,
  role,
  company_domain: email.split('@')[1],
  points: 0,
  email_verified_at: null,
  anthropic_api_key: null,
  gemini_api_key: null,
  preferred_ai_provider: 'anthropic',
})

const feature = (id: string, projectId: string, title: string, status: string, assignedTo: string | null): Row => ({
  id,
  project_id: projectId,
  title,
  description: '',
  status,
  assigned_to: assignedTo,
  review_notes: null,
  review_comments: null,
})

export function company(): Record<string, Row[]> {
  return {
    users: [
      user(ID.lena, 'Lena', 'lena@acme.test'),
      user(ID.eve, 'Eve', 'eve@acme.test'),
      user(ID.sam, 'Sam', 'sam@acme.test'),
      user(ID.max, 'Max', 'max@acme.test', 'manager'),
      user(ID.olga, 'Olga', 'olga@other.test'),
    ],
    projects: [
      { id: ID.acmeProject, name: 'Bug Triage Bot', created_by: ID.lena, company_domain: 'acme.test', status: 'active' },
      { id: ID.otherProject, name: 'Other Co Project', created_by: ID.olga, company_domain: 'other.test', status: 'active' },
    ],
    features: [
      feature(ID.inReview, ID.acmeProject, 'Webhook intake', 'in_review', ID.eve),
      feature(ID.inProgress, ID.acmeProject, 'Label rules', 'in_progress', ID.eve),
      feature(ID.todo, ID.acmeProject, 'Dashboard', 'todo', null),
      feature(ID.todo2, ID.acmeProject, 'Slack alerts', 'todo', null),
      feature(ID.todo3, ID.acmeProject, 'Weekly report', 'todo', null),
      feature(ID.otherTodo, ID.otherProject, 'Other feature', 'todo', null),
    ],
    contributions: [
      { id: ID.samRequest, project_id: ID.acmeProject, feature_id: ID.todo, user_id: ID.sam, status: 'pending' },
      { id: ID.eveRequest, project_id: ID.acmeProject, feature_id: ID.todo, user_id: ID.eve, status: 'pending' },
    ],
    point_events: [],
    email_verifications: [],
  }
}

// Route handlers accept a standard Request at runtime; the cast only satisfies their NextRequest type
export function request(method: string, url: string, body?: unknown): NextRequest {
  return new Request(`http://localhost:3000${url}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }) as unknown as NextRequest
}

export function routeParams(id: string) {
  return { params: Promise.resolve({ id }) }
}

import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { GET, POST } from '@/app/api/contributions/route'
import { PATCH } from '@/app/api/contributions/[id]/route'
import { db, find, resetDb, rows } from '../support/fake-supabase'
import { sentEmails } from '../support/fake-email'
import { company, ID, request, routeParams } from '../support/fixtures'

const ask = (projectId: string, featureIds: string[]) =>
  POST(request('POST', '/api/contributions', { project_id: projectId, feature_ids: featureIds }))

const decide = (contributionId: string, action: 'approve' | 'reject') =>
  PATCH(request('PATCH', `/api/contributions/${contributionId}`, { action }), routeParams(contributionId))

const pointsOf = (userId: string) => find('users', userId)?.points

describe('POST /api/contributions: asking to work on features', () => {
  beforeEach(() => {
    resetDb(company())
    sentEmails.length = 0
  })

  it('saves a request for every chosen feature and emails the lead once', async () => {
    db.currentUserId = ID.sam
    const res = await ask(ID.acmeProject, [ID.todo2, ID.todo3])
    assert.equal(res.status, 200)
    const mine = rows('contributions').filter((c) => c.user_id === ID.sam && c.status === 'pending')
    assert.deepEqual(mine.map((c) => c.feature_id).sort(), [ID.todo, ID.todo2, ID.todo3].sort())
    assert.equal(sentEmails.length, 1)
    assert.equal(sentEmails[0].to, 'lena@acme.test')
  })

  it('saves nothing when one of the features is already taken', async () => {
    db.currentUserId = ID.sam
    const before = rows('contributions').length
    const res = await ask(ID.acmeProject, [ID.todo2, ID.inProgress])
    assert.equal(res.status, 409)
    assert.equal(rows('contributions').length, before)
  })

  it('refuses a project from another company', async () => {
    db.currentUserId = ID.sam
    const res = await ask(ID.otherProject, [ID.otherTodo])
    assert.equal(res.status, 403)
  })

  it('refuses a feature that belongs to a different project', async () => {
    db.currentUserId = ID.sam
    const res = await ask(ID.acmeProject, [ID.otherTodo])
    assert.equal(res.status, 404)
  })

  it('does not let the lead request their own project (they could approve points for themselves)', async () => {
    db.currentUserId = ID.lena
    const res = await ask(ID.acmeProject, [ID.todo2])
    assert.equal(res.status, 400)
  })
})

describe('PATCH /api/contributions/[id]: approving and declining', () => {
  beforeEach(() => resetDb(company()))

  it('lets the lead approve once: the requester gets the feature and 10 points', async () => {
    db.currentUserId = ID.lena
    const res = await decide(ID.samRequest, 'approve')
    assert.equal(res.status, 200)
    assert.equal(find('contributions', ID.samRequest)?.status, 'approved')
    assert.equal(find('features', ID.todo)?.assigned_to, ID.sam)
    assert.equal(find('features', ID.todo)?.status, 'in_progress')
    assert.equal(pointsOf(ID.sam), 10)
  })

  it('gives no extra points when the same request is approved again', async () => {
    db.currentUserId = ID.lena
    await decide(ID.samRequest, 'approve')
    const again = await decide(ID.samRequest, 'approve')
    assert.equal(again.status, 409)
    assert.equal(pointsOf(ID.sam), 10)
    assert.equal(rows('point_events').length, 1)
  })

  it('refuses a second request for a feature that is already assigned, with no points', async () => {
    db.currentUserId = ID.lena
    await decide(ID.samRequest, 'approve')
    const second = await decide(ID.eveRequest, 'approve')
    assert.equal(second.status, 409)
    assert.equal(find('contributions', ID.eveRequest)?.status, 'pending')
    assert.equal(find('features', ID.todo)?.assigned_to, ID.sam)
    assert.equal(pointsOf(ID.eve), 0)
  })

  it('does not let a declined request be approved later', async () => {
    db.currentUserId = ID.lena
    assert.equal((await decide(ID.eveRequest, 'reject')).status, 200)
    assert.equal((await decide(ID.eveRequest, 'approve')).status, 409)
    assert.equal(pointsOf(ID.eve), 0)
  })

  it('only lets the project lead decide', async () => {
    db.currentUserId = ID.sam
    const res = await decide(ID.samRequest, 'approve')
    assert.equal(res.status, 403)
    assert.equal(find('contributions', ID.samRequest)?.status, 'pending')
    assert.equal(pointsOf(ID.sam), 0)
  })
})

describe('GET /api/contributions: who sees pending requests', () => {
  beforeEach(() => resetDb(company()))

  const list = async () => {
    const res = await GET(request('GET', `/api/contributions?project_id=${ID.acmeProject}`))
    const body = (await res.json()) as { contributions: { user: { id: string } }[] }
    return body.contributions.map((c) => c.user.id).sort()
  }

  it('shows the lead every pending request', async () => {
    db.currentUserId = ID.lena
    assert.deepEqual(await list(), [ID.eve, ID.sam].sort())
  })

  it('shows anyone else only their own requests', async () => {
    db.currentUserId = ID.sam
    assert.deepEqual(await list(), [ID.sam])
  })
})

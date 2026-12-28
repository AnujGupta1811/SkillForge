import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { PATCH } from '@/app/api/features/[id]/route'
import { db, find, resetDb, rows } from '../support/fake-supabase'
import { company, ID, request, routeParams } from '../support/fixtures'

const patch = (featureId: string, body: unknown) =>
  PATCH(request('PATCH', `/api/features/${featureId}`, body), routeParams(featureId))

const pointsOf = (userId: string) => find('users', userId)?.points

describe('PATCH /api/features/[id]: who can move a feature, and points', () => {
  beforeEach(() => resetDb(company()))

  it('refuses a logged-out request', async () => {
    const res = await patch(ID.inReview, { status: 'done' })
    assert.equal(res.status, 401)
  })

  it('does not let the assignee mark their own feature done', async () => {
    db.currentUserId = ID.eve
    const res = await patch(ID.inReview, { status: 'done' })
    assert.equal(res.status, 403)
    assert.equal(find('features', ID.inReview)?.status, 'in_review')
    assert.equal(pointsOf(ID.eve), 0)
    assert.equal(db.rpcCalls.length, 0)
  })

  it('does not let anyone skip review (in progress → done)', async () => {
    db.currentUserId = ID.lena
    const res = await patch(ID.inProgress, { status: 'done' })
    assert.equal(res.status, 409)
    assert.equal(find('features', ID.inProgress)?.status, 'in_progress')
  })

  it('lets the lead approve done once, giving the assignee 20 points', async () => {
    db.currentUserId = ID.lena
    const res = await patch(ID.inReview, { status: 'done' })
    assert.equal(res.status, 200)
    assert.equal(find('features', ID.inReview)?.status, 'done')
    assert.equal(pointsOf(ID.eve), 20)
    assert.equal(rows('point_events').length, 1)
  })

  it('gives no extra points when "done" is sent again', async () => {
    db.currentUserId = ID.lena
    await patch(ID.inReview, { status: 'done' })
    const again = await patch(ID.inReview, { status: 'done' })
    assert.equal(again.status, 409)
    assert.equal(pointsOf(ID.eve), 20)
    assert.equal(rows('point_events').length, 1)
  })

  it('gives points once when two approvals arrive at the same time', async () => {
    db.currentUserId = ID.lena
    const results = await Promise.all([patch(ID.inReview, { status: 'done' }), patch(ID.inReview, { status: 'done' })])
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
    assert.equal(pointsOf(ID.eve), 20)
  })

  it('saves nothing if someone else changed the feature after it was read', async () => {
    db.currentUserId = ID.lena
    db.beforeUpdate = () => {
      const row = find('features', ID.inReview)
      if (row) row.status = 'in_progress' // e.g. changes were requested in another tab
    }
    const res = await patch(ID.inReview, { status: 'done' })
    assert.equal(res.status, 409)
    assert.equal(find('features', ID.inReview)?.status, 'in_progress')
    assert.equal(pointsOf(ID.eve), 0)
  })

  it('lets the assignee submit for review', async () => {
    db.currentUserId = ID.eve
    const res = await patch(ID.inProgress, { status: 'in_review', review_notes: 'Ready' })
    assert.equal(res.status, 200)
    assert.equal(find('features', ID.inProgress)?.status, 'in_review')
  })

  it('does not let the assignee reassign the feature or write review comments', async () => {
    db.currentUserId = ID.eve
    assert.equal((await patch(ID.inProgress, { assigned_to: ID.sam })).status, 403)
    assert.equal((await patch(ID.inProgress, { review_comments: 'Looks good to me' })).status, 403)
    assert.equal(find('features', ID.inProgress)?.assigned_to, ID.eve)
  })

  it('does not let the lead reassign work that has already started', async () => {
    db.currentUserId = ID.lena
    const res = await patch(ID.inReview, { assigned_to: ID.lena })
    assert.equal(res.status, 409)
    assert.equal(find('features', ID.inReview)?.assigned_to, ID.eve)
  })

  it('does not let the lead assign someone from another company', async () => {
    db.currentUserId = ID.lena
    const res = await patch(ID.todo2, { status: 'in_progress', assigned_to: ID.olga })
    assert.equal(res.status, 400)
    assert.equal(find('features', ID.todo2)?.assigned_to, null)
  })

  it('lets the lead start a free feature by assigning themselves', async () => {
    db.currentUserId = ID.lena
    const res = await patch(ID.todo2, { status: 'in_progress', assigned_to: ID.lena })
    assert.equal(res.status, 200)
    assert.equal(find('features', ID.todo2)?.assigned_to, ID.lena)
  })

  it('does not let someone outside the feature change it', async () => {
    db.currentUserId = ID.sam
    const res = await patch(ID.inProgress, { status: 'in_review' })
    assert.equal(res.status, 403)
  })

  it('refuses unknown statuses and made-up ids', async () => {
    db.currentUserId = ID.lena
    assert.equal((await patch(ID.inReview, { status: 'shipped' })).status, 400)
    assert.equal((await patch('not-an-id', { status: 'done' })).status, 404)
  })
})

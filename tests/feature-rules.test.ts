import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { canDecideContribution, checkFeatureMove } from '@/lib/feature-rules'

const LEAD = { isLead: true, isAssignee: false }
const ASSIGNEE = { isLead: false, isAssignee: true }
const LEAD_ON_OWN_FEATURE = { isLead: true, isAssignee: true }

describe('checkFeatureMove: which board moves are allowed, and for whom', () => {
  it('lets the assignee submit for review', () => {
    assert.deepEqual(checkFeatureMove('in_progress', 'in_review', ASSIGNEE), { ok: true })
  })

  it('only lets the lead approve "done", and only from review', () => {
    assert.equal(checkFeatureMove('in_review', 'done', LEAD).ok, true)
    assert.equal(checkFeatureMove('in_review', 'done', ASSIGNEE).ok, false)
    assert.equal(checkFeatureMove('in_progress', 'done', LEAD).ok, false)
  })

  it('answers 403 for the wrong person and 409 for a move that does not exist', () => {
    const wrongPerson = checkFeatureMove('in_review', 'done', ASSIGNEE)
    const noSuchMove = checkFeatureMove('in_progress', 'done', LEAD)
    assert.equal(wrongPerson.ok === false && wrongPerson.status, 403)
    assert.equal(noSuchMove.ok === false && noSuchMove.status, 409)
  })

  it('treats "done" as final, so its points cannot be earned twice', () => {
    for (const to of ['todo', 'in_progress', 'in_review', 'done']) {
      assert.equal(checkFeatureMove('done', to, LEAD_ON_OWN_FEATURE).ok, false, `done → ${to}`)
    }
  })

  it('lets only the lead request changes or start a feature', () => {
    assert.equal(checkFeatureMove('in_review', 'in_progress', LEAD).ok, true)
    assert.equal(checkFeatureMove('in_review', 'in_progress', ASSIGNEE).ok, false)
    assert.equal(checkFeatureMove('todo', 'in_progress', LEAD).ok, true)
    assert.equal(checkFeatureMove('todo', 'in_progress', ASSIGNEE).ok, false)
  })

  it('does not let a lead submit work assigned to someone else', () => {
    assert.equal(checkFeatureMove('in_progress', 'in_review', LEAD).ok, false)
  })

  it('lets a lead working on their own feature submit it and then approve it', () => {
    assert.equal(checkFeatureMove('in_progress', 'in_review', LEAD_ON_OWN_FEATURE).ok, true)
    assert.equal(checkFeatureMove('in_review', 'done', LEAD_ON_OWN_FEATURE).ok, true)
  })
})

describe('canDecideContribution: a request is decided once', () => {
  it('allows deciding a pending request only', () => {
    assert.equal(canDecideContribution('pending'), true)
    assert.equal(canDecideContribution('approved'), false)
    assert.equal(canDecideContribution('rejected'), false)
  })
})

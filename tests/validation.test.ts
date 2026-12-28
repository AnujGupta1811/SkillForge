import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  parseContributionRequest,
  parseFeatureUpdate,
  parseGenerateProject,
  parseProblemSearch,
  parsePublishProject,
} from '@/lib/validation'

const ID_A = '11111111-1111-4111-8111-111111111111'
const ID_B = '22222222-2222-4222-8222-222222222222'

describe('parsePublishProject', () => {
  const good = {
    name: '  Bug Triage Bot ',
    pitch: 'Sorts issues.',
    tech_stack: ['Node.js', ' Node.js ', '', 'Postgres'],
    features: [{ id: 'f1', type: 'Backend', title: ' Webhook intake ', description: 'Receive events' }, { title: 'Dashboard' }],
    problem_id: null,
  }

  it('accepts a valid project and tidies it', () => {
    const result = parsePublishProject(good)
    assert.ok(result.ok)
    assert.equal(result.value.name, 'Bug Triage Bot')
    assert.deepEqual(result.value.tech_stack, ['Node.js', 'Postgres'])
    assert.deepEqual(result.value.features, [
      { title: 'Webhook intake', description: 'Receive events' },
      { title: 'Dashboard', description: '' },
    ])
  })

  it('refuses missing, empty or too many features', () => {
    assert.equal(parsePublishProject({ ...good, features: undefined }).ok, false)
    assert.equal(parsePublishProject({ ...good, features: [] }).ok, false)
    assert.equal(parsePublishProject({ ...good, features: Array(21).fill({ title: 'x' }) }).ok, false)
  })

  it('names the feature that has no title', () => {
    const result = parsePublishProject({ ...good, features: [{ title: 'ok' }, { title: '  ' }] })
    assert.equal(result.ok === false && result.error, 'Feature 2 needs a title (up to 150 characters)')
  })

  it('refuses a missing or overlong name, a bad tech list, a made-up problem id and a non-object body', () => {
    assert.equal(parsePublishProject({ ...good, name: '' }).ok, false)
    assert.equal(parsePublishProject({ ...good, name: 'a'.repeat(101) }).ok, false)
    assert.equal(parsePublishProject({ ...good, tech_stack: ['ok', 42] }).ok, false)
    assert.equal(parsePublishProject({ ...good, problem_id: 'p1' }).ok, false)
    assert.equal(parsePublishProject(null).ok, false)
    assert.equal(parsePublishProject([]).ok, false)
  })
})

describe('parseFeatureUpdate', () => {
  it('refuses unknown statuses, bad user ids, long comments and empty updates', () => {
    assert.equal(parseFeatureUpdate({ status: 'shipped' }).ok, false)
    assert.equal(parseFeatureUpdate({ assigned_to: 'bob' }).ok, false)
    assert.equal(parseFeatureUpdate({ review_comments: 'a'.repeat(5001) }).ok, false)
    assert.equal(parseFeatureUpdate({}).ok, false)
  })

  it('stores blank review notes as empty', () => {
    const result = parseFeatureUpdate({ status: 'in_review', review_notes: '   ' })
    assert.ok(result.ok)
    assert.equal(result.value.review_notes, null)
  })
})

describe('parseContributionRequest', () => {
  it('accepts one or several features and removes repeats', () => {
    const single = parseContributionRequest({ project_id: ID_A, feature_id: ID_B })
    const several = parseContributionRequest({ project_id: ID_A, feature_ids: [ID_B, ID_B] })
    assert.ok(single.ok && several.ok)
    assert.deepEqual(several.value.feature_ids, [ID_B])
  })

  it('refuses bad ids and a missing project', () => {
    assert.equal(parseContributionRequest({ project_id: ID_A, feature_ids: ['x'] }).ok, false)
    assert.equal(parseContributionRequest({ feature_ids: [ID_B] }).ok, false)
  })
})

describe('AI request input', () => {
  it('problem search: accepts "Intermediate", refuses missing or unknown sources', () => {
    const result = parseProblemSearch({ skill: 'React', difficulty: 'Intermediate', sources: ['github'] })
    assert.ok(result.ok)
    assert.equal(result.value.difficulty, 'intermediate')
    assert.equal(parseProblemSearch({ skill: 'React', difficulty: 'beginner' }).ok, false)
    assert.equal(parseProblemSearch({ skill: 'React', difficulty: 'beginner', sources: ['reddit'] }).ok, false)
  })

  it('generate project: needs a problem title; skill and difficulty may be missing', () => {
    assert.equal(parseGenerateProject({ skill: 'React' }).ok, false)
    assert.equal(parseGenerateProject({ problem: { title: 'Slow builds' } }).ok, true)
  })
})

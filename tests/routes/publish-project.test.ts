import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { POST } from '@/app/api/publish-project/route'
import { db, find, resetDb, rows } from '../support/fake-supabase'
import { company, ID, request } from '../support/fixtures'

const project = {
  name: 'Release Notes Writer',
  pitch: 'Turns merged pull requests into release notes.',
  tech_stack: ['Node.js', 'Postgres'],
  features: [
    { title: 'GitHub webhook', description: 'Receive merge events' },
    { title: 'Notes editor', description: '' },
  ],
  problem_id: null,
}

const publish = (body: unknown) => POST(request('POST', '/api/publish-project', body))
const projectsBy = (userId: string) => rows('projects').filter((p) => p.created_by === userId)

describe('POST /api/publish-project: all or nothing, points once', () => {
  beforeEach(() => resetDb(company(), ID.sam))

  it('saves the project, its features and gives 50 points', async () => {
    const res = await publish(project)
    assert.equal(res.status, 200)
    const [saved] = projectsBy(ID.sam)
    assert.equal(saved.company_domain, 'acme.test')
    assert.equal(rows('features').filter((f) => f.project_id === saved.id).length, 2)
    assert.equal(find('users', ID.sam)?.points, 50)
  })

  it('saves nothing when the input is invalid', async () => {
    const res = await publish({ ...project, features: [] })
    assert.equal(res.status, 400)
    assert.equal(projectsBy(ID.sam).length, 0)
    assert.equal(find('users', ID.sam)?.points, 0)
  })

  it('removes the project and gives no points if its features cannot be saved', async () => {
    db.failInsertInto.add('features')
    const res = await publish(project)
    assert.equal(res.status, 500)
    assert.equal(projectsBy(ID.sam).length, 0)
    assert.equal(find('users', ID.sam)?.points, 0)
    assert.equal(rows('point_events').length, 0)
  })

  it('refuses the same project name twice, so points are not given again', async () => {
    await publish(project)
    const again = await publish(project)
    assert.equal(again.status, 409)
    assert.equal(projectsBy(ID.sam).length, 1)
    assert.equal(find('users', ID.sam)?.points, 50)
  })

  it('refuses a logged-out request', async () => {
    db.currentUserId = null
    assert.equal((await publish(project)).status, 401)
  })
})

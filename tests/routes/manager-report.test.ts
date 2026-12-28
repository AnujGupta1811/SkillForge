import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { GET } from '@/app/api/manager/report/route'
import { db, find, resetDb, rows } from '../support/fake-supabase'
import { company, ID, request } from '../support/fixtures'

const report = (query = '') => GET(request('GET', `/api/manager/report${query}`))

// Points history: Eve finished a feature in her company; Olga published in the other company
function withHistory() {
  const tables = company()
  tables.point_events = [
    { user_id: ID.eve, event_type: 'feature_completed', points: 20, metadata: { project_id: ID.acmeProject, feature_id: ID.inReview }, created_at: '2026-12-10T09:00:00Z' },
    { user_id: ID.olga, event_type: 'project_published', points: 50, metadata: { project_id: ID.otherProject }, created_at: '2026-12-05T09:00:00Z' },
  ]
  return tables
}

describe('GET /api/manager/report: contributions CSV', () => {
  beforeEach(() => resetDb(withHistory()))

  it('refuses a logged-out request', async () => {
    assert.equal((await report()).status, 401)
  })

  it('refuses engineers (managers only)', async () => {
    db.currentUserId = ID.eve
    assert.equal((await report()).status, 403)
  })

  it('gives a manager a CSV download of their own company only', async () => {
    db.currentUserId = ID.max
    const res = await report()
    assert.equal(res.status, 200)
    assert.match(res.headers.get('Content-Type') ?? '', /^text\/csv/)
    assert.match(res.headers.get('Content-Disposition') ?? '', /^attachment; filename="skillforge-contributions-acme-test-\d{4}-\d{2}-\d{2}\.csv"$/)
    assert.equal(res.headers.get('Cache-Control'), 'no-store')

    const csv = await res.text()
    assert.ok(csv.includes('eve@acme.test') && csv.includes('Completed feature') && csv.includes('Webhook intake'))
    assert.ok(csv.includes('lena@acme.test') && csv.includes('sam@acme.test'), 'everyone in the company is listed')
    assert.ok(!csv.includes('olga@other.test') && !csv.includes('Other Co Project'), 'nothing from the other company')
  })

  it('limits the file to one engineer when asked', async () => {
    db.currentUserId = ID.max
    const csv = await (await report(`?engineer=${ID.eve}`)).text()
    const emails = new Set(csv.trim().split('\r\n').slice(1).map((line) => line.split(',')[1]))
    assert.deepEqual([...emails], ['eve@acme.test'])
  })

  it('refuses an engineer from another company, and a malformed id', async () => {
    db.currentUserId = ID.max
    assert.equal((await report(`?engineer=${ID.olga}`)).status, 404)
    assert.equal((await report('?engineer=not-an-id')).status, 400)
  })

  it('neutralises spreadsheet formulas typed into feature titles', async () => {
    db.currentUserId = ID.max
    const feature = find('features', ID.inReview)
    if (feature) feature.title = '=HYPERLINK("http://evil.test","Open")'
    const csv = await (await report()).text()
    assert.ok(csv.includes(`"'=HYPERLINK(""http://evil.test"",""Open"")"`))
    assert.ok(!/,=HYPERLINK/.test(csv))
  })

  it('reads data only (nothing is written)', async () => {
    db.currentUserId = ID.max
    const before = JSON.stringify(db.tables)
    await report()
    assert.equal(JSON.stringify(db.tables), before)
    assert.equal(rows('point_events').length, 2)
  })
})

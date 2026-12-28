import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { buildContributionRows, csvCell, toCsv, type ReportInput } from '@/lib/contribution-report'

const input = (): ReportInput => ({
  engineers: [
    { id: 'e', full_name: 'Eve', email: 'eve@acme.test', role: 'engineer' },
    { id: 'l', full_name: 'Lena', email: 'lena@acme.test', role: 'engineer' },
    { id: 'n', full_name: null, email: 'new@acme.test', role: 'engineer' },
  ],
  projects: [{ id: 'p1', name: 'Bug Triage Bot', status: 'active' }],
  features: [
    { id: 'f1', title: 'Webhook intake', project_id: 'p1', status: 'done', assigned_to: 'e' },
    { id: 'f2', title: 'Label rules', project_id: 'p1', status: 'in_review', assigned_to: 'e' },
    { id: 'f3', title: 'Slack alerts', project_id: 'p1', status: 'todo', assigned_to: null },
  ],
  contributions: [{ id: 'c1', feature_id: 'f1' }],
  pointEvents: [
    { user_id: 'l', event_type: 'project_published', points: 50, metadata: { project_id: 'p1' }, created_at: '2026-12-01T09:00:00Z' },
    { user_id: 'e', event_type: 'contribution_approved', points: 10, metadata: { project_id: 'p1', contribution_id: 'c1' }, created_at: '2026-12-02T09:00:00Z' },
    { user_id: 'e', event_type: 'feature_completed', points: 20, metadata: { project_id: 'p1', feature_id: 'f1' }, created_at: '2026-12-10T09:00:00Z' },
    { user_id: 'e', event_type: 'feature_completed', points: 20, metadata: { project_id: 'other-company', feature_id: 'x' }, created_at: '2026-12-11T09:00:00Z' },
  ],
})

describe('buildContributionRows', () => {
  const rows = buildContributionRows(input())
  const eve = rows.filter((r) => r.email === 'eve@acme.test')

  it('lists earned contributions with project, feature, date and points', () => {
    assert.deepEqual(
      eve.filter((r) => r.date).map((r) => [r.activity, r.feature, r.status, r.date, r.points]),
      [
        ['Completed feature', 'Webhook intake', 'Done', '2026-12-10', 20],
        ['Request approved', 'Webhook intake', 'Approved', '2026-12-02', 10],
      ]
    )
    const lena = rows.find((r) => r.email === 'lena@acme.test')!
    assert.deepEqual([lena.activity, lena.project, lena.status, lena.points], ['Published project', 'Bug Triage Bot', 'Active', 50])
  })

  it('adds work in progress or in review, with no date or points', () => {
    const open = eve.filter((r) => r.activity === 'Working on feature')
    assert.deepEqual(open.map((r) => [r.feature, r.status, r.date, r.points]), [['Label rules', 'In review', '', 0]])
  })

  it('leaves out points for projects outside the company', () => {
    assert.equal(eve.filter((r) => r.date === '2026-12-11').length, 0)
  })

  it('keeps people with no contributions, showing their email when they have no name', () => {
    const newcomer = rows.find((r) => r.email === 'new@acme.test')!
    assert.deepEqual([newcomer.engineer, newcomer.activity], ['new@acme.test', 'No contributions yet'])
  })

  it('orders engineers A to Z, and each person open work first, then newest first', () => {
    assert.deepEqual([...new Set(rows.map((r) => r.engineer))], ['Eve', 'Lena', 'new@acme.test'])
    assert.deepEqual(eve.map((r) => r.date), ['', '2026-12-10', '2026-12-02'])
  })
})

describe('CSV output', () => {
  it('quotes cells with commas, quotes or line breaks', () => {
    assert.equal(csvCell('Sahu, Anuj'), '"Sahu, Anuj"')
    assert.equal(csvCell('The "best" bot'), '"The ""best"" bot"')
    assert.equal(csvCell('line one\nline two'), '"line one\nline two"')
    assert.equal(csvCell('plain'), 'plain')
  })

  it('stops spreadsheet formulas in user-typed text (CSV injection)', () => {
    assert.equal(csvCell('=HYPERLINK("http://evil.test","click")'), '"\'=HYPERLINK(""http://evil.test"",""click"")"')
    assert.equal(csvCell('+1+1'), "'+1+1")
    assert.equal(csvCell('-2+3'), "'-2+3")
    assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)")
  })

  it('writes numbers as numbers', () => {
    assert.equal(csvCell(20), '20')
  })

  it('has a header row and one line per row', () => {
    const csv = toCsv(buildContributionRows(input()))
    const lines = csv.trimEnd().split('\r\n')
    assert.equal(lines[0], 'Engineer,Email,Role,Activity,Project,Feature,Status,Date,Points')
    assert.equal(lines.length, 1 + buildContributionRows(input()).length)
  })
})

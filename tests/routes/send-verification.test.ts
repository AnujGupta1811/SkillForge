import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { POST } from '@/app/api/auth/send-verification/route'
import { db, find, resetDb, rows } from '../support/fake-supabase'
import { sentEmails } from '../support/fake-email'
import { company, ID, request } from '../support/fixtures'

// The old route trusted this body; the fixed one must ignore it. The fixed handler doesn't even
// take the request, but Next.js still passes one, so the test does the same.
const victim = { userId: ID.lena, email: 'attacker@evil.test' }
const handler = POST as unknown as (req: Request) => Promise<Response>
const send = () => handler(request('POST', '/api/auth/send-verification', victim))

describe('POST /api/auth/send-verification: identity comes from the session', () => {
  beforeEach(() => {
    resetDb(company())
    sentEmails.length = 0
  })

  it('refuses a logged-out request, whatever the body says', async () => {
    const res = await send()
    assert.equal(res.status, 401)
    assert.equal(rows('email_verifications').length, 0)
    assert.equal(sentEmails.length, 0)
  })

  it('creates the link for the signed-in user and emails their own address', async () => {
    db.currentUserId = ID.eve
    const res = await send()
    assert.equal(res.status, 200)
    const [token] = rows('email_verifications')
    assert.equal(token.user_id, ID.eve)
    assert.deepEqual(sentEmails.map((e) => e.to), ['eve@acme.test'])
  })

  it('allows only one email a minute', async () => {
    db.currentUserId = ID.eve
    await send()
    const again = await send()
    assert.equal(again.status, 429)
    assert.equal(sentEmails.length, 1)
  })

  it('sends nothing to an already-verified user', async () => {
    db.currentUserId = ID.eve
    const eve = find('users', ID.eve)
    if (eve) eve.email_verified_at = new Date().toISOString()
    const res = await send()
    assert.equal(res.status, 200)
    assert.equal(sentEmails.length, 0)
  })
})

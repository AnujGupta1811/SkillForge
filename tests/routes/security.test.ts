import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { GET as getProject } from '@/app/api/projects/[id]/route'
import { GET as getKeys, POST as saveKey } from '@/app/api/user/api-key/route'
import { GET as authCallback } from '@/app/auth/callback/route'
import { getUserAIConfig } from '@/lib/get-user-api-key'
import { db, find, resetDb } from '../support/fake-supabase'
import { company, ID, request, routeParams } from '../support/fixtures'

describe('GET /api/projects/[id]: company boundary', () => {
  beforeEach(() => resetDb(company()))

  it('shows a project to someone in its company', async () => {
    db.currentUserId = ID.sam
    const res = await getProject(request('GET', `/api/projects/${ID.acmeProject}`), routeParams(ID.acmeProject))
    assert.equal(res.status, 200)
  })

  it('hides a project from another company', async () => {
    db.currentUserId = ID.olga
    const res = await getProject(request('GET', `/api/projects/${ID.acmeProject}`), routeParams(ID.acmeProject))
    assert.equal(res.status, 404)
  })
})

describe('/api/user/api-key: keys are stored encrypted', () => {
  const realFetch = globalThis.fetch
  const fakeKey = 'sk-ant-FAKE-test-key-9876'

  beforeEach(() => {
    resetDb(company(), ID.eve)
    // The route checks the key with Anthropic before saving; answer "valid" without a network call
    globalThis.fetch = async () => new Response('{}', { status: 200 })
  })
  afterEach(() => {
    globalThis.fetch = realFetch
  })

  it('saves the key encrypted, shows only its last 4 characters, and decrypts it for AI calls', async () => {
    const res = await saveKey(request('POST', '/api/user/api-key', { api_key: fakeKey, provider: 'anthropic' }))
    assert.equal(res.status, 200)

    const stored = find('users', ID.eve)?.anthropic_api_key as string
    assert.ok(stored.startsWith('enc:v1:'))
    assert.ok(!stored.includes(fakeKey) && !stored.includes('9876'))

    const keys = (await (await getKeys(request('GET', '/api/user/api-key'))).json()) as { anthropic: { key_preview: string } }
    assert.ok(keys.anthropic.key_preview.endsWith('9876'))

    const config = await getUserAIConfig()
    assert.deepEqual(config, { provider: 'anthropic', apiKey: fakeKey })
  })

  it('still reads a key saved as plain text before encryption was added', async () => {
    const eve = find('users', ID.eve)
    if (eve) eve.anthropic_api_key = fakeKey
    assert.equal((await getUserAIConfig()).apiKey, fakeKey)
  })
})

describe('GET /auth/callback: redirects stay on this site', () => {
  beforeEach(() => resetDb(company()))

  const redirectFor = async (next: string) => {
    const res = await authCallback(request('GET', `/auth/callback?token_hash=abc&type=email&next=${encodeURIComponent(next)}`))
    return res.headers.get('location')
  }

  it('ignores a "next" that would leave the site', async () => {
    assert.equal(await redirectFor('@evil.test'), 'http://localhost:3000/dashboard')
    assert.equal(await redirectFor('//evil.test'), 'http://localhost:3000/dashboard')
  })

  it('keeps a "next" path on this site', async () => {
    assert.equal(await redirectFor('/dashboard/settings'), 'http://localhost:3000/dashboard/settings')
  })
})

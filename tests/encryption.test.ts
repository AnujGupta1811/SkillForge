import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { decryptSecret, encryptSecret, isEncrypted } from '@/lib/encryption'

const testSecret = process.env.API_KEY_ENCRYPTION_SECRET
const fakeKey = 'sk-ant-FAKE-test-key-1234'

describe('API key encryption', () => {
  afterEach(() => {
    process.env.API_KEY_ENCRYPTION_SECRET = testSecret
  })

  it('stores nothing readable and decrypts back to the original', () => {
    const stored = encryptSecret(fakeKey)
    assert.ok(isEncrypted(stored))
    assert.ok(!stored.includes(fakeKey) && !stored.includes('1234'))
    assert.equal(decryptSecret(stored), fakeKey)
  })

  it('encrypts the same key differently each time', () => {
    assert.notEqual(encryptSecret(fakeKey), encryptSecret(fakeKey))
  })

  it('passes old plain-text keys through unchanged', () => {
    assert.equal(decryptSecret(fakeKey), fakeKey)
  })

  it('rejects a tampered value', () => {
    const parts = encryptSecret(fakeKey).split(':')
    parts[4] = Buffer.from('tampered').toString('base64')
    assert.throws(() => decryptSecret(parts.join(':')))
  })

  it('cannot decrypt with a different secret', () => {
    const stored = encryptSecret(fakeKey)
    process.env.API_KEY_ENCRYPTION_SECRET = randomBytes(32).toString('base64')
    assert.throws(() => decryptSecret(stored))
  })

  it('explains a missing or wrong-length secret', () => {
    delete process.env.API_KEY_ENCRYPTION_SECRET
    assert.throws(() => encryptSecret(fakeKey), /not set/)
    process.env.API_KEY_ENCRYPTION_SECRET = 'short'
    assert.throws(() => encryptSecret(fakeKey), /32 bytes/)
  })
})

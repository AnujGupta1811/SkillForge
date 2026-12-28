import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

// Encrypts users' AI API keys before they are stored in the database.
// Stored format: enc:v1:<iv>:<auth tag>:<ciphertext>, each part base64.
const PREFIX = 'enc:v1:'

function getKey(): Buffer {
  const secret = process.env.API_KEY_ENCRYPTION_SECRET
  if (!secret) throw new Error('API_KEY_ENCRYPTION_SECRET is not set')
  const key = Buffer.from(secret, 'base64')
  if (key.length !== 32) throw new Error('API_KEY_ENCRYPTION_SECRET must be 32 bytes, base64-encoded')
  return key
}

export function isEncrypted(value: string): boolean {
  return value.startsWith(PREFIX)
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', getKey(), iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return PREFIX + [iv, tag, data].map((part) => part.toString('base64')).join(':')
}

// Keys saved before encryption was added are plain text; those are returned unchanged.
export function decryptSecret(stored: string): string {
  if (!isEncrypted(stored)) return stored
  const [iv, tag, data] = stored.slice(PREFIX.length).split(':').map((part) => Buffer.from(part, 'base64'))
  const decipher = createDecipheriv('aes-256-gcm', getKey(), iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
}

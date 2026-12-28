// One-off: encrypts AI API keys that were saved as plain text before encryption was added.
// Dry run by default (only counts); pass --apply to write. Never prints key values.
//
//   node --env-file=.env.local scripts/encrypt-existing-api-keys.mjs           # dry run
//   node --env-file=.env.local scripts/encrypt-existing-api-keys.mjs --apply   # encrypt
//
// Needs Node 22.18+ (it loads lib/encryption.ts directly; a harmless "module type" warning may print).
import { createClient } from '@supabase/supabase-js'
import { encryptSecret, decryptSecret, isEncrypted } from '../lib/encryption.ts'

const apply = process.argv.includes('--apply')
const COLUMNS = ['anthropic_api_key', 'gemini_api_key']
const PAGE_SIZE = 500

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey || !process.env.API_KEY_ENCRYPTION_SECRET) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and API_KEY_ENCRYPTION_SECRET (e.g. --env-file=.env.local)')
  process.exit(1)
}

const admin = createClient(url, serviceKey)
let usersWithKeys = 0
let plainKeys = 0
let encrypted = 0
let failed = 0

for (let from = 0; ; from += PAGE_SIZE) {
  const { data: users, error } = await admin
    .from('users')
    .select('id, anthropic_api_key, gemini_api_key')
    .or('anthropic_api_key.not.is.null,gemini_api_key.not.is.null')
    .order('id')
    .range(from, from + PAGE_SIZE - 1)

  if (error) {
    console.error('Could not read users:', error.message)
    process.exit(1)
  }

  for (const user of users) {
    usersWithKeys++
    for (const column of COLUMNS) {
      const value = user[column]
      if (!value || isEncrypted(value)) continue
      plainKeys++
      if (!apply) continue

      const cipherText = encryptSecret(value)
      if (decryptSecret(cipherText) !== value) throw new Error('Encryption check failed; nothing written for this key')

      // Only overwrite if the value is unchanged, in case the user re-saved their key meanwhile
      const { error: updateError } = await admin
        .from('users')
        .update({ [column]: cipherText })
        .eq('id', user.id)
        .eq(column, value)

      if (updateError) {
        failed++
        console.error(`User ${user.id}, ${column}: ${updateError.message}`)
      } else {
        encrypted++
      }
    }
  }

  if (users.length < PAGE_SIZE) break
}

console.log(`${usersWithKeys} user(s) have a saved key; ${plainKeys} key(s) were plain text.`)
console.log(apply
  ? `Encrypted ${encrypted} key(s); ${failed} failed.`
  : 'Dry run: nothing changed. Re-run with --apply to encrypt them.')

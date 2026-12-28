import { register } from 'node:module'

register('./hooks.mjs', import.meta.url)

// Settings the code reads at runtime; test values only
process.env.API_KEY_ENCRYPTION_SECRET ??= Buffer.alloc(32, 7).toString('base64')
process.env.NEXT_PUBLIC_APP_URL ??= 'http://localhost:3000'

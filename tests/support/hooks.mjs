// Node module-resolution hooks for the tests (loaded by register.mjs).
// - "@/x" resolves to <project>/x.ts like the tsconfig path alias
// - the Supabase client and the email sender are swapped for in-memory fakes
// - relative imports without an extension get ".ts"; "next/server" gets ".js"
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))

const FAKES = {
  '@/lib/supabase/server': 'tests/support/fake-supabase.ts',
  '@/lib/emails/send': 'tests/support/fake-email.ts',
}

export async function resolve(specifier, context, next) {
  if (FAKES[specifier]) return next(pathToFileURL(root + FAKES[specifier]).href, context)

  if (specifier.startsWith('@/')) {
    for (const ext of ['.ts', '.tsx', '/index.ts']) {
      const file = root + specifier.slice(2) + ext
      if (existsSync(file)) return next(pathToFileURL(file).href, context)
    }
  }

  if (specifier.startsWith('.') && !/\.[cm]?[jt]sx?$/.test(specifier) && context.parentURL?.endsWith('.ts')) {
    const url = new URL(`${specifier}.ts`, context.parentURL)
    if (existsSync(url)) return next(url.href, context)
  }

  if (/^next\/[a-z-]+$/.test(specifier)) return next(`${specifier}.js`, context)

  return next(specifier, context)
}

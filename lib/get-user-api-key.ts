import { createClient, createAdminClient } from '@/lib/supabase/server'
import { decryptSecret } from '@/lib/encryption'

// A key that can't be decrypted (e.g. the server secret changed) is treated as missing,
// so the user is asked to save it again instead of seeing a crash
function readKey(stored: string | null | undefined): string | null {
  if (!stored) return null
  try {
    return decryptSecret(stored)
  } catch (e) {
    console.error('[ai-config] could not decrypt saved API key:', e instanceof Error ? e.message : e)
    return null
  }
}

export async function getUserAIConfig(): Promise<{
  provider: 'anthropic' | 'gemini'
  apiKey: string
}> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  // Key columns are server-only in the database, so read them with the server key (own row only)
  const { data } = await createAdminClient()
    .from('users')
    .select('anthropic_api_key, gemini_api_key, preferred_ai_provider')
    .eq('id', user.id)
    .single()

  const preferred = (data?.preferred_ai_provider || 'anthropic') as 'anthropic' | 'gemini'
  const geminiKey = readKey(data?.gemini_api_key)
  const anthropicKey = readKey(data?.anthropic_api_key)

  // Use preferred provider if it has a key
  if (preferred === 'gemini' && geminiKey) {
    return { provider: 'gemini', apiKey: geminiKey }
  }
  if (preferred === 'anthropic' && anthropicKey) {
    return { provider: 'anthropic', apiKey: anthropicKey }
  }

  // Fall back to whichever provider has a key
  if (geminiKey) {
    return { provider: 'gemini', apiKey: geminiKey }
  }
  if (anthropicKey) {
    return { provider: 'anthropic', apiKey: anthropicKey }
  }

  throw new Error('NO_API_KEY')
}

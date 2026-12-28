import { NextRequest, NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { encryptSecret, decryptSecret } from '@/lib/encryption'
import { AI_MODELS } from '@/lib/ai-models'

// Shows only the last 4 characters of a saved key
function keyPreview(stored: string | null | undefined): string | null {
  if (!stored) return null
  try {
    return '••••••••••••••••' + decryptSecret(stored).slice(-4)
  } catch {
    return '••••••••••••••••'
  }
}

// Writes go through the server key: signed-in users can't update the users table directly
async function saveUserFields(userId: string, fields: Record<string, string | null>) {
  const { error } = await createAdminClient().from('users').update(fields).eq('id', userId)
  return error
}

// Encrypts the key before saving; if the server has no encryption secret, nothing is saved
async function saveApiKey(userId: string, column: 'anthropic_api_key' | 'gemini_api_key', apiKey: string) {
  let encrypted: string
  try {
    encrypted = encryptSecret(apiKey)
  } catch (e) {
    console.error('[api-key] encryption failed:', e instanceof Error ? e.message : e)
    return { message: 'The server is not set up to store API keys securely' }
  }
  return saveUserFields(userId, { [column]: encrypted })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { api_key, provider, preferred_provider } = body

  if (preferred_provider) {
    if (!['anthropic', 'gemini'].includes(preferred_provider)) {
      return NextResponse.json({ error: 'Invalid provider' }, { status: 400 })
    }
    const error = await saveUserFields(user.id, { preferred_ai_provider: preferred_provider })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  if (typeof api_key !== 'string' || !api_key) {
    return NextResponse.json({ error: 'api_key is required' }, { status: 400 })
  }

  if (provider === 'gemini') {
    if (!api_key || !api_key.startsWith('AIza')) {
      return NextResponse.json({
        error: 'Invalid API key. Gemini keys start with AIza'
      }, { status: 400 })
    }

    try {
      const testRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${AI_MODELS.gemini}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': api_key
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Hi' }] }]
          })
        }
      )

      console.log('[api-key] Gemini test status:', testRes.status)

      if (!testRes.ok) {
        const errData = await testRes.json()
        console.error('[api-key] Gemini test error:', errData)
        return NextResponse.json({
          error: 'API key validation failed: ' + (errData.error?.message || 'Invalid key')
        }, { status: 400 })
      }
    } catch (e) {
      console.error('[api-key] Gemini test exception:', e)
      return NextResponse.json({ error: 'Could not validate Gemini API key' }, { status: 400 })
    }

    const error = await saveApiKey(user.id, 'gemini_api_key', api_key)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  // Default: Anthropic
  if (!api_key.startsWith('sk-ant-')) {
    return NextResponse.json({
      error: 'Invalid API key. Anthropic keys start with sk-ant-'
    }, { status: 400 })
  }

  try {
    const testRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': api_key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Hi' }],
      }),
    })

    if (!testRes.ok) {
      const err = await testRes.json()
      return NextResponse.json({
        error: 'API key validation failed: ' + (err.error?.message || 'Invalid key')
      }, { status: 400 })
    }
  } catch (e) {
    return NextResponse.json({ error: 'Could not validate API key' }, { status: 400 })
  }

  const error = await saveApiKey(user.id, 'anthropic_api_key', api_key)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const provider = searchParams.get('provider') || 'anthropic'

  const column = provider === 'gemini' ? 'gemini_api_key' : 'anthropic_api_key'
  const error = await saveUserFields(user.id, { [column]: null })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}

export async function GET(_req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Key columns are server-only in the database, so read them with the server key (own row only)
  const { data } = await createAdminClient()
    .from('users')
    .select('anthropic_api_key, gemini_api_key, preferred_ai_provider')
    .eq('id', user.id)
    .single()

  return NextResponse.json({
    anthropic: {
      has_key: !!data?.anthropic_api_key,
      key_preview: keyPreview(data?.anthropic_api_key)
    },
    gemini: {
      has_key: !!data?.gemini_api_key,
      key_preview: keyPreview(data?.gemini_api_key)
    },
    preferred_provider: data?.preferred_ai_provider || 'anthropic'
  })
}

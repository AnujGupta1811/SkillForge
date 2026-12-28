import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { sendEmail } from '@/lib/emails/send'
import { verificationEmail } from '@/lib/emails/templates'

const TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000
const RESEND_COOLDOWN_MS = 60 * 1000

export async function POST() {
  try {
    // Only a signed-in user can ask for a link, and only for their own account.
    // Sign-up creates the session straight away, so this works right after sign-up.
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user || !user.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('users')
      .select('email_verified_at')
      .eq('id', user.id)
      .maybeSingle()

    if (profile?.email_verified_at) {
      return NextResponse.json({ success: true, alreadyVerified: true })
    }

    // Tokens last 24 hours, so one that expires within 60s of a fresh token was created under a minute ago
    const { data: latest } = await admin
      .from('email_verifications')
      .select('expires_at')
      .eq('user_id', user.id)
      .order('expires_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (latest && new Date(latest.expires_at).getTime() > Date.now() + TOKEN_LIFETIME_MS - RESEND_COOLDOWN_MS) {
      return NextResponse.json({ error: 'Please wait a minute before requesting another email' }, { status: 429 })
    }

    // Remove any previous tokens for this user
    await admin.from('email_verifications').delete().eq('user_id', user.id)

    const token = crypto.randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + TOKEN_LIFETIME_MS).toISOString()

    const { error: insertError } = await admin.from('email_verifications').insert({
      user_id: user.id,
      email: user.email,
      token,
      expires_at: expiresAt,
    })

    if (insertError) {
      console.error('[send-verification] insert:', insertError)
      return NextResponse.json({ error: 'Failed to create token' }, { status: 500 })
    }

    const verificationUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/verify-email?token=${token}`

    await sendEmail({
      to: user.email,
      subject: 'Verify your SkillForge account',
      html: verificationEmail({ email: user.email, verificationUrl }),
    })

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    console.error('[send-verification]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Failed to send verification email' }, { status: 500 })
  }
}

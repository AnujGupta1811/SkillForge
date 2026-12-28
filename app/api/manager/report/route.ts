import { NextRequest, NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { buildContributionRows, toCsv } from '@/lib/contribution-report'
import { isUuid } from '@/lib/validation'

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'team'

// CSV of each engineer's contributions. Managers (and admins) only, and only for their own company.
// ?engineer=<id> limits it to one person, who must be in the same company.
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('users')
    .select('role, company_domain')
    .eq('id', user.id)
    .single()

  if (!profile?.company_domain || !['manager', 'platform_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Only managers can download this report' }, { status: 403 })
  }

  const engineerId = new URL(req.url).searchParams.get('engineer')
  if (engineerId !== null && !isUuid(engineerId)) {
    return NextResponse.json({ error: 'engineer must be a valid id' }, { status: 400 })
  }

  // Everything below is read with the server key, so every query is limited to this company by hand
  const admin = createAdminClient()
  const company = profile.company_domain

  const [engineersRes, projectsRes] = await Promise.all([
    admin.from('users').select('id, full_name, email, role').eq('company_domain', company),
    admin.from('projects').select('id, name, status').eq('company_domain', company),
  ])
  if (engineersRes.error || projectsRes.error) {
    console.error('[manager/report] read error:', engineersRes.error ?? projectsRes.error)
    return NextResponse.json({ error: 'The report could not be created' }, { status: 500 })
  }

  let engineers = engineersRes.data ?? []
  if (engineerId) {
    engineers = engineers.filter((e) => e.id === engineerId)
    if (engineers.length === 0) return NextResponse.json({ error: 'Engineer not found in your company' }, { status: 404 })
  }

  const projects = projectsRes.data ?? []
  const projectIds = projects.map((p) => p.id)
  const engineerIds = engineers.map((e) => e.id)
  const none = { data: [], error: null }

  const [featuresRes, contributionsRes, eventsRes] = await Promise.all([
    projectIds.length
      ? admin.from('features').select('id, title, project_id, status, assigned_to').in('project_id', projectIds)
      : none,
    projectIds.length ? admin.from('contributions').select('id, feature_id').in('project_id', projectIds) : none,
    engineerIds.length
      ? admin.from('point_events').select('user_id, event_type, points, metadata, created_at').in('user_id', engineerIds)
      : none,
  ])
  const readError = featuresRes.error ?? contributionsRes.error ?? eventsRes.error
  if (readError) {
    console.error('[manager/report] read error:', readError)
    return NextResponse.json({ error: 'The report could not be created' }, { status: 500 })
  }

  const rows = buildContributionRows({
    engineers,
    projects,
    features: featuresRes.data ?? [],
    contributions: contributionsRes.data ?? [],
    pointEvents: eventsRes.data ?? [],
  })

  const who = engineerId ? `-${slug(engineers[0].full_name || engineers[0].email)}` : ''
  const filename = `skillforge-contributions-${slug(company)}${who}-${new Date().toISOString().slice(0, 10)}.csv`

  // The leading byte-order mark makes Excel read names with accents correctly
  return new Response('﻿' + toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}

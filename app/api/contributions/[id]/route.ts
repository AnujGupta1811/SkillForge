import { NextRequest, NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { sendEmail } from '@/lib/emails/send'
import { contributionApprovedEmail, contributionRejectedEmail } from '@/lib/emails/templates'
import { canDecideContribution, POINTS } from '@/lib/feature-rules'
import { isUuid } from '@/lib/validation'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Contribution not found' }, { status: 404 })
    }
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { action } = (await req.json().catch(() => ({}))) ?? {}

    if (action !== 'approve' && action !== 'reject') {
      return NextResponse.json(
        { error: 'action must be "approve" or "reject"' },
        { status: 400 }
      )
    }

    // Fetch the contribution
    const { data: contribution, error: fetchError } = await supabase
      .from('contributions')
      .select('id, project_id, user_id, feature_id, status')
      .eq('id', id)
      .single()

    if (fetchError || !contribution) {
      return NextResponse.json(
        { error: 'Contribution not found' },
        { status: 404 }
      )
    }

    // Verify current user is the project creator (lead engineer)
    const { data: project } = await supabase
      .from('projects')
      .select('created_by')
      .eq('id', contribution.project_id)
      .single()

    if (!project || project.created_by !== user.id) {
      return NextResponse.json(
        { error: 'Only the project lead can approve/reject contributions' },
        { status: 403 }
      )
    }

    // A request can only be decided once (approving it again used to add points again)
    if (!canDecideContribution(contribution.status)) {
      return NextResponse.json(
        { error: `This request was already ${contribution.status}` },
        { status: 409 }
      )
    }

    // Writes use the server key once the lead check above has passed
    const adminClient = createAdminClient()

    // Saves only if the request is still pending, so two clicks can't both succeed
    const decide = (newStatus: 'approved' | 'rejected') =>
      adminClient
        .from('contributions')
        .update({ status: newStatus })
        .eq('id', id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle()

    if (action === 'approve') {
      const { data: decided, error: updateError } = await decide('approved')

      if (updateError) {
        console.error('[contributions/id] Update error:', updateError)
        return NextResponse.json({ error: updateError.message }, { status: 500 })
      }
      if (!decided) {
        return NextResponse.json({ error: 'This request was already decided' }, { status: 409 })
      }

      // Assign the feature to the contributor AND set status to in_progress,
      // but only while nobody else has it (approving a second request used to take it away from the first)
      let updatedFeature = null
      if (contribution.feature_id) {
        const { data: featureData, error: featureError } = await adminClient
          .from('features')
          .update({
            assigned_to: contribution.user_id,
            status: 'in_progress',
          })
          .eq('id', contribution.feature_id)
          .eq('project_id', contribution.project_id) // only features in the lead's own project
          .eq('status', 'todo')
          .is('assigned_to', null)
          .select(`
            id,
            project_id,
            title,
            description,
            status,
            assigned_to,
            created_at,
            assigned_user:users!features_assigned_to_fkey (
              id,
              full_name,
              avatar_url
            )
          `)
          .maybeSingle()

        if (featureError || !featureData) {
          if (featureError) console.error('[contributions/id] Feature update error:', featureError)
          // The feature is already taken: put the request back to pending and give no points
          await adminClient.from('contributions').update({ status: 'pending' }).eq('id', id)
          return NextResponse.json(
            { error: 'This feature is already assigned to someone. Decline this request instead.' },
            { status: 409 }
          )
        }
        updatedFeature = featureData
      }

      // Award points to the contributor (once: the request can't be approved again)
      const { error: rpcError } = await adminClient.rpc('increment_points', {
        user_id: contribution.user_id,
        amount: POINTS.contributionApproved,
      })
      if (rpcError) console.error('[contributions/id] RPC increment_points error:', rpcError)

      // Log point event
      const { error: insertError } = await adminClient.from('point_events').insert({
        user_id: contribution.user_id,
        event_type: 'contribution_approved',
        points: POINTS.contributionApproved,
        metadata: {
          project_id: contribution.project_id,
          contribution_id: contribution.id,
        },
      })
      if (insertError) console.error('[contributions/id] point_events insert error:', insertError)

      // Notify the engineer their contribution was approved
      const [{ data: engineer }, { data: projectData }] = await Promise.all([
        adminClient.from('users').select('email, full_name').eq('id', contribution.user_id).single(),
        adminClient.from('projects').select('name').eq('id', contribution.project_id).single(),
      ])
      if (engineer?.email) {
        await sendEmail({
          to: engineer.email,
          subject: `Contribution approved: ${updatedFeature?.title ?? 'Feature'} — ${projectData?.name ?? ''}`,
          html: contributionApprovedEmail({
            engineerName: engineer.full_name ?? 'there',
            featureTitle: updatedFeature?.title ?? 'the feature',
            projectName: projectData?.name ?? 'the project',
          }),
        })
      }

      return NextResponse.json({ success: true, action, feature: updatedFeature })
    } else {
      // Reject: update status
      const { data: decided, error: updateError } = await decide('rejected')

      if (updateError) {
        console.error('[contributions/id] Update error:', updateError)
        return NextResponse.json({ error: updateError.message }, { status: 500 })
      }
      if (!decided) {
        return NextResponse.json({ error: 'This request was already decided' }, { status: 409 })
      }

      // Notify the engineer their request was declined
      const [
        { data: engineer },
        { data: featureData },
        { data: projectData },
      ] = await Promise.all([
        adminClient.from('users').select('email, full_name').eq('id', contribution.user_id).single(),
        contribution.feature_id
          ? adminClient.from('features').select('title').eq('id', contribution.feature_id).single()
          : Promise.resolve({ data: null }),
        adminClient.from('projects').select('name').eq('id', contribution.project_id).single(),
      ])
      if (engineer?.email) {
        await sendEmail({
          to: engineer.email,
          subject: `Contribution request declined: ${featureData?.title ?? 'Feature'} — ${projectData?.name ?? ''}`,
          html: contributionRejectedEmail({
            engineerName: engineer.full_name ?? 'there',
            featureTitle: featureData?.title ?? 'the feature',
            projectName: projectData?.name ?? 'the project',
          }),
        })
      }

      return NextResponse.json({ success: true, action })
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update contribution'
    console.error('[contributions/id] Unhandled error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

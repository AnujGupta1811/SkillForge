import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { POINTS } from '@/lib/feature-rules'
import { parsePublishProject } from '@/lib/validation'

// Admin client that bypasses RLS — used only for server-side mutations
function createAdminClient() {
    return createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
}

export async function POST(req: NextRequest) {
    try {
        // Use the normal client to verify the user is authenticated
        const supabase = await createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        // Check everything before saving anything, so a bad request can't leave a half-saved project
        const parsed = parsePublishProject(await req.json().catch(() => null))
        if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
        const { name, pitch, tech_stack, features, problem_id } = parsed.value

        // Use admin client for DB mutations (bypasses RLS)
        const admin = createAdminClient()

        // Fetch user's company_domain so we can scope the project correctly
        const { data: currentUser } = await admin
            .from('users')
            .select('company_domain')
            .eq('id', user.id)
            .single()

        if (!currentUser?.company_domain) {
            return NextResponse.json(
                { error: 'User profile or company_domain not found' },
                { status: 400 }
            )
        }

        // Publishing the same project twice would create a copy and give the points again
        const { data: sameName } = await admin
            .from('projects')
            .select('id')
            .eq('created_by', user.id)
            .eq('name', name)
            .limit(1)

        if (sameName && sameName.length > 0) {
            return NextResponse.json(
                { error: `You already published a project called "${name}". Rename this one to publish it.`, project_id: sameName[0].id },
                { status: 409 }
            )
        }

        // Save project
        const { data: project, error: projectError } = await admin
            .from('projects')
            .insert({
                name,
                pitch,
                tech_stack,
                problem_id,
                created_by: user.id,
                company_domain: currentUser.company_domain,
            })
            .select()
            .single()

        if (projectError) {
            console.error('[publish-project] Insert error:', projectError)
            return NextResponse.json({ error: projectError.message }, { status: 500 })
        }

        // Save features in one insert (all or none)
        const featureRows = features.map((f) => ({
            project_id: project.id,
            title: f.title,
            description: f.description,
            status: 'todo',
        }))

        const { error: featError } = await admin.from('features').insert(featureRows)
        if (featError) {
            // Undo the project so nothing is left half-saved, and give no points
            console.error('[publish-project] Features insert error:', featError)
            const { error: cleanupError } = await admin.from('projects').delete().eq('id', project.id)
            if (cleanupError) console.error('[publish-project] Could not remove project after failed features insert:', project.id, cleanupError)
            return NextResponse.json({ error: 'Could not save the features, so the project was not published. Please try again.' }, { status: 500 })
        }

        // Award points for publishing a project (best-effort)
        await admin.from('point_events').insert({
            user_id: user.id,
            event_type: 'project_published',
            points: POINTS.projectPublished,
            metadata: { project_id: project.id },
        }).then(() => { }, (e: any) => console.warn('[publish-project] Points event warning:', e))

        // Update total points on user (best-effort)
        await admin.rpc('increment_points', { user_id: user.id, amount: POINTS.projectPublished })
            .then(() => { }, (e: any) => console.warn('[publish-project] Increment points warning:', e))

        console.log('[publish-project] Published project:', project.id)
        return NextResponse.json({ project_id: project.id })
    } catch (err: any) {
        console.error('[publish-project] Unhandled error:', err?.message || err)
        return NextResponse.json({ error: err?.message || 'Publish failed' }, { status: 500 })
    }
}
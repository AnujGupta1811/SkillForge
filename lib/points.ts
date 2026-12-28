import type { SupabaseClient } from '@supabase/supabase-js'

export type PointEvent = 'feature_completed' | 'contribution_approved' | 'project_published'

// Gives points for one achievement through the award_points database function, which records the
// event and adds to the user's total together. The database allows one award per feature,
// contribution or project, so a repeat call returns false and changes nothing.
export async function awardPoints(
  admin: SupabaseClient,
  userId: string,
  amount: number,
  eventType: PointEvent,
  metadata: Record<string, string>
): Promise<boolean> {
  const { data, error } = await admin.rpc('award_points', {
    p_user_id: userId,
    p_amount: amount,
    p_event_type: eventType,
    p_metadata: metadata,
  })
  if (error) {
    console.error(`[points] award_points failed (${eventType}):`, error.message)
    return false
  }
  return data === true
}

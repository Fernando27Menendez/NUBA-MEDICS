import type { SupabaseClient } from '@supabase/supabase-js';

export async function businessMembership(db: SupabaseClient, userId: string) {
  const businessId = process.env.RESERVANIA_BUSINESS_ID;
  if (!businessId) return null;
  const { data, error } = await db
    .from('business_memberships')
    .select('role')
    .eq('business_id', businessId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error('MEMBERSHIP_UNAVAILABLE');
  return data && ['owner', 'staff'].includes(data.role) ? data : null;
}

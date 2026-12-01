import type { SupabaseClient } from '@supabase/supabase-js';

export async function membresiaNegocio(db: SupabaseClient, userId: string) {
  const negocioId = (process.env.RESERVANIA_NEGOCIO_ID ?? process.env.RESERVANIA_BUSINESS_ID);
  if (!negocioId) return null;
  const { data, error } = await db
    .from('miembros_negocio')
    .select('rol')
    .eq('negocio_id', negocioId)
    .eq('usuario_id', userId)
    .maybeSingle();
  if (error) throw new Error('MEMBRESIA_NO_DISPONIBLE');
  return data && ['propietario', 'encargado'].includes(data.rol) ? data : null;
}

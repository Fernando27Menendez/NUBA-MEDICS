import type { SupabaseClient } from '@supabase/supabase-js';
import { baseAutenticada } from '@/lib/supabase/auth-server';

export type Membresia = { centro_id: string; rol: 'administrador' | 'recepcion'; centro: string };

/** Usuario de la sesión (cookie) o null. Falla cerrado si Supabase no responde. */
export async function usuarioActual() {
  try {
    const db = await baseAutenticada();
    const {
      data: { user },
      error,
    } = await db.auth.getUser();
    if (error || !user) return null;
    return { db, user };
  } catch {
    return null;
  }
}

/** Centro al que pertenece la cuenta (la RLS solo devuelve membresías propias). */
export async function membresiaCentro(db: SupabaseClient, usuarioId: string) {
  const { data, error } = await db
    .from('miembros_centro')
    .select('centro_id,rol,centros(nombre)')
    .eq('usuario_id', usuarioId)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error('MEMBRESIA_NO_DISPONIBLE');
  if (!data) return null;
  const centro = data.centros as unknown as { nombre: string } | null;
  return { centro_id: data.centro_id, rol: data.rol, centro: centro?.nombre ?? '' } as Membresia;
}

/** Solo rutas internas: evita redirecciones abiertas con ?siguiente=. */
export function rutaSegura(valor: unknown, porDefecto = '/') {
  return typeof valor === 'string' && /^\/(?![/\\])[\w\-/?=&%.]*$/.test(valor) ? valor : porDefecto;
}

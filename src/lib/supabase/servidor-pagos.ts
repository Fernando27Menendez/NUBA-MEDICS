import { createClient } from '@supabase/supabase-js';

// Cliente con la clave SECRETA de Supabase. Solo para registrar el resultado de Niubiz
// (registrar_resultado_pago / datos_pago, concedidas únicamente a service_role).
// Nunca importar desde componentes de cliente ni exponer en variables NEXT_PUBLIC_.
export function baseServidorPagos() {
  if (typeof window !== 'undefined') throw new Error('SOLO_SERVIDOR');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

import { basePublica } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';
export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const db = basePublica();
    if (!db) throw new Error();
    const { data, error } = await db
      .from('negocios')
      .select('id,nombre,tipo_negocio,sedes(nombre,direccion),recursos(id,nombre)')
      .eq('publicado', true)
      .order('nombre');
    if (error) throw error;
    return Response.json({ data }, { headers });
  } catch {
    return Response.json(
      { error: 'No se pudieron cargar los negocios. Inténtalo nuevamente.' },
      { status: 503, headers },
    );
  }
}

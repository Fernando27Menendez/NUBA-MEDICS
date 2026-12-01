import { z } from 'zod';
import { basePublica } from '@/lib/supabase/server';
import { esquemaFecha } from '@/modules/reservas/contratos';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const parsed = z
    .object({ recursoId: z.uuid(), fecha: esquemaFecha })
    .safeParse(Object.fromEntries(query));
  if (!parsed.success)
    return Response.json(
      { error: 'Selecciona una cancha y fecha válidas.' },
      { status: 400, headers },
    );
  try {
    const db = basePublica();
    if (!db) throw new Error();
    const { data: recurso, error: errorRecurso } = await db
      .from('recursos')
      .select('id')
      .eq('id', parsed.data.recursoId)
      .eq('activo', true)
      .maybeSingle();
    if (errorRecurso) throw errorRecurso;
    if (!recurso)
      return Response.json({ error: 'Cancha no disponible.' }, { status: 404, headers });
    const { data, error } = await db.rpc('consultar_disponibilidad', {
      p_recurso_id: parsed.data.recursoId,
      p_fecha: parsed.data.fecha,
    });
    if (error) throw error;
    return Response.json({ data }, { headers });
  } catch {
    return Response.json(
      {
        error: 'No se pudo consultar la disponibilidad. Inténtalo nuevamente en unos momentos.',
      },
      { status: 503, headers },
    );
  }
}

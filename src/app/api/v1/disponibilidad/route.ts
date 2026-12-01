import { z } from 'zod';
import { basePublica } from '@/lib/supabase/server';
import { esquemaFecha } from '@/modules/citas/contratos';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  const parsed = z
    .object({ servicioId: z.uuid(), fecha: esquemaFecha })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success)
    return Response.json(
      { error: 'Selecciona un servicio y una fecha válidos.' },
      { status: 400, headers },
    );
  const db = basePublica();
  if (!db) return Response.json({ error: 'Conexión no configurada.' }, { status: 503, headers });
  const { data, error } = await db.rpc('consultar_disponibilidad', {
    p_servicio_id: parsed.data.servicioId,
    p_fecha: parsed.data.fecha,
  });
  if (error) {
    if (error.message?.includes('SERVICIO_NO_DISPONIBLE'))
      return Response.json(
        { error: 'Este servicio no está disponible.' },
        { status: 404, headers },
      );
    return Response.json(
      { error: 'No se pudo consultar la disponibilidad. Inténtalo nuevamente.' },
      { status: 503, headers },
    );
  }
  return Response.json({ data }, { headers });
}

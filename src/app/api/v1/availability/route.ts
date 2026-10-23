import { z } from 'zod';
import { serverDatabase } from '@/lib/supabase/server';
import { daySchema } from '@/modules/bookings/contracts';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const parsed = z
    .object({ resourceId: z.uuid(), date: daySchema })
    .safeParse(Object.fromEntries(query));
  if (!parsed.success)
    return Response.json(
      { error: 'Selecciona una cancha y fecha válidas.' },
      { status: 400, headers },
    );
  try {
    const db = serverDatabase();
    if (!db) throw new Error();
    const { data: resource, error: resourceError } = await db
      .from('resources')
      .select('id')
      .eq('id', parsed.data.resourceId)
      .eq('active', true)
      .maybeSingle();
    if (resourceError) throw resourceError;
    if (!resource)
      return Response.json({ error: 'Cancha no disponible.' }, { status: 404, headers });
    const { data, error } = await db.rpc('get_availability', {
      p_resource_id: parsed.data.resourceId,
      p_date: parsed.data.date,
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

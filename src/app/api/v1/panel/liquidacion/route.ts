import { z } from 'zod';
import { falla, ok } from '@/lib/http';
import { membresiaCentro, usuarioActual } from '@/lib/sesion';
import { esquemaFecha } from '@/modules/citas/contratos';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const parsed = z
    .object({ desde: esquemaFecha, hasta: esquemaFecha })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return falla('Rango inválido.');
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión.', 401);
  const miembro = await membresiaCentro(sesion.db, sesion.user.id).catch(() => null);
  if (!miembro) return falla('Tu cuenta no pertenece a un centro.', 403);
  const { data, error } = await sesion.db.rpc('consultar_liquidacion', {
    p_centro_id: miembro.centro_id,
    p_desde: parsed.data.desde,
    p_hasta: parsed.data.hasta,
  });
  if (error) return falla('No se pudo calcular la liquidación.', 503);
  return ok(data);
}

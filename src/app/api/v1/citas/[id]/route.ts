import { z } from 'zod';
import { falla, leerJson, ok } from '@/lib/http';
import { usuarioActual } from '@/lib/sesion';
import { errorDeBase } from '@/modules/citas/contratos';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return falla('Cita no encontrada.', 404);
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión para ver esta cita.', 401);
  const { data, error } = await sesion.db.rpc('consultar_cita', { p_cita_id: id });
  if (error) {
    const e = errorDeBase(error);
    return e
      ? falla(e.mensaje, e.estado === 403 ? 404 : e.estado)
      : falla('No se pudo consultar la cita.', 503);
  }
  return ok(data);
}

// Cancelación por el paciente, según las condiciones visibles antes de pagar.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const leido = await leerJson(request);
  if ('respuesta' in leido) return leido.respuesta;
  const parsed = z
    .object({ accion: z.literal('cancelar'), motivo: z.string().trim().max(200).default('') })
    .safeParse(leido.body);
  if (!parsed.success || !z.uuid().safeParse(id).success) return falla('Solicitud inválida.');
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión para continuar.', 401);
  const { data, error } = await sesion.db.rpc('cancelar_cita', {
    p_cita_id: id,
    p_motivo: parsed.data.motivo,
  });
  if (error) {
    const e = errorDeBase(error);
    return e ? falla(e.mensaje, e.estado) : falla('No se pudo cancelar la cita.', 503);
  }
  return ok({ estado: data });
}

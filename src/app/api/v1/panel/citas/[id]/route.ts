import { z } from 'zod';
import { falla, leerJson, ok } from '@/lib/http';
import { usuarioActual } from '@/lib/sesion';
import { errorDeBase } from '@/modules/citas/contratos';
export const dynamic = 'force-dynamic';

const accion = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('atencion'), asistio: z.boolean() }),
  z.object({ accion: z.literal('cancelar'), motivo: z.string().trim().min(3).max(200) }),
  z.object({ accion: z.literal('reembolso_realizado') }),
]);

// Acciones del centro. Cada función de la base vuelve a comprobar la membresía y el rol.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const leido = await leerJson(request);
  if ('respuesta' in leido) return leido.respuesta;
  const parsed = accion.safeParse(leido.body);
  if (!parsed.success || !z.uuid().safeParse(id).success) return falla('Solicitud inválida.');
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión.', 401);
  const a = parsed.data;
  const { data, error } =
    a.accion === 'atencion'
      ? await sesion.db.rpc('registrar_atencion', { p_cita_id: id, p_asistio: a.asistio })
      : a.accion === 'cancelar'
        ? await sesion.db.rpc('cancelar_cita', { p_cita_id: id, p_motivo: a.motivo })
        : await sesion.db.rpc('marcar_reembolso_realizado', { p_cita_id: id });
  if (error) {
    const e = errorDeBase(error);
    return e ? falla(e.mensaje, e.estado) : falla('No se pudo guardar el cambio.', 503);
  }
  return ok({ resultado: data ?? 'ok' });
}

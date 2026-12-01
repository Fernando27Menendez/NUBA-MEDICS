import { z } from 'zod';
import { falla, ok } from '@/lib/http';
import { membresiaCentro, usuarioActual } from '@/lib/sesion';
import { esquemaFecha } from '@/modules/citas/contratos';
export const dynamic = 'force-dynamic';

// Agenda del centro entre dos fechas (hora de Lima). La RLS ya limita a centros propios.
export async function GET(request: Request) {
  const parsed = z
    .object({ desde: esquemaFecha, dias: z.coerce.number().int().min(1).max(31).default(1) })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return falla('Rango inválido.');
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión.', 401);
  const miembro = await membresiaCentro(sesion.db, sesion.user.id).catch(() => null);
  if (!miembro) return falla('Tu cuenta no pertenece a un centro.', 403);
  const inicio = new Date(`${parsed.data.desde}T00:00:00-05:00`);
  const fin = new Date(inicio.getTime() + parsed.data.dias * 86400000);
  const { data, error } = await sesion.db
    .from('citas')
    .select(
      'id,estado,inicio,fin,precio_centimos,comision_centimos,paciente_nombre,paciente_tipo_documento,' +
        'paciente_numero_documento,paciente_telefono,motivo_cancelacion,' +
        'servicio:servicios(nombre,profesional:profesionales(nombres)),' +
        'pagos(estado,numero_compra,codigo_autorizacion,tarjeta_enmascarada,marca_tarjeta,reembolso_estado)',
    )
    .eq('centro_id', miembro.centro_id)
    .neq('estado', 'vencida')
    .gte('inicio', inicio.toISOString())
    .lt('inicio', fin.toISOString())
    .order('inicio');
  if (error) return falla('No se pudo cargar la agenda.', 503);
  return ok({ centro: miembro.centro, rol: miembro.rol, citas: data });
}

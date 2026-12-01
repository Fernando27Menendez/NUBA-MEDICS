import { z } from 'zod';
import { isSameOrigin } from '@/lib/same-origin';
import { baseAutenticada } from '@/lib/supabase/auth-server';
import { membresiaNegocio } from '@/modules/autenticacion/membresia';
import { datosReserva, esquemaFecha, rangoDia } from '@/modules/reservas/contratos';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers });
async function context() {
  const db = await baseAutenticada();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) return null;
  if (!(await membresiaNegocio(db, user.id))) return null;
  return { db, negocioId: (process.env.RESERVANIA_NEGOCIO_ID ?? process.env.RESERVANIA_BUSINESS_ID)! };
}
function rpcFailure(error: { code?: string; message?: string }) {
  if (error.message?.includes('PLAZO_INVITADO_VENCIDO'))
    return fail(
      'La reserva temporal venció. Revisa el pago recibido antes de crear una nueva reserva; no se guardó esta validación.',
      409,
    );
  if (error.message?.includes('ADELANTO_YA_VALIDADO'))
    return fail('El adelanto ya fue validado. Actualiza la agenda.', 409);
  if (error.message?.includes('RESERVA_NO_PENDIENTE'))
    return fail('La reserva ya no está pendiente. Actualiza la agenda.', 409);
  if (error.code === '23P01')
    return fail('Ese horario acaba de ser reservado. Actualiza la agenda y elige otro.', 409);
  if (error.code === '42501') return fail('No tienes permiso para esta operación.', 403);
  if (error.message?.includes('SOLICITUD_CON_DATOS_DISTINTOS'))
    return fail(
      'La solicitud ya existe con otros datos. Cierra el formulario y vuelve a abrirlo.',
      409,
    );
  if (error.message?.includes('HORA_INICIADA'))
    return fail('No se puede reservar una hora que ya comenzó.', 409);
  if (error.message?.includes('FUERA_DE_HORARIO'))
    return fail('La reserva debe estar dentro del horario de atención.', 400);
  if (error.message?.includes('RECURSO_NO_DISPONIBLE'))
    return fail('La configuración de la cancha cambió. Actualiza la agenda.', 409);
  if (error.message?.includes('CANCELACION_REQUIERE_REVISION_PAGO'))
    return fail('Esta reserva requiere revisar sus pagos antes de cancelarla.', 409);
  return fail(
    'No se pudo guardar el cambio. Comprueba la conexión y la migración de reservas.',
    503,
  );
}
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const fecha = esquemaFecha.safeParse(query.get('fecha'));
  const days = query.get('days') ?? '1';
  if (!['1', '7'].includes(days)) return fail('Rango inválido.', 400);
  if (!fecha.success) return fail('Fecha inválida.', 400);
  try {
    const ctx = await context();
    if (!ctx) return fail('Inicia sesión con una cuenta del negocio.', 401);
    const range = rangoDia(fecha.data);
    if (days === '7')
      range.end = new Date(new Date(range.start).getTime() + 7 * 86400000).toISOString();
    const { data, error } = await ctx.db
      .from('reservas')
      .select('id,recurso_id,nombre_cliente,telefono_cliente,modalidad,inicio,fin,estado,total_centimos,adelanto_requerido_centimos,adelantos_verificados(importe_centimos,medio,referencia,verificado_en)',
      )
      .eq('negocio_id', ctx.negocioId)
      .lt('inicio', range.end)
      .gt('fin', range.start)
      .order('inicio');
    if (error) throw error;
    return Response.json(
      {
        data: data?.map((reserva) => ({
          ...reserva,
          adelantos_verificados: Array.isArray(reserva.adelantos_verificados)
            ? (reserva.adelantos_verificados[0] ?? null)
            : reserva.adelantos_verificados,
        })),
      },
      { headers },
    );
  } catch {
    return fail(
      'No se pudieron consultar las reservas. Revisa la conexión y la migración de agenda.',
      503,
    );
  }
}
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail('Origen no permitido.', 403);
  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Solicitud inválida.', 400);
  }
  const parsed = datosReserva.safeParse(body);
  if (!parsed.success) return fail('Revisa los datos de la reserva.', 400);
  try {
    const ctx = await context();
    if (!ctx) return fail('Inicia sesión con una cuenta del negocio.', 401);
    const input = parsed.data;
    const { data: recurso, error: errorRecurso } = await ctx.db
      .from('recursos')
      .select('id')
      .eq('id', input.recursoId)
      .eq('negocio_id', ctx.negocioId)
      .maybeSingle();
    if (errorRecurso) throw errorRecurso;
    if (!recurso) return fail('Cancha no disponible.', 404);
    const { data, error } = await ctx.db.rpc('crear_reserva_manual', {
      p_recurso_id: input.recursoId,
      p_fecha: input.fecha,
      p_hora_inicio: input.horaInicio,
      p_horas: input.horas,
      p_modalidad: input.modalidad,
      p_nombre_cliente: input.nombreCliente,
      p_telefono_cliente: input.telefonoCliente,
      p_solicitud_id: input.solicitudId,
    });
    if (error) return rpcFailure(error);
    return Response.json({ data: { id: data } }, { status: 201, headers });
  } catch {
    return fail(
      'No se pudo contactar con el servicio de reservas. Puedes reintentar la misma solicitud.',
      503,
    );
  }
}
export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return fail('Origen no permitido.', 403);
  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Solicitud inválida.', 400);
  }
  const parsed = z
    .union([
      z.object({ id: z.uuid(), accion: z.literal('cancelar').optional() }),
      z
        .object({
          id: z.uuid(),
          accion: z.literal('validar_adelanto'),
          medio: z.enum(['efectivo', 'yape', 'tarjeta', 'transferencia']),
          referencia: z.string().trim().max(120),
          solicitudId: z.uuid(),
          verificado: z.literal(true),
        })
        .refine((value) => value.medio === 'efectivo' || value.referencia.length > 0),
    ])
    .safeParse(body);
  if (!parsed.success) return fail('Reserva inválida.', 400);
  try {
    const ctx = await context();
    if (!ctx) return fail('Inicia sesión con una cuenta del negocio.', 401);
    const { data: reserva, error: readError } = await ctx.db
      .from('reservas')
      .select('id')
      .eq('id', parsed.data.id)
      .eq('negocio_id', ctx.negocioId)
      .maybeSingle();
    if (readError) throw readError;
    if (!reserva) return fail('Reserva no encontrada.', 404);
    const input = parsed.data;
    const { data, error } =
      input.accion === 'validar_adelanto'
        ? await ctx.db.rpc('validar_adelanto_manual', {
            p_reserva_id: input.id,
            p_medio: input.medio,
            p_referencia: input.referencia,
            p_solicitud_id: input.solicitudId,
          })
        : await ctx.db.rpc('cancelar_reserva_manual', { p_reserva_id: input.id });
    if (error) return rpcFailure(error);
    return Response.json({ data: { id: data } }, { headers });
  } catch {
    return fail(
      'No se pudo guardar el cambio. Comprueba la conexión y la migración de adelantos.',
      503,
    );
  }
}

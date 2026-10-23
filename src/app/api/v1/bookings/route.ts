import { z } from 'zod';
import { isSameOrigin } from '@/lib/same-origin';
import { authDatabase } from '@/lib/supabase/auth-server';
import { businessMembership } from '@/modules/auth/membership';
import { bookingInput, daySchema, dayRange } from '@/modules/bookings/contracts';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers });
async function context() {
  const db = await authDatabase();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) return null;
  if (!(await businessMembership(db, user.id))) return null;
  return { db, businessId: process.env.RESERVANIA_BUSINESS_ID! };
}
function rpcFailure(error: { code?: string; message?: string }) {
  if (error.message?.includes('GUEST_HOLD_EXPIRED'))
    return fail(
      'La reserva temporal venció. Revisa el pago recibido antes de crear una nueva reserva; no se guardó esta validación.',
      409,
    );
  if (error.message?.includes('DEPOSIT_ALREADY_VERIFIED'))
    return fail('El adelanto ya fue validado. Actualiza la agenda.', 409);
  if (error.message?.includes('BOOKING_NOT_PENDING'))
    return fail('La reserva ya no está pendiente. Actualiza la agenda.', 409);
  if (error.code === '23P01')
    return fail('Ese horario acaba de ser reservado. Actualiza la agenda y elige otro.', 409);
  if (error.code === '42501') return fail('No tienes permiso para esta operación.', 403);
  if (error.message?.includes('IDEMPOTENCY_MISMATCH'))
    return fail(
      'La solicitud ya existe con otros datos. Cierra el formulario y vuelve a abrirlo.',
      409,
    );
  if (error.message?.includes('PAST_BOOKING'))
    return fail('No se puede reservar una hora que ya comenzó.', 409);
  if (error.message?.includes('OUTSIDE_HOURS'))
    return fail('La reserva debe estar dentro del horario de atención.', 400);
  if (error.message?.includes('RESOURCE_UNAVAILABLE'))
    return fail('La configuración de la cancha cambió. Actualiza la agenda.', 409);
  if (error.message?.includes('CANCELLATION_REQUIRES_PAYMENT_REVIEW'))
    return fail('Esta reserva requiere revisar sus pagos antes de cancelarla.', 409);
  return fail(
    'No se pudo guardar el cambio. Comprueba la conexión y la migración de reservas.',
    503,
  );
}
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const date = daySchema.safeParse(query.get('date'));
  const days = query.get('days') ?? '1';
  if (!['1', '7'].includes(days)) return fail('Rango inválido.', 400);
  if (!date.success) return fail('Fecha inválida.', 400);
  try {
    const ctx = await context();
    if (!ctx) return fail('Inicia sesión con una cuenta del negocio.', 401);
    const range = dayRange(date.data);
    if (days === '7')
      range.end = new Date(new Date(range.start).getTime() + 7 * 86400000).toISOString();
    const { data, error } = await ctx.db
      .from('bookings')
      .select(
        'id,resource_id,customer_name,customer_phone,modality,starts_at,ends_at,status,total_cents,deposit_due_cents,booking_payments(amount_cents,method,reference,verified_at)',
      )
      .eq('business_id', ctx.businessId)
      .lt('starts_at', range.end)
      .gt('ends_at', range.start)
      .order('starts_at');
    if (error) throw error;
    return Response.json(
      {
        data: data?.map((booking) => ({
          ...booking,
          booking_payments: Array.isArray(booking.booking_payments)
            ? (booking.booking_payments[0] ?? null)
            : booking.booking_payments,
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
  const parsed = bookingInput.safeParse(body);
  if (!parsed.success) return fail('Revisa los datos de la reserva.', 400);
  try {
    const ctx = await context();
    if (!ctx) return fail('Inicia sesión con una cuenta del negocio.', 401);
    const input = parsed.data;
    const { data: resource, error: resourceError } = await ctx.db
      .from('resources')
      .select('id')
      .eq('id', input.resourceId)
      .eq('business_id', ctx.businessId)
      .maybeSingle();
    if (resourceError) throw resourceError;
    if (!resource) return fail('Cancha no disponible.', 404);
    const { data, error } = await ctx.db.rpc('create_manual_booking', {
      p_resource_id: input.resourceId,
      p_date: input.date,
      p_start_hour: input.startHour,
      p_hours: input.hours,
      p_modality: input.modality,
      p_customer_name: input.customerName,
      p_customer_phone: input.customerPhone,
      p_request_id: input.requestId,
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
      z.object({ id: z.uuid(), action: z.literal('cancel').optional() }),
      z
        .object({
          id: z.uuid(),
          action: z.literal('verify_deposit'),
          method: z.enum(['cash', 'yape', 'card', 'transfer']),
          reference: z.string().trim().max(120),
          requestId: z.uuid(),
          verified: z.literal(true),
        })
        .refine((value) => value.method === 'cash' || value.reference.length > 0),
    ])
    .safeParse(body);
  if (!parsed.success) return fail('Reserva inválida.', 400);
  try {
    const ctx = await context();
    if (!ctx) return fail('Inicia sesión con una cuenta del negocio.', 401);
    const { data: booking, error: readError } = await ctx.db
      .from('bookings')
      .select('id')
      .eq('id', parsed.data.id)
      .eq('business_id', ctx.businessId)
      .maybeSingle();
    if (readError) throw readError;
    if (!booking) return fail('Reserva no encontrada.', 404);
    const input = parsed.data;
    const { data, error } =
      input.action === 'verify_deposit'
        ? await ctx.db.rpc('verify_manual_deposit', {
            p_booking_id: input.id,
            p_method: input.method,
            p_reference: input.reference,
            p_request_id: input.requestId,
          })
        : await ctx.db.rpc('cancel_manual_booking', { p_booking_id: input.id });
    if (error) return rpcFailure(error);
    return Response.json({ data: { id: data } }, { headers });
  } catch {
    return fail(
      'No se pudo guardar el cambio. Comprueba la conexión y la migración de adelantos.',
      503,
    );
  }
}

import { z } from 'zod';
import { serverDatabase } from '@/lib/supabase/server';
import { bookingInput } from '@/modules/bookings/contracts';
import { isSameOrigin } from '@/lib/same-origin';
const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
const fail = (error: string, status = 400) => Response.json({ error }, { status, headers });
const token = z.string().regex(/^[a-f0-9]{64}$/);
const createInput = bookingInput.omit({ requestId: true }).extend({ token });
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail('Origen no permitido.', 403);
  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Solicitud inválida.');
  }
  const parsed = createInput.safeParse(body);
  if (!parsed.success) return fail('Revisa los datos de la reserva.');
  try {
    const db = serverDatabase();
    if (!db) throw new Error();
    const input = parsed.data;
    const { data, error } = await db.rpc('create_guest_booking', {
      p_resource_id: input.resourceId,
      p_date: input.date,
      p_start_hour: input.startHour,
      p_hours: input.hours,
      p_modality: input.modality,
      p_customer_name: input.customerName,
      p_customer_phone: input.customerPhone,
      p_token: input.token,
    });
    if (error) {
      if (['42883', '42P01', '42703', 'PGRST202'].includes(error.code))
        return fail(
          'Las reservas de invitado necesitan completar su configuración en Supabase. El administrador debe aplicar la migración de reparación del checkout.',
          503,
        );
      if (error.message.includes('RESOURCE_UNAVAILABLE'))
        return fail('Esta cancha ya no está disponible para reservar.', 409);
      if (error.message.includes('INVALID_REQUEST'))
        return fail('Revisa el nombre, teléfono y modalidad de la reserva.');
      if (error.code === '23P01') return fail('Ese horario ya no está libre. Elige otro.', 409);
      if (error.message.includes('GUEST_LIMIT'))
        return fail('Alcanzaste el límite de solicitudes por hora. Inténtalo más tarde.', 429);
      if (error.message.includes('INVALID_DATE'))
        return fail('Elige una hora futura dentro de los próximos 90 días.');
      if (error.message.includes('OUTSIDE_HOURS'))
        return fail('La duración supera el horario del negocio.');
      if (error.message.includes('IDEMPOTENCY_MISMATCH'))
        return fail('Esta solicitud ya existe con otros datos. Consulta tu reserva.', 409);
      throw error;
    }
    return Response.json({ data }, { headers, status: 201 });
  } catch {
    return fail(
      'No se pudo completar la reserva. Reintenta la misma solicitud; si persiste, contacta con el negocio.',
      503,
    );
  }
}
export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return fail('Origen no permitido.', 403);
  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Solicitud inválida.');
  }
  const input = z.object({ id: z.uuid(), token }).safeParse(body);
  if (!input.success) return fail('Enlace privado inválido.', 404);
  try {
    const db = serverDatabase();
    if (!db) throw new Error();
    const { data, error } = await db.rpc('get_guest_booking', {
      p_id: input.data.id,
      p_token: input.data.token,
    });
    if (error) {
      if (error.message.includes('ACCESS_DENIED')) return fail('Enlace privado inválido.', 404);
      throw error;
    }
    return Response.json({ data }, { headers });
  } catch {
    return fail('No se pudo consultar la reserva. Reintenta en unos momentos.', 503);
  }
}

import { z } from 'zod';
import { basePublica } from '@/lib/supabase/server';
import { datosReserva } from '@/modules/reservas/contratos';
import { isSameOrigin } from '@/lib/same-origin';
const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
const fail = (error: string, status = 400) => Response.json({ error }, { status, headers });
const token = z.string().regex(/^[a-f0-9]{64}$/);
const createInput = datosReserva.omit({ solicitudId: true }).extend({ token });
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
    const db = basePublica();
    if (!db) throw new Error();
    const input = parsed.data;
    const { data, error } = await db.rpc('crear_reserva_invitado', {
      p_recurso_id: input.recursoId,
      p_fecha: input.fecha,
      p_hora_inicio: input.horaInicio,
      p_horas: input.horas,
      p_modalidad: input.modalidad,
      p_nombre_cliente: input.nombreCliente,
      p_telefono_cliente: input.telefonoCliente,
      p_token: input.token,
    });
    if (error) {
      if (['42883', '42P01', '42703', 'PGRST202'].includes(error.code))
        return fail(
          'Las reservas de invitado necesitan completar su configuración en Supabase. El administrador debe aplicar las migraciones de reparación y del modelo en español.',
          503,
        );
      if (error.message.includes('RECURSO_NO_DISPONIBLE'))
        return fail('Esta cancha ya no está disponible para reservar.', 409);
      if (error.message.includes('SOLICITUD_INVALIDA'))
        return fail('Revisa el nombre, teléfono y modalidad de la reserva.');
      if (error.code === '23P01') return fail('Ese horario ya no está libre. Elige otro.', 409);
      if (error.message.includes('LIMITE_INVITADO'))
        return fail('Alcanzaste el límite de solicitudes por hora. Inténtalo más tarde.', 429);
      if (error.message.includes('FECHA_INVALIDA'))
        return fail('Elige una hora futura dentro de los próximos 90 días.');
      if (error.message.includes('FUERA_DE_HORARIO'))
        return fail('La duración supera el horario del negocio.');
      if (error.message.includes('SOLICITUD_CON_DATOS_DISTINTOS'))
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
    const db = basePublica();
    if (!db) throw new Error();
    const { data, error } = await db.rpc('consultar_reserva_invitado', {
      p_id: input.data.id,
      p_token: input.data.token,
    });
    if (error) {
      if (error.message.includes('ACCESO_DENEGADO')) return fail('Enlace privado inválido.', 404);
      throw error;
    }
    return Response.json({ data }, { headers });
  } catch {
    return fail('No se pudo consultar la reserva. Reintenta en unos momentos.', 503);
  }
}

import { z } from 'zod';
import { falla, leerJson, ok } from '@/lib/http';
import { usuarioActual } from '@/lib/sesion';
import { errorDeBase } from '@/modules/citas/contratos';
import { configNiubiz, importeNiubiz, tokenSeguridad, tokenSesion } from '@/modules/pagos/niubiz';
import { origenApp } from '@/modules/pagos/origen';
export const dynamic = 'force-dynamic';

// Abre un intento de pago: número de compra nuevo + token de sesión Niubiz.
// Devuelve lo necesario para VisanetCheckout.configure. El importe sale de la cita guardada.
export async function POST(request: Request) {
  const leido = await leerJson(request);
  if ('respuesta' in leido) return leido.respuesta;
  const parsed = z.object({ citaId: z.uuid() }).safeParse(leido.body);
  if (!parsed.success) return falla('Solicitud inválida.');
  const cfg = configNiubiz();
  if (!cfg) return falla('El pago en línea no está configurado todavía.', 503);
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión para pagar.', 401);

  const { data, error } = await sesion.db.rpc('iniciar_pago', { p_cita_id: parsed.data.citaId });
  if (error) {
    const e = errorDeBase(error);
    return e ? falla(e.mensaje, e.estado) : falla('No se pudo iniciar el pago.', 503);
  }
  const intento = data as {
    numero_compra: number;
    importe_centimos: number;
    vence_en: string;
    hora_servidor: string;
    correo: string;
    nombres: string;
    apellidos: string;
    telefono: string;
    dias_registrado: number;
  };
  try {
    const acceso = await tokenSeguridad(cfg);
    const { sessionKey } = await tokenSesion(cfg, acceso, {
      centimos: intento.importe_centimos,
      ipCliente: ipCliente(request),
      correo: intento.correo,
      clienteId: sesion.user.id,
      diasRegistrado: intento.dias_registrado,
      telefono: intento.telefono,
    });
    const origen = origenApp(request);
    const restante = Date.parse(intento.vence_en) - Date.parse(intento.hora_servidor);
    return ok({
      checkoutJs: cfg.checkoutJs,
      configuracion: {
        sessiontoken: sessionKey,
        channel: 'web',
        merchantid: cfg.merchantId,
        purchasenumber: String(intento.numero_compra),
        amount: importeNiubiz(intento.importe_centimos).toFixed(2),
        expirationminutes: String(Math.max(1, Math.ceil(restante / 60000))),
        timeouturl: `${origen}/mis-citas/${parsed.data.citaId}?pago=tiempo`,
        merchantname: 'NUBA',
        formbuttoncolor: '#0f766e',
        // Niubiz envía aquí el transactionToken (POST de formulario).
        action: `${origen}/api/v1/pagos/niubiz/respuesta?numero=${intento.numero_compra}`,
        method: 'POST',
        cardholdername: limpiarNombre(intento.nombres),
        cardholderlastname: limpiarNombre(intento.apellidos),
        cardholderemail: intento.correo.length <= 25 ? intento.correo : undefined,
      },
    });
  } catch (e) {
    // Solo identificadores de diagnóstico: nunca tokens ni credenciales.
    console.warn('[niubiz-sesion]', e instanceof Error ? e.message : 'desconocido');
    return falla('La pasarela de pago no respondió. Inténtalo nuevamente en unos segundos.', 502);
  }
}

function ipCliente(request: Request) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip');
  return ip && ip.length <= 45 ? ip : '127.0.0.1';
}
// Niubiz admite hasta 25 caracteres sin caracteres especiales.
function limpiarNombre(valor: string) {
  const limpio = valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z ]/g, '')
    .trim()
    .slice(0, 25);
  return limpio || undefined;
}

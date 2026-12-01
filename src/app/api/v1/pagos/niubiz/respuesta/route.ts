import { baseServidorPagos } from '@/lib/supabase/servidor-pagos';
import { autorizar, configNiubiz, tokenSeguridad } from '@/modules/pagos/niubiz';
import { origenApp } from '@/modules/pagos/origen';
export const dynamic = 'force-dynamic';

// Niubiz envía aquí el formulario (transactionToken, customerEmail, channel) cuando el
// paciente completa sus datos de tarjeta. Es un POST de navegación desde la pasarela: no
// trae la cookie de sesión (SameSite=Lax), así que la seguridad la da la autorización con
// Niubiz y el importe guardado en la base, nunca datos del formulario.
// Plan 3.3: repetir el envío o recargar no produce otro cargo (estado del intento + idempotencia en BD).
export async function POST(request: Request) {
  const origen = origenApp(request);
  const ir = (ruta: string) =>
    new Response(null, {
      status: 303,
      headers: { Location: `${origen}${ruta}`, 'Cache-Control': 'no-store' },
    });

  const numero = new URL(request.url).searchParams.get('numero');
  if (!numero || !/^\d{1,12}$/.test(numero)) return ir('/mis-citas?pago=invalido');
  const db = baseServidorPagos();
  const cfg = configNiubiz();
  if (!db || !cfg) return ir('/mis-citas?pago=no_configurado');

  const { data: intento, error } = await db.rpc('datos_pago', { p_numero_compra: Number(numero) });
  if (error || !intento) return ir('/mis-citas?pago=invalido');
  const { cita_id, importe_centimos, estado } = intento as {
    cita_id: string;
    importe_centimos: number;
    estado: string;
  };
  const destino = (resultado: string) => ir(`/mis-citas/${cita_id}?pago=${resultado}`);
  if (estado !== 'iniciado') return destino(estado === 'autorizado' ? 'aprobado' : 'rechazado');

  let token: FormDataEntryValue | null = null;
  try {
    token = (await request.formData()).get('transactionToken');
  } catch {}
  if (typeof token !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(token)) return destino('cancelado');

  let resultado;
  try {
    const acceso = await tokenSeguridad(cfg);
    resultado = await autorizar(cfg, acceso, {
      transactionToken: token,
      numeroCompra: Number(numero),
      centimos: importe_centimos,
    });
  } catch (e) {
    console.warn('[niubiz-autorizacion]', e instanceof Error ? e.message : 'desconocido');
    return destino('verificando');
  }
  // Sin respuesta interpretable (timeout/5xx) no se marca nada: el intento queda para verificar.
  if (!resultado.definitivo) return destino('verificando');

  const { data: registrado, error: errorRegistro } = await db.rpc('registrar_resultado_pago', {
    p_numero_compra: Number(numero),
    p_aprobado: resultado.aprobado,
    p_datos: resultado.datos,
  });
  if (errorRegistro) {
    // Niubiz ya respondió pero no pudimos guardarlo: requiere conciliación manual.
    console.error('[niubiz-registro]', {
      numero,
      aprobado: resultado.aprobado,
      codigo: errorRegistro.code,
    });
    return destino('verificando');
  }
  const estadoCita = (registrado as { estado_cita: string }).estado_cita;
  if (!resultado.aprobado) return destino('rechazado');
  return destino(estadoCita === 'pago_por_revisar' ? 'revision' : 'aprobado');
}

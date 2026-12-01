// Integración con Niubiz «Botón de pago web». Solo servidor.
// Flujo: token de seguridad → token de sesión → formulario (checkout.js) → autorización.
// Documentación: https://desarrolladores.niubiz.com.pe (Botón de Pago Web, API de Autorización).
// Nunca se reciben ni guardan datos completos de tarjeta: el formulario de Niubiz los captura.
//
// NIUBIZ_ENTORNO=simulado: pasarela falsa para desarrollo sin credenciales. Recorre el mismo
// flujo (botón → formulario → POST al «action» → autorización → confirmación), pero las
// respuestas las genera fetchSimulado. Nunca se activa en producción.

type Entorno = 'sandbox' | 'produccion' | 'simulado';
const HOSTS: Record<Entorno, string> = {
  sandbox: 'https://apisandbox.vnforappstest.com',
  produccion: 'https://apiprod.vnforapps.com',
  simulado: 'https://niubiz.simulado',
};
const CHECKOUT_JS: Record<Entorno, string> = {
  sandbox: 'https://static-content-qas.vnforapps.com/v2/js/checkout.js?qa=true',
  produccion: 'https://static-content.vnforapps.com/v2/js/checkout.js',
  simulado: '/niubiz-simulado.js',
};

export type ConfigNiubiz = {
  entorno: Entorno;
  merchantId: string;
  usuario: string;
  clave: string;
  host: string;
  checkoutJs: string;
};

export function configNiubiz(
  env: Record<string, string | undefined> = process.env,
): ConfigNiubiz | null {
  if (env.NIUBIZ_ENTORNO === 'simulado') {
    if (env.NODE_ENV === 'production') return null; // jamás una pasarela falsa en producción
    return {
      entorno: 'simulado',
      merchantId: '000000000',
      usuario: 'simulado',
      clave: 'simulado',
      host: HOSTS.simulado,
      checkoutJs: CHECKOUT_JS.simulado,
    };
  }
  const entorno: Entorno = env.NIUBIZ_ENTORNO === 'produccion' ? 'produccion' : 'sandbox';
  const merchantId = env.NIUBIZ_MERCHANT_ID?.trim();
  const usuario = env.NIUBIZ_USUARIO?.trim();
  const clave = env.NIUBIZ_CLAVE;
  if (!merchantId || !/^\d{9}$/.test(merchantId) || !usuario || !clave) return null;
  return {
    entorno,
    merchantId,
    usuario,
    clave,
    host: HOSTS[entorno],
    checkoutJs: env.NIUBIZ_CHECKOUT_JS?.trim() || CHECKOUT_JS[entorno],
  };
}

export class ErrorNiubiz extends Error {
  constructor(
    public paso: 'seguridad' | 'sesion' | 'autorizacion',
    public estadoHttp: number,
  ) {
    super(`NIUBIZ_${paso.toUpperCase()}_${estadoHttp}`);
  }
}

/** Importe Niubiz «####.##» a partir de céntimos. */
export const importeNiubiz = (centimos: number) => Number((centimos / 100).toFixed(2));

/** 1. Token de acceso (válido 60 min). Respuesta en texto plano. */
export async function tokenSeguridad(cfg: ConfigNiubiz, f: typeof fetch = transporte(cfg)) {
  const res = await f(`${cfg.host}/api.security/v1/security`, {
    method: 'GET',
    headers: { Authorization: `Basic ${btoa(`${cfg.usuario}:${cfg.clave}`)}` },
    signal: AbortSignal.timeout(20000),
    cache: 'no-store',
  });
  const texto = (await res.text()).trim();
  if (!res.ok || !texto) throw new ErrorNiubiz('seguridad', res.status);
  return texto;
}

export type DatosSesion = {
  centimos: number;
  ipCliente: string;
  correo: string;
  clienteId: string;
  diasRegistrado: number;
  telefono?: string;
};

/** 2. Token de sesión (un solo uso). Incluye los MDD de antifraude exigidos. */
export async function tokenSesion(
  cfg: ConfigNiubiz,
  acceso: string,
  d: DatosSesion,
  f: typeof fetch = transporte(cfg),
) {
  const telefono = d.telefono?.replace(/[^0-9]/g, '').slice(0, 15);
  const res = await f(`${cfg.host}/api.ecommerce/v2/ecommerce/token/session/${cfg.merchantId}`, {
    method: 'POST',
    headers: { Authorization: acceso, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      channel: 'web',
      amount: importeNiubiz(d.centimos),
      antifraud: {
        clientIp: d.ipCliente,
        merchantDefineData: {
          MDD4: d.correo.slice(0, 80),
          MDD32: d.clienteId.slice(0, 80),
          MDD75: 'Registrado',
          MDD77: Math.max(0, Math.floor(d.diasRegistrado)),
        },
      },
      dataMap: {
        cardholderCountry: 'PE',
        ...(telefono ? { cardholderPhoneNumber: telefono } : {}),
      },
    }),
    signal: AbortSignal.timeout(20000),
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => null)) as {
    sessionKey?: string;
    expirationTime?: number;
  } | null;
  if (!res.ok || !body?.sessionKey) throw new ErrorNiubiz('sesion', res.status);
  return { sessionKey: body.sessionKey, expiraEn: body.expirationTime ?? null };
}

export type ResultadoAutorizacion = {
  /** true solo con ACTION_CODE 000. */
  aprobado: boolean;
  /** false cuando no hubo respuesta interpretable (timeout, 5xx): el intento queda pendiente de verificar. */
  definitivo: boolean;
  datos: {
    codigo_accion?: string;
    descripcion_accion?: string;
    transaccion_id?: string;
    codigo_autorizacion?: string;
    tarjeta?: string;
    marca?: string;
    fecha_transaccion?: string;
  };
};

type MapaNiubiz = Record<string, string | undefined>;

export function interpretarAutorizacion(estadoHttp: number, body: unknown): ResultadoAutorizacion {
  const b = (body ?? {}) as {
    dataMap?: MapaNiubiz;
    data?: MapaNiubiz;
    order?: { transactionDate?: string };
  };
  const m = b.dataMap ?? b.data;
  if (!m?.ACTION_CODE) return { aprobado: false, definitivo: false, datos: {} };
  const datos = {
    codigo_accion: m.ACTION_CODE,
    descripcion_accion: m.ACTION_DESCRIPTION,
    transaccion_id: m.TRANSACTION_ID,
    codigo_autorizacion: m.AUTHORIZATION_CODE,
    tarjeta: m.CARD,
    marca: m.BRAND,
    fecha_transaccion: m.TRANSACTION_DATE ?? b.order?.transactionDate,
  };
  const aprobado =
    estadoHttp >= 200 &&
    estadoHttp < 300 &&
    m.ACTION_CODE === '000' &&
    (!m.STATUS || m.STATUS === 'Authorized');
  return { aprobado, definitivo: true, datos };
}

/** 4. Autorización con el transactionToken que Niubiz envía al «action». El importe sale de la BD. */
export async function autorizar(
  cfg: ConfigNiubiz,
  acceso: string,
  p: { transactionToken: string; numeroCompra: number; centimos: number },
  f: typeof fetch = transporte(cfg),
): Promise<ResultadoAutorizacion> {
  let res: Response;
  try {
    res = await f(`${cfg.host}/api.authorization/v3/authorization/ecommerce/${cfg.merchantId}`, {
      method: 'POST',
      headers: { Authorization: acceso, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'web',
        captureType: 'manual',
        countable: true,
        order: {
          tokenId: p.transactionToken,
          purchaseNumber: String(p.numeroCompra),
          amount: importeNiubiz(p.centimos),
          currency: 'PEN',
        },
      }),
      signal: AbortSignal.timeout(65000),
      cache: 'no-store',
    });
  } catch {
    return { aprobado: false, definitivo: false, datos: {} };
  }
  return interpretarAutorizacion(res.status, await res.json().catch(() => null));
}

const transporte = (cfg: ConfigNiubiz): typeof fetch =>
  cfg.entorno === 'simulado' ? fetchSimulado : fetch;

/**
 * Imita las tres API de Niubiz. El resultado depende del transactionToken que envía el
 * formulario simulado: SIMOK-… aprobado, SIMNO-… denegado (191), SIMTO-… sin respuesta.
 */
export const fetchSimulado: typeof fetch = async (entrada, init) => {
  const url = String(entrada);
  await new Promise((r) => setTimeout(r, 300));
  if (url.includes('/api.security/')) return new Response('token-simulado', { status: 201 });
  if (url.includes('/token/session/')) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const sessionKey = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    return Response.json({ sessionKey, expirationTime: Date.now() + 20 * 60000 });
  }
  if (url.includes('/api.authorization/')) {
    const { order } = JSON.parse(String(init?.body ?? '{}')) as {
      order?: { tokenId?: string; purchaseNumber?: string; amount?: number };
    };
    const token = order?.tokenId ?? '';
    if (token.startsWith('SIMTO-')) throw new Error('timeout simulado');
    const ahora = new Date();
    const fecha = [
      ahora.getFullYear() % 100,
      ahora.getMonth() + 1,
      ahora.getDate(),
      ahora.getHours(),
      ahora.getMinutes(),
      ahora.getSeconds(),
    ]
      .map((n) => String(n).padStart(2, '0'))
      .join('');
    const comun = {
      CARD: '455170******8059',
      BRAND: 'visa',
      TRANSACTION_DATE: fecha,
      TRANSACTION_ID: `SIM${order?.purchaseNumber ?? ''}`,
      AMOUNT: String(order?.amount ?? ''),
      CURRENCY: '0604',
    };
    if (token.startsWith('SIMOK-'))
      return Response.json({
        order: { transactionDate: fecha, purchaseNumber: order?.purchaseNumber },
        dataMap: {
          ...comun,
          ACTION_CODE: '000',
          STATUS: 'Authorized',
          ACTION_DESCRIPTION: 'Aprobado y completado con exito (simulado)',
          AUTHORIZATION_CODE: String(Math.floor(100000 + Math.random() * 900000)),
        },
      });
    return Response.json(
      {
        errorCode: 400,
        errorMessage: 'Not Authorized',
        data: {
          ...comun,
          ACTION_CODE: '191',
          STATUS: 'Not Authorized',
          ACTION_DESCRIPTION: 'Contactar con entidad emisora de su tarjeta (simulado)',
        },
      },
      { status: 400 },
    );
  }
  return new Response('Not Found', { status: 404 });
};

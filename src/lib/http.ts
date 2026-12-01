import { isSameOrigin } from '@/lib/same-origin';

export const CABECERAS_PRIVADAS = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
};

export const ok = (data: unknown, status = 200) =>
  Response.json({ data }, { status, headers: CABECERAS_PRIVADAS });
export const falla = (error: string, status = 400) =>
  Response.json({ error }, { status, headers: CABECERAS_PRIVADAS });

/** Lee JSON de una petición del mismo origen; devuelve una Response de error si no corresponde. */
export async function leerJson(
  request: Request,
): Promise<{ body: unknown } | { respuesta: Response }> {
  if (!isSameOrigin(request)) return { respuesta: falla('Origen no permitido.', 403) };
  try {
    return { body: await request.json() };
  } catch {
    return { respuesta: falla('Solicitud inválida.') };
  }
}

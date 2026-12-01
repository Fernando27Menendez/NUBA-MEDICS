/**
 * Origen público de la app para las URL que se entregan a Niubiz (action, timeouturl).
 * En producción define APP_ORIGIN (p. ej. https://nuba.pe); en local se usa el Host de la petición.
 */
export function origenApp(request: Request) {
  const configurado = process.env.APP_ORIGIN;
  if (configurado) return new URL(configurado).origin;
  const url = new URL(request.url);
  const host = request.headers.get('host') ?? url.host;
  return `${url.protocol}//${host}`;
}

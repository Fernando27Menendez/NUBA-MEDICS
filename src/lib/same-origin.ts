// Next.js may reconstruct request.url with localhost even when the browser uses
// 127.0.0.1. Host retains the destination authority sent by the browser.
// Forwarded headers are not trusted here. Behind a reverse proxy, set APP_ORIGIN.
export function isSameOrigin(request: Request) {
  const rawOrigin = request.headers.get('origin');
  if (!rawOrigin || rawOrigin === 'null') return false;
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  try {
    const origin = new URL(rawOrigin);
    if (!['http:', 'https:'].includes(origin.protocol) || origin.origin !== rawOrigin) return false;
    const configured = process.env.APP_ORIGIN;
    if (configured) return origin.origin === new URL(configured).origin;
    const url = new URL(request.url);
    const host = request.headers.get('host') ?? url.host;
    return origin.protocol === url.protocol && origin.host === host.toLowerCase();
  } catch {
    return false;
  }
}

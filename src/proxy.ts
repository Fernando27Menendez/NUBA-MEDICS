import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Renueva la cookie de sesión de Supabase en cada página y protege las rutas privadas.
// El panel vuelve a verificar la membresía en su layout (falla cerrado).
const PRIVADAS = ['/mis-citas', '/perfil', '/panel'];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const ruta = request.nextUrl.pathname;
  const privada = PRIVADAS.some((p) => ruta === p || ruta.startsWith(`${p}/`));
  const aAcceso = () => {
    const destino = new URL(
      ruta.startsWith('/panel') ? '/centro/acceso' : '/iniciar-sesion',
      request.url,
    );
    if (!ruta.startsWith('/panel')) destino.searchParams.set('siguiente', ruta);
    const r = NextResponse.redirect(destino);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    r.headers.set('Cache-Control', 'private, no-store');
    return r;
  };
  if (!url || !key) return privada ? aAcceso() : response;

  const db = createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  let conUsuario = false;
  try {
    const {
      data: { user },
    } = await db.auth.getUser();
    conUsuario = Boolean(user);
  } catch {}
  if (privada && !conUsuario) return aAcceso();
  if (privada) response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  // Páginas, no API ni archivos estáticos. La respuesta de Niubiz llega a /api y no pasa por aquí.
  matcher: ['/((?!api/|_next/static|_next/image|favicon.ico).*)'],
};

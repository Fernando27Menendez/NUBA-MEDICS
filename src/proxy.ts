import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { membresiaNegocio } from '@/modules/autenticacion/membresia';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const login = request.nextUrl.pathname === '/negocio/login';
  const denied = () => {
    const target = new URL('/negocio/login', request.url);
    target.searchParams.set('acceso', 'requerido');
    const result = NextResponse.redirect(target);
    response.cookies.getAll().forEach((cookie) => result.cookies.set(cookie));
    result.headers.set('Cache-Control', 'private, no-store');
    return result;
  };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return login ? response : denied();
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
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  try {
    const {
      data: { user },
      error,
    } = await db.auth.getUser();
    if (!login && (error || !user || !(await membresiaNegocio(db, user.id)))) return denied();
  } catch {
    if (!login) return denied();
  }
  // Forward refreshed cookies to the Server Components, preserving outgoing cookies.
  const forwarded = NextResponse.next({ request });
  response.cookies.getAll().forEach((cookie) => forwarded.cookies.set(cookie));
  forwarded.headers.set('Cache-Control', 'private, no-store');
  return forwarded;
}

export const config = {
  matcher: [
    '/negocio/:path*',
    '/canchas/:path*',
    '/reservas/:path*',
    '/pagos/:path*',
    '/configuracion/:path*',
  ],
};

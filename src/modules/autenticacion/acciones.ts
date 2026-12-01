'use server';
import { redirect } from 'next/navigation';
import { baseAutenticada } from '@/lib/supabase/auth-server';
import { membresiaNegocio } from './membresia';
import { errorInicioSesion } from './error-inicio-sesion';

export async function iniciarSesionNegocio(_previous: { message: string }, form: FormData) {
  const email = form.get('email');
  const password = form.get('password');
  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !email.trim() ||
    !password ||
    email.length > 254 ||
    password.length > 1024
  )
    return { message: 'Introduce tu correo y contraseña.' };
  try {
    const db = await baseAutenticada();
    const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) {
      // Log only SDK diagnostic identifiers, never credentials, tokens or raw responses.
      console.warn('[negocio-login]', {
        code: error?.code,
        status: error?.status,
        type: error?.name,
      });
      return { message: errorInicioSesion(error) };
    }
    let member;
    try {
      member = await membresiaNegocio(db, data.user.id);
    } catch (error) {
      await db.auth.signOut({ scope: 'local' });
      throw error;
    }
    if (!member) {
      await db.auth.signOut({ scope: 'local' });
      return { message: 'Tu cuenta no tiene acceso a este negocio. Contacta al administrador.' };
    }
  } catch {
    return { message: 'No se pudo verificar el acceso. Inténtalo nuevamente en unos momentos.' };
  }
  redirect('/negocio');
}

export async function cerrarSesionNegocio() {
  const db = await baseAutenticada();
  const { error } = await db.auth.signOut({ scope: 'local' });
  if (error) throw new Error('No se pudo cerrar sesión. Inténtalo nuevamente.');
  redirect('/negocio/login');
}

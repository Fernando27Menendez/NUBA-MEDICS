'use server';
import { redirect } from 'next/navigation';
import { authDatabase } from '@/lib/supabase/auth-server';
import { businessMembership } from './membership';
import { loginError } from './login-error';

export async function businessLogin(_previous: { message: string }, form: FormData) {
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
    const db = await authDatabase();
    const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) {
      // Log only SDK diagnostic identifiers, never credentials, tokens or raw responses.
      console.warn('[business-login]', {
        code: error?.code,
        status: error?.status,
        type: error?.name,
      });
      return { message: loginError(error) };
    }
    let member;
    try {
      member = await businessMembership(db, data.user.id);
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

export async function businessLogout() {
  const db = await authDatabase();
  const { error } = await db.auth.signOut({ scope: 'local' });
  if (error) throw new Error('No se pudo cerrar sesión. Inténtalo nuevamente.');
  redirect('/negocio/login');
}

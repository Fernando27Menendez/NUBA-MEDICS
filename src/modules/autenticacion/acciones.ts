'use server';
import { redirect } from 'next/navigation';
import { baseAutenticada } from '@/lib/supabase/auth-server';
import { membresiaCentro, rutaSegura } from '@/lib/sesion';
import { errorInicioSesion } from './error-inicio-sesion';

type Estado = { message: string };

function credenciales(form: FormData) {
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
    return null;
  return { email: email.trim(), password };
}

/** Acceso del personal del centro: exige membresía; si no la tiene, cierra la sesión creada. */
export async function iniciarSesionCentro(_previo: Estado, form: FormData): Promise<Estado> {
  const c = credenciales(form);
  if (!c) return { message: 'Introduce tu correo y contraseña.' };
  try {
    const db = await baseAutenticada();
    const { data, error } = await db.auth.signInWithPassword(c);
    if (error || !data.user) {
      // Solo identificadores de diagnóstico; nunca credenciales ni tokens.
      console.warn('[centro-login]', {
        code: error?.code,
        status: error?.status,
        type: error?.name,
      });
      return { message: errorInicioSesion(error) };
    }
    let miembro;
    try {
      miembro = await membresiaCentro(db, data.user.id);
    } catch (error) {
      await db.auth.signOut({ scope: 'local' });
      throw error;
    }
    if (!miembro) {
      await db.auth.signOut({ scope: 'local' });
      return { message: 'Tu cuenta no tiene acceso a ningún centro. Contacta al equipo de NUBA.' };
    }
  } catch {
    return { message: 'No se pudo verificar el acceso. Inténtalo nuevamente en unos momentos.' };
  }
  redirect('/panel');
}

/** Acceso de pacientes. Vuelve a la página desde la que se pidió iniciar sesión. */
export async function iniciarSesionPaciente(_previo: Estado, form: FormData): Promise<Estado> {
  const c = credenciales(form);
  if (!c) return { message: 'Introduce tu correo y contraseña.' };
  try {
    const db = await baseAutenticada();
    const { data, error } = await db.auth.signInWithPassword(c);
    if (error || !data.user) {
      console.warn('[paciente-login]', {
        code: error?.code,
        status: error?.status,
        type: error?.name,
      });
      return { message: errorInicioSesion(error) };
    }
  } catch {
    return { message: 'No se pudo iniciar sesión. Inténtalo nuevamente en unos momentos.' };
  }
  redirect(rutaSegura(form.get('siguiente'), '/mis-citas'));
}

export async function registrarPaciente(_previo: Estado, form: FormData): Promise<Estado> {
  const c = credenciales(form);
  if (!c) return { message: 'Introduce tu correo y una contraseña.' };
  if (c.password.length < 8) return { message: 'La contraseña debe tener al menos 8 caracteres.' };
  if (form.get('terminos') !== 'si')
    return {
      message: 'Debes aceptar los términos y la política de privacidad para crear tu cuenta.',
    };
  let conSesion = false;
  try {
    const db = await baseAutenticada();
    const { data, error } = await db.auth.signUp(c);
    if (error) {
      console.warn('[paciente-registro]', {
        code: error.code,
        status: error.status,
        type: error.name,
      });
      if (error.code === 'user_already_exists')
        return { message: 'Ya existe una cuenta con ese correo. Inicia sesión.' };
      if (error.code === 'weak_password') return { message: 'Elige una contraseña más segura.' };
      return { message: errorInicioSesion(error) };
    }
    conSesion = Boolean(data.session);
  } catch {
    return { message: 'No se pudo crear la cuenta. Inténtalo nuevamente en unos momentos.' };
  }
  // Si Supabase exige confirmar el correo, todavía no hay sesión.
  if (!conSesion)
    return {
      message:
        'Te enviamos un correo para confirmar tu cuenta. Después inicia sesión para completar tus datos.',
    };
  redirect(`/perfil?siguiente=${encodeURIComponent(rutaSegura(form.get('siguiente'), '/'))}`);
}

export async function cerrarSesion(form: FormData) {
  const db = await baseAutenticada();
  await db.auth.signOut({ scope: 'local' });
  redirect(rutaSegura(form.get('destino'), '/'));
}

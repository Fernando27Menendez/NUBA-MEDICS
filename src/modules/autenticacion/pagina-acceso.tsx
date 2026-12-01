'use client';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { useState, useActionState } from 'react';
import { iniciarSesionNegocio } from './acciones';
import { Brand } from '@/components/shell';
import { SelectorPerfil } from '@/components/audience-switch';

export function PaginaAcceso({
  negocio = false,
  register = false,
}: {
  negocio?: boolean;
  register?: boolean;
}) {
  const [notice, setNotice] = useState('');
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [state, loginAction, pending] = useActionState(iniciarSesionNegocio, { message: '' });
  return (
    <div className="access-page">
      <header className="access-nav">
        <Brand />
        <SelectorPerfil negocio={negocio} />
      </header>
      <main className="access-layout">
        <section className="access-intro">
          <span className="eyebrow">
            {negocio ? 'PARA TU NEGOCIO' : 'TU PRÓXIMO PARTIDO EMPIEZA AQUÍ'}
          </span>
          <h1>{negocio ? 'Más tiempo para tu negocio.' : 'Tu cancha. Tu equipo. Tu momento.'}</h1>
          <p>
            {negocio
              ? 'Un lugar para organizar tu cancha, consultar reservas y llevar el control de los adelantos.'
              : 'Encuentra tu cancha y organiza tu próxima visita desde un solo lugar.'}
          </p>
          <Link href="/reservar" className="access-back">
            ← Explorar la cancha
          </Link>
        </section>
        <section className="panel access-card">
          <span className="eyebrow">
            {negocio ? 'ADMINISTRADOR DE NEGOCIO' : 'CUENTA DE CLIENTE'}
          </span>
          <h2>{register ? 'Crea tu cuenta' : 'Te damos la bienvenida'}</h2>
          <p>
            {negocio
              ? 'Ingresa con la cuenta habilitada para tu negocio.'
              : register
                ? 'Tus próximas reservas, en un mismo lugar.'
                : 'Inicia sesión para gestionar tus próximas reservas.'}
          </p>
          <form
            autoComplete="on"
            action={negocio ? loginAction : undefined}
            onSubmit={(event) => {
              setShowPassword(false);
              if (negocio) return;
              event.preventDefault();
              setNotice(
                'La autenticación todavía no está conectada. No se ha enviado ni guardado ningún dato.',
              );
            }}
          >
            {register && (
              <label>
                Nombre completo
                <input name="name" autoComplete="name" required placeholder="Tu nombre" />
              </label>
            )}
            <label>
              Correo electrónico
              <input
                name="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                id="access-email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                placeholder="tu@correo.com"
              />
            </label>
            <div className="password-field">
              <label htmlFor="access-password">Contraseña</label>
              <div className="password-control">
                <input
                  id="access-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  required
                  minLength={register ? 8 : undefined}
                  placeholder={register ? 'Al menos 8 caracteres' : 'Tu contraseña'}
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-controls="access-password"
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? (
                    <EyeOff size={20} aria-hidden="true" />
                  ) : (
                    <Eye size={20} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            <p className="access-pending">
              {negocio
                ? 'Acceso exclusivo para cuentas autorizadas del negocio.'
                : 'Vista previa: el acceso y el registro de clientes aún no están habilitados.'}
            </p>
            <button className="button primary" type="submit" disabled={pending}>
              {pending ? 'Verificando acceso…' : register ? 'Crear cuenta' : 'Iniciar sesión'}
            </button>
            <p role="status">{negocio ? state.message : notice}</p>
          </form>
          {negocio ? (
            <div className="access-alternative">
              <p>
                Las cuentas de negocio se habilitan internamente. Si necesitas acceso, contacta al
                responsable de Reservania.
              </p>
            </div>
          ) : (
            <p className="access-alternative">
              {register ? '¿Ya tienes cuenta? ' : '¿Es tu primera vez? '}
              <Link href={register ? '/iniciar-sesion' : '/registrarse'}>
                {register ? 'Inicia sesión' : 'Regístrate'}
              </Link>
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

'use client';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { useActionState, useState } from 'react';
import { iniciarSesionCentro, iniciarSesionPaciente, registrarPaciente } from './acciones';

type Modo = 'paciente' | 'registro' | 'centro';
const ACCION = {
  paciente: iniciarSesionPaciente,
  registro: registrarPaciente,
  centro: iniciarSesionCentro,
};
const TEXTO = {
  paciente: {
    titulo: 'Inicia sesión',
    boton: 'Iniciar sesión',
    ayuda: 'Para ver y pagar tus citas.',
  },
  registro: {
    titulo: 'Crea tu cuenta',
    boton: 'Crear cuenta',
    ayuda: 'Tus citas y comprobantes en un solo lugar.',
  },
  centro: {
    titulo: 'Acceso para centros de salud',
    boton: 'Ingresar al panel',
    ayuda: 'Solo cuentas habilitadas por NUBA para un centro con convenio.',
  },
};

export function PaginaAcceso({ modo, siguiente = '' }: { modo: Modo; siguiente?: string }) {
  const [estado, accion, pendiente] = useActionState(ACCION[modo], { message: '' });
  const [ver, setVer] = useState(false);
  const t = TEXTO[modo];
  const conSiguiente = siguiente ? `?siguiente=${encodeURIComponent(siguiente)}` : '';
  return (
    <section className="estrecho">
      <div className="tarjeta formulario">
        <h1>{t.titulo}</h1>
        <p className="apagado">{t.ayuda}</p>
        <form action={accion} className="formulario" onSubmit={() => setVer(false)}>
          <input type="hidden" name="siguiente" value={siguiente} />
          <label className="campo">
            Correo electrónico
            <input
              name="email"
              type="email"
              required
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
          <label className="campo">
            Contraseña
            <span className="con-boton">
              <input
                name="password"
                type={ver ? 'text' : 'password'}
                required
                minLength={modo === 'registro' ? 8 : undefined}
                autoComplete={modo === 'registro' ? 'new-password' : 'current-password'}
              />
              <button
                type="button"
                className="icono"
                aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onClick={() => setVer((v) => !v)}
              >
                {ver ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
          {modo === 'registro' && (
            <label className="opcion">
              <input type="checkbox" name="terminos" value="si" required />
              Acepto los términos de uso y la política de privacidad. Mis datos se usan para
              gestionar mis citas (Ley 29733).
            </label>
          )}
          <button className="boton primario" type="submit" disabled={pendiente}>
            {pendiente ? 'Un momento…' : t.boton}
          </button>
          {estado.message && (
            <p role="status" className="aviso info">
              {estado.message}
            </p>
          )}
        </form>
        {modo === 'paciente' && (
          <p>
            ¿No tienes cuenta? <Link href={`/registrarse${conSiguiente}`}>Regístrate</Link>
          </p>
        )}
        {modo === 'registro' && (
          <p>
            ¿Ya tienes cuenta? <Link href={`/iniciar-sesion${conSiguiente}`}>Inicia sesión</Link>
          </p>
        )}
        {modo === 'centro' && (
          <p className="nota">
            ¿Quieres publicar tu agenda en NUBA? Escríbenos para firmar un convenio.
          </p>
        )}
      </div>
    </section>
  );
}

'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Aviso, enviarJson, useJson } from '@/components/comun';

type Perfil = {
  correo: string;
  perfil: {
    nombres: string;
    apellidos: string;
    tipo_documento: string;
    numero_documento: string;
    telefono: string;
    acepta_publicidad: boolean;
  } | null;
};

export default function Page() {
  const router = useRouter();
  const { data, error, status } = useJson<Perfil>('/api/v1/perfil');
  const [f, setF] = useState({
    nombres: '',
    apellidos: '',
    tipo: 'DNI',
    numero: '',
    telefono: '',
    publicidad: false,
  });
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const p = data?.perfil;
    if (p)
      setF({
        nombres: p.nombres,
        apellidos: p.apellidos,
        tipo: p.tipo_documento,
        numero: p.numero_documento,
        telefono: p.telefono,
        publicidad: p.acepta_publicidad,
      });
  }, [data]);

  if (status === 401) {
    router.replace('/iniciar-sesion?siguiente=/perfil');
    return null;
  }
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!data) return <p role="status">Cargando…</p>;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    try {
      await enviarJson('/api/v1/perfil', 'PUT', {
        nombres: f.nombres,
        apellidos: f.apellidos,
        documento: { tipo: f.tipo, numero: f.numero },
        telefono: f.telefono,
        aceptaPublicidad: f.publicidad,
      });
      const siguiente = new URLSearchParams(window.location.search).get('siguiente');
      if (siguiente?.startsWith('/') && !siguiente.startsWith('//')) router.push(siguiente);
      else setMensaje({ tipo: 'exito', texto: 'Datos guardados.' });
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'No se pudo guardar.',
      });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="estrecho">
      <h1>Mis datos de paciente</h1>
      <p className="apagado">
        Solo pedimos lo necesario para identificarte en el centro y contactarte sobre tu cita.
        Cuenta: {data.correo}
      </p>
      <form className="formulario tarjeta" onSubmit={guardar}>
        <div className="fila">
          <label className="campo">
            Nombres
            <input
              required
              minLength={2}
              maxLength={80}
              autoComplete="given-name"
              value={f.nombres}
              onChange={(e) => setF({ ...f, nombres: e.target.value })}
            />
          </label>
          <label className="campo">
            Apellidos
            <input
              required
              minLength={2}
              maxLength={80}
              autoComplete="family-name"
              value={f.apellidos}
              onChange={(e) => setF({ ...f, apellidos: e.target.value })}
            />
          </label>
        </div>
        <div className="fila">
          <label className="campo">
            Documento
            <select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>
              <option value="DNI">DNI</option>
              <option value="CE">Carné de extranjería</option>
              <option value="PASAPORTE">Pasaporte</option>
            </select>
          </label>
          <label className="campo">
            Número
            <input
              required
              inputMode={f.tipo === 'DNI' ? 'numeric' : 'text'}
              pattern={f.tipo === 'DNI' ? '\\d{8}' : '[A-Za-z0-9]{6,15}'}
              value={f.numero}
              onChange={(e) => setF({ ...f, numero: e.target.value })}
            />
          </label>
        </div>
        <label className="campo">
          Teléfono celular
          <input
            required
            type="tel"
            autoComplete="tel"
            pattern="[0-9+ ()\-]{6,20}"
            value={f.telefono}
            onChange={(e) => setF({ ...f, telefono: e.target.value })}
          />
        </label>
        <label className="opcion">
          <input
            type="checkbox"
            checked={f.publicidad}
            onChange={(e) => setF({ ...f, publicidad: e.target.checked })}
          />
          Acepto recibir novedades y promociones de NUBA (opcional; no es necesario para reservar).
        </label>
        {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
        <button className="boton primario" type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar mis datos'}
        </button>
      </form>
    </section>
  );
}

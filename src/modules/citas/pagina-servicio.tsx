'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { BotonMapa } from '@/components/boton-mapa';
import { Aviso, enviarJson, useJson } from '@/components/comun';
import {
  formatearFechaHora,
  formatearHora,
  formatearSoles,
  hoyEnLima,
  type Disponibilidad,
  type Franja,
  type ServicioCatalogo,
} from './contratos';

type Perfil = {
  correo: string;
  perfil: {
    nombres: string;
    apellidos: string;
    tipo_documento: 'DNI' | 'CE' | 'PASAPORTE';
    numero_documento: string;
    telefono: string;
  } | null;
};

const DIAS = 14;

export function PaginaServicio({ servicioId }: { servicioId: string }) {
  const catalogo = useJson<ServicioCatalogo[]>('/api/v1/catalogo');
  const servicio = catalogo.data?.find((s) => s.id === servicioId);
  const [fecha, setFecha] = useState(hoyEnLima());
  const [revision, setRevision] = useState(0);
  const disponibilidad = useJson<Disponibilidad>(
    servicio ? `/api/v1/disponibilidad?servicioId=${servicioId}&fecha=${fecha}` : null,
    revision,
  );
  const [elegida, setElegida] = useState<Franja | null>(null);

  // Actualiza la ocupación cada 30 s y al volver a la pestaña.
  useEffect(() => {
    const refrescar = () => !document.hidden && setRevision((r) => r + 1);
    const id = setInterval(refrescar, 30000);
    document.addEventListener('visibilitychange', refrescar);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', refrescar);
    };
  }, []);

  const dias = useMemo(() => Array.from({ length: DIAS }, (_, i) => hoyEnLima(i)), []);

  if (catalogo.error) return <Aviso tipo="error">{catalogo.error}</Aviso>;
  if (catalogo.cargando && !catalogo.data) return <p role="status">Cargando servicio…</p>;
  if (!servicio)
    return (
      <Aviso tipo="error">
        Este servicio no está disponible. <Link href="/">Volver a la búsqueda</Link>
      </Aviso>
    );

  const franjas = disponibilidad.data?.franjas ?? [];
  return (
    <div className="dos-columnas">
      <section>
        <Link href="/">← Volver a la búsqueda</Link>
        <span className="insignia azul">{servicio.especialidad.nombre}</span>
        <h1>{servicio.nombre}</h1>
        <p className="centro">{servicio.centro.nombre}</p>
        {servicio.profesional && (
          <p>
            {servicio.profesional.nombres}
            {servicio.profesional.colegiatura &&
              ` · Colegiatura ${servicio.profesional.colegiatura}`}
          </p>
        )}
        <p className="apagado">
          {[
            servicio.sede.nombre,
            servicio.sede.direccion,
            servicio.sede.distrito,
            servicio.sede.ciudad,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <BotonMapa
          url={servicio.sede.url_mapa}
          lugar={servicio.centro.nombre}
          direccion={[servicio.sede.direccion, servicio.sede.distrito, servicio.sede.ciudad, 'Perú']
            .filter(Boolean)
            .join(', ')}
        />
        {servicio.descripcion && <p>{servicio.descripcion}</p>}

        <h2>Elige el día</h2>
        <div className="dias" role="tablist" aria-label="Días disponibles">
          {dias.map((d) => (
            <button
              key={d}
              role="tab"
              aria-selected={d === fecha}
              className={d === fecha ? 'dia activo' : 'dia'}
              onClick={() => {
                setFecha(d);
                setElegida(null);
              }}
            >
              {new Intl.DateTimeFormat('es-PE', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                timeZone: 'UTC',
              }).format(new Date(`${d}T12:00:00Z`))}
            </button>
          ))}
        </div>

        <h2>Horarios</h2>
        {disponibilidad.error ? (
          <Aviso tipo="error">{disponibilidad.error}</Aviso>
        ) : disponibilidad.cargando && !disponibilidad.data ? (
          <p role="status">Consultando horarios…</p>
        ) : !franjas.length ? (
          <p>El servicio no atiende este día.</p>
        ) : (
          <div className="franjas">
            {franjas.map((f) => (
              <button
                key={f.inicio}
                disabled={f.estado !== 'libre'}
                aria-pressed={elegida?.inicio === f.inicio}
                className={`franja ${f.estado} ${elegida?.inicio === f.inicio ? 'elegida' : ''}`}
                onClick={() => setElegida(f)}
                title={f.estado === 'libre' ? 'Disponible' : 'No disponible'}
              >
                {formatearHora(f.inicio)}
              </button>
            ))}
          </div>
        )}
        {!!franjas.length && !franjas.some((f) => f.estado === 'libre') && (
          <p className="nota">No quedan horarios libres este día. Prueba con otra fecha.</p>
        )}
      </section>

      <aside className="tarjeta resumen">
        <h2>Tu cita</h2>
        <dl className="datos">
          <div>
            <dt>Precio total</dt>
            <dd>{formatearSoles(servicio.precio_centimos)}</dd>
          </div>
          <div>
            <dt>Duración</dt>
            <dd>{servicio.duracion_minutos} min</dd>
          </div>
        </dl>
        <h3>Condiciones de cancelación</h3>
        <p className="apagado">
          {servicio.condiciones ||
            `Puedes cancelar hasta ${servicio.horas_minimas_cancelacion} horas antes de la cita.`}
        </p>
        {elegida ? (
          <FormularioReserva
            servicio={servicio}
            franja={elegida}
            alOcupado={() => setRevision((r) => r + 1)}
          />
        ) : (
          <p>Elige un horario libre para continuar.</p>
        )}
      </aside>
    </div>
  );
}

function FormularioReserva({
  servicio,
  franja,
  alOcupado,
}: {
  servicio: ServicioCatalogo;
  franja: Franja;
  alOcupado: () => void;
}) {
  const router = useRouter();
  const sesion = useJson<Perfil>('/api/v1/perfil');
  const [paraMi, setParaMi] = useState(true);
  const [otro, setOtro] = useState({ nombre: '', tipo: 'DNI', numero: '', telefono: '' });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  // Un identificador por horario: reintentar no crea otra cita.
  const solicitudId = useMemo(() => crypto.randomUUID(), [franja.inicio]); // eslint-disable-line react-hooks/exhaustive-deps
  const volver = encodeURIComponent(`/servicios/${servicio.id}`);

  if (sesion.cargando && !sesion.data && !sesion.error)
    return <p role="status">Verificando tu sesión…</p>;
  if (sesion.status === 401)
    return (
      <div className="acciones-columna">
        <p>
          Para reservar necesitas una cuenta. Así podrás ver tus citas, comprobantes y cancelar.
        </p>
        <Link className="boton primario" href={`/iniciar-sesion?siguiente=${volver}`}>
          Iniciar sesión
        </Link>
        <Link className="boton secundario" href={`/registrarse?siguiente=${volver}`}>
          Crear cuenta
        </Link>
      </div>
    );
  if (sesion.error) return <Aviso tipo="error">{sesion.error}</Aviso>;
  const perfil = sesion.data?.perfil;
  if (!perfil)
    return (
      <div className="acciones-columna">
        <p>Antes de tu primera reserva, completa tus datos de paciente.</p>
        <Link className="boton primario" href={`/perfil?siguiente=${volver}`}>
          Completar mis datos
        </Link>
      </div>
    );

  async function reservar() {
    setError('');
    setEnviando(true);
    try {
      const datos = paraMi
        ? {
            pacienteNombre: `${perfil!.nombres} ${perfil!.apellidos}`,
            documento: { tipo: perfil!.tipo_documento, numero: perfil!.numero_documento },
            pacienteTelefono: perfil!.telefono,
          }
        : {
            pacienteNombre: otro.nombre,
            documento: { tipo: otro.tipo, numero: otro.numero },
            pacienteTelefono: otro.telefono,
          };
      const cita = await enviarJson<{ id: string }>('/api/v1/citas', 'POST', {
        servicioId: servicio.id,
        inicio: franja.inicio,
        solicitudId,
        ...datos,
      });
      router.push(`/mis-citas/${cita.id}`);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : 'No se pudo reservar.';
      setError(mensaje);
      if (mensaje.includes('ocuparse')) alOcupado();
      setEnviando(false);
    }
  }

  return (
    <form
      className="formulario"
      onSubmit={(e) => {
        e.preventDefault();
        void reservar();
      }}
    >
      <p>
        <strong>{formatearFechaHora(franja.inicio)}</strong>
      </p>
      <fieldset>
        <legend>¿Para quién es la cita?</legend>
        <label className="opcion">
          <input type="radio" checked={paraMi} onChange={() => setParaMi(true)} /> Para mí (
          {perfil.nombres})
        </label>
        <label className="opcion">
          <input type="radio" checked={!paraMi} onChange={() => setParaMi(false)} /> Para otra
          persona
        </label>
      </fieldset>
      {!paraMi && (
        <>
          <label className="campo">
            Nombre completo del paciente
            <input
              required
              minLength={2}
              maxLength={120}
              value={otro.nombre}
              onChange={(e) => setOtro({ ...otro, nombre: e.target.value })}
            />
          </label>
          <div className="fila">
            <label className="campo">
              Documento
              <select
                value={otro.tipo}
                onChange={(e) => setOtro({ ...otro, tipo: e.target.value })}
              >
                <option value="DNI">DNI</option>
                <option value="CE">Carné de extranjería</option>
                <option value="PASAPORTE">Pasaporte</option>
              </select>
            </label>
            <label className="campo">
              Número
              <input
                required
                inputMode={otro.tipo === 'DNI' ? 'numeric' : 'text'}
                pattern={otro.tipo === 'DNI' ? '\\d{8}' : '[A-Za-z0-9]{6,15}'}
                value={otro.numero}
                onChange={(e) => setOtro({ ...otro, numero: e.target.value })}
              />
            </label>
          </div>
          <label className="campo">
            Teléfono de contacto
            <input
              required
              type="tel"
              pattern="[0-9+ ()\-]{6,20}"
              value={otro.telefono}
              onChange={(e) => setOtro({ ...otro, telefono: e.target.value })}
            />
          </label>
        </>
      )}
      <p className="nota">
        Al continuar, el horario queda guardado 5 minutos mientras pagas. Si no pagas a tiempo, se
        libera.
      </p>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <button className="boton primario" type="submit" disabled={enviando}>
        {enviando ? 'Reservando…' : `Reservar y pagar ${formatearSoles(servicio.precio_centimos)}`}
      </button>
    </form>
  );
}

'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { BotonMapa } from '@/components/boton-mapa';
import { Aviso, useJson } from '@/components/comun';
import { formatearFechaHora, formatearSoles, type ServicioCatalogo } from './contratos';

const unicos = (valores: (string | null | undefined)[]) =>
  [...new Set(valores.filter((v): v is string => Boolean(v)))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  );

export function Directorio() {
  const [revision, setRevision] = useState(0);
  const { data, error, cargando } = useJson<ServicioCatalogo[]>('/api/v1/catalogo', revision);
  const [necesidad, setNecesidad] = useState('');
  const [especialidad, setEspecialidad] = useState('');
  const [lugar, setLugar] = useState('');
  const [precioMax, setPrecioMax] = useState('');
  const [texto, setTexto] = useState('');
  const [orden, setOrden] = useState<'horario' | 'precio'>('horario');

  const servicios = data ?? [];
  const opciones = useMemo(
    () => ({
      necesidades: unicos(servicios.map((s) => s.especialidad.categoria)),
      especialidades: unicos(
        servicios
          .filter((s) => !necesidad || s.especialidad.categoria === necesidad)
          .map((s) => s.especialidad.nombre),
      ),
      lugares: unicos(servicios.flatMap((s) => [s.sede.distrito, s.sede.ciudad])),
    }),
    [servicios, necesidad],
  );
  const visibles = useMemo(() => {
    const q = texto.trim().toLocaleLowerCase('es');
    const max = Number(precioMax) * 100;
    return servicios
      .filter((s) => !necesidad || s.especialidad.categoria === necesidad)
      .filter((s) => !especialidad || s.especialidad.nombre === especialidad)
      .filter((s) => !lugar || s.sede.distrito === lugar || s.sede.ciudad === lugar)
      .filter((s) => !max || s.precio_centimos <= max)
      .filter(
        (s) =>
          !q ||
          [s.nombre, s.centro.nombre, s.profesional?.nombres, s.especialidad.nombre]
            .join(' ')
            .toLocaleLowerCase('es')
            .includes(q),
      )
      .sort((a, b) =>
        orden === 'precio'
          ? a.precio_centimos - b.precio_centimos
          : (a.proximo_horario ? Date.parse(a.proximo_horario) : Infinity) -
            (b.proximo_horario ? Date.parse(b.proximo_horario) : Infinity),
      );
  }, [servicios, necesidad, especialidad, lugar, precioMax, texto, orden]);

  return (
    <>
      <section className="portada">
        <span className="antetitulo">BUSCAR ATENCIÓN</span>
        <h1>¿Qué atención necesitas hoy?</h1>
        <p>
          Precio total visible antes de pagar, horarios autorizados por cada centro y confirmación
          inmediata.
        </p>
      </section>

      <section className="filtros tarjeta" aria-label="Filtros de búsqueda">
        <label className="campo">
          ¿Qué necesitas?
          <select
            value={necesidad}
            onChange={(e) => {
              setNecesidad(e.target.value);
              setEspecialidad('');
            }}
          >
            <option value="">Cualquier necesidad</option>
            {opciones.necesidades.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="campo">
          Especialidad
          <select value={especialidad} onChange={(e) => setEspecialidad(e.target.value)}>
            <option value="">Todas</option>
            {opciones.especialidades.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="campo">
          Ubicación
          <select value={lugar} onChange={(e) => setLugar(e.target.value)}>
            <option value="">Todas</option>
            {opciones.lugares.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="campo">
          Precio máximo (S/)
          <input
            type="number"
            min={0}
            step={10}
            inputMode="numeric"
            value={precioMax}
            onChange={(e) => setPrecioMax(e.target.value)}
            placeholder="Sin límite"
          />
        </label>
        <label className="campo ancho">
          Buscar
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Centro, profesional o servicio"
          />
        </label>
        <label className="campo">
          Ordenar por
          <select value={orden} onChange={(e) => setOrden(e.target.value as 'horario' | 'precio')}>
            <option value="horario">Próximo horario</option>
            <option value="precio">Menor precio</option>
          </select>
        </label>
      </section>
      <p className="nota">
        Las categorías de necesidad son orientativas y las eliges tú: NUBA no interpreta síntomas ni
        recomienda tratamientos.
      </p>

      {error ? (
        <Aviso tipo="error">
          {error}{' '}
          <button className="boton secundario chico" onClick={() => setRevision((r) => r + 1)}>
            Reintentar
          </button>
        </Aviso>
      ) : cargando && !data ? (
        <p role="status">Buscando servicios disponibles…</p>
      ) : (
        <section className="rejilla" aria-label="Servicios disponibles">
          {visibles.map((s) => (
            <article className="tarjeta servicio" key={s.id}>
              <span className="insignia azul">{s.especialidad.nombre}</span>
              <h2>{s.nombre}</h2>
              <p className="centro">{s.centro.nombre}</p>
              {s.profesional && <p>{s.profesional.nombres}</p>}
              <div className="ubicacion">
                <p className="apagado">
                  {[s.sede.direccion, s.sede.distrito, s.sede.ciudad].filter(Boolean).join(' · ')}
                </p>
                <BotonMapa
                  url={s.sede.url_mapa}
                  lugar={s.centro.nombre}
                  direccion={[s.sede.direccion, s.sede.distrito, s.sede.ciudad, 'Perú']
                    .filter(Boolean)
                    .join(', ')}
                />
              </div>
              <dl className="datos">
                <div>
                  <dt>Precio total</dt>
                  <dd>{formatearSoles(s.precio_centimos)}</dd>
                </div>
                <div>
                  <dt>Duración</dt>
                  <dd>{s.duracion_minutos} min</dd>
                </div>
              </dl>
              <p className="proximo">
                {s.proximo_horario
                  ? `Próximo horario: ${formatearFechaHora(s.proximo_horario, { dateStyle: 'medium' })}`
                  : 'Sin horarios libres en los próximos 14 días'}
              </p>
              <Link className="boton primario" href={`/servicios/${s.id}`}>
                Ver horarios
              </Link>
            </article>
          ))}
          {!visibles.length && (
            <p>
              {servicios.length
                ? 'No hay servicios con esos filtros. Prueba ampliando la búsqueda.'
                : 'Todavía no hay centros publicados.'}
            </p>
          )}
        </section>
      )}
    </>
  );
}

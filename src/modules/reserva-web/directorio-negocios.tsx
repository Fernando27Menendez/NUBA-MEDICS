'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Brand } from '@/components/shell';
import { SelectorPerfil } from '@/components/audience-switch';
type Negocio = {
  id: string;
  nombre: string;
  sedes: { direccion: string | null }[];
  recursos: { id: string }[];
};
export function DirectorioNegocios() {
  const [data, setData] = useState<Negocio[] | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setData(null);
    fetch('/api/v1/negocios', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        setData(body.data);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      });
    return () => controller.abort();
  }, [attempt]);
  const visible = data?.filter((negocio) =>
    negocio.nombre.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  return (
    <div className="customer-page">
      <header className="customer-nav">
        <Brand />
        <SelectorPerfil />
        <div className="customer-access">
          <Link href="/iniciar-sesion">Iniciar sesión</Link>
          <Link href="/registrarse" className="button secondary small-button">
            Registrarse
          </Link>
        </div>
      </header>
      <main>
        <section className="directory-hero">
          <span className="eyebrow">RESERVA A TU MANERA</span>
          <h1>¿Dónde quieres jugar?</h1>
          <p>
            Elige un negocio, encuentra tu horario y reserva. Puedes continuar sin crear una cuenta.
          </p>
          <label>
            Buscar un negocio
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre del negocio"
            />
          </label>
        </section>
        {error ? (
          <div role="alert" className="notice danger">
            {error}
            <button className="button secondary" onClick={() => setAttempt((value) => value + 1)}>
              Reintentar
            </button>
          </div>
        ) : !data ? (
          <p role="status">Cargando negocios…</p>
        ) : (
          <section className="negocio-directory" aria-label="Negocios disponibles">
            {visible?.map((negocio) => (
              <article className="panel" key={negocio.id}>
                <span className="badge neutral">Canchas deportivas</span>
                <h2>{negocio.nombre}</h2>
                {negocio.sedes.map(
                  (sede, index) => sede.direccion && <p key={index}>{sede.direccion}</p>,
                )}
                <p>
                  {negocio.recursos.length}{' '}
                  {negocio.recursos.length === 1 ? 'cancha disponible' : 'canchas disponibles'}
                </p>
                <Link href={`/negocios/${negocio.id}`} className="button primary">
                  Ver horarios
                </Link>
              </article>
            ))}
            {!visible?.length && (
              <p>
                {data.length
                  ? 'No encontramos negocios con ese nombre.'
                  : 'Todavía no hay negocios publicados.'}
              </p>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

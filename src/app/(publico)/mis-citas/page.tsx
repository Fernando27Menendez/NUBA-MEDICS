'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Aviso, EstadoCitaInsignia, useJson } from '@/components/comun';
import { formatearFechaHora, formatearSoles, type EstadoCita } from '@/modules/citas/contratos';

type Fila = {
  id: string;
  estado: EstadoCita;
  inicio: string;
  precio_centimos: number;
  paciente_nombre: string;
  servicio: {
    nombre: string;
    especialidad: { nombre: string };
    centro: { nombre: string };
    sede: { nombre: string; direccion: string | null };
  };
};

export default function Page() {
  const { data, error, cargando } = useJson<Fila[]>('/api/v1/citas');
  const [pago, setPago] = useState<string | null>(null);
  useEffect(() => setPago(new URLSearchParams(window.location.search).get('pago')), []);
  const ahora = Date.now();
  const proximas = (data ?? []).filter((c) => Date.parse(c.inicio) >= ahora).reverse();
  const pasadas = (data ?? []).filter((c) => Date.parse(c.inicio) < ahora);
  return (
    <section>
      <h1>Mis citas</h1>
      {pago === 'no_configurado' && (
        <Aviso tipo="error">
          El pago no se pudo registrar: el servidor no tiene configurada la pasarela o la clave
          secreta de Supabase. No se realizó ningún cargo.
        </Aviso>
      )}
      {pago === 'invalido' && (
        <Aviso tipo="error">No encontramos ese pago. No se realizó ningún cargo.</Aviso>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {cargando && !data && <p role="status">Cargando…</p>}
      {data && !data.length && (
        <p>
          Aún no tienes citas. <Link href="/">Busca un servicio</Link>.
        </p>
      )}
      {[
        ['Próximas', proximas],
        ['Anteriores', pasadas],
      ].map(([titulo, lista]) =>
        (lista as Fila[]).length ? (
          <div key={titulo as string}>
            <h2>{titulo as string}</h2>
            <ul className="lista-citas">
              {(lista as Fila[]).map((c) => (
                <li key={c.id} className="tarjeta">
                  <div>
                    <EstadoCitaInsignia estado={c.estado} />
                    <h3>{c.servicio.nombre}</h3>
                    <p>
                      {c.servicio.centro.nombre} · {c.paciente_nombre}
                    </p>
                    <p className="apagado">{formatearFechaHora(c.inicio)}</p>
                  </div>
                  <div className="acciones-columna">
                    <strong>{formatearSoles(c.precio_centimos)}</strong>
                    <Link className="boton secundario chico" href={`/mis-citas/${c.id}`}>
                      {c.estado === 'pendiente_pago' ? 'Pagar' : 'Ver detalle'}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </section>
  );
}

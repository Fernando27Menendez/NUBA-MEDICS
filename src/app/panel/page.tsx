'use client';
import { useState } from 'react';
import { Aviso, EstadoCitaInsignia, enviarJson, useJson } from '@/components/comun';
import {
  formatearHora,
  formatearSoles,
  hoyEnLima,
  type EstadoCita,
} from '@/modules/citas/contratos';

type CitaPanel = {
  id: string;
  estado: EstadoCita;
  inicio: string;
  precio_centimos: number;
  paciente_nombre: string;
  paciente_tipo_documento: string;
  paciente_numero_documento: string;
  paciente_telefono: string;
  motivo_cancelacion: string | null;
  servicio: { nombre: string; profesional: { nombres: string } | null };
  pagos: {
    estado: string;
    numero_compra: number;
    codigo_autorizacion: string | null;
    tarjeta_enmascarada: string | null;
    reembolso_estado: 'pendiente' | 'realizado' | null;
  }[];
};
type Agenda = { centro: string; rol: string; citas: CitaPanel[] };

export default function Page() {
  const [desde, setDesde] = useState(hoyEnLima());
  const [dias, setDias] = useState(1);
  const [revision, setRevision] = useState(0);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);
  const { data, error, cargando } = useJson<Agenda>(
    `/api/v1/panel/citas?desde=${desde}&dias=${dias}`,
    revision,
  );

  async function accion(id: string, body: object, ok: string) {
    setMensaje(null);
    try {
      await enviarJson(`/api/v1/panel/citas/${id}`, 'PATCH', body);
      setMensaje({ tipo: 'exito', texto: ok });
      setRevision((r) => r + 1);
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof Error ? e.message : 'No se pudo guardar.' });
    }
  }

  const porDia = new Map<string, CitaPanel[]>();
  for (const c of data?.citas ?? []) {
    const dia = new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      dateStyle: 'full',
    }).format(new Date(c.inicio));
    porDia.set(dia, [...(porDia.get(dia) ?? []), c]);
  }

  return (
    <section>
      <div className="encabezado">
        <h1>Agenda</h1>
        <div className="fila">
          <label className="campo">
            Desde
            <input
              type="date"
              value={desde}
              onChange={(e) => e.target.value && setDesde(e.target.value)}
            />
          </label>
          <label className="campo">
            Ver
            <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>
              <option value={1}>1 día</option>
              <option value={7}>7 días</option>
            </select>
          </label>
          <button className="boton secundario" onClick={() => setRevision((r) => r + 1)}>
            Actualizar
          </button>
        </div>
      </div>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {cargando && !data && <p role="status">Cargando agenda…</p>}
      {data && !data.citas.length && <p>No hay citas en este rango.</p>}
      {[...porDia].map(([dia, citas]) => (
        <div key={dia}>
          <h2>{dia}</h2>
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Paciente</th>
                  <th>Servicio</th>
                  <th>Estado</th>
                  <th>Pago</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {citas.map((c) => {
                  const pago = c.pagos.find((p) => p.estado === 'autorizado');
                  const empezo = Date.parse(c.inicio) <= Date.now();
                  return (
                    <tr key={c.id}>
                      <td>{formatearHora(c.inicio)}</td>
                      <td>
                        <strong>{c.paciente_nombre}</strong>
                        <br />
                        <small>
                          {c.paciente_tipo_documento} {c.paciente_numero_documento} ·{' '}
                          <a href={`tel:${c.paciente_telefono}`}>{c.paciente_telefono}</a>
                        </small>
                      </td>
                      <td>
                        {c.servicio.nombre}
                        {c.servicio.profesional && (
                          <>
                            <br />
                            <small>{c.servicio.profesional.nombres}</small>
                          </>
                        )}
                      </td>
                      <td>
                        <EstadoCitaInsignia estado={c.estado} />
                        {c.motivo_cancelacion && (
                          <small className="bloque">{c.motivo_cancelacion}</small>
                        )}
                      </td>
                      <td>
                        {pago ? (
                          <>
                            {formatearSoles(c.precio_centimos)}
                            <br />
                            <small>
                              Pedido {pago.numero_compra}
                              {pago.codigo_autorizacion && ` · Aut. ${pago.codigo_autorizacion}`}
                            </small>
                            {pago.reembolso_estado && (
                              <small className="bloque">
                                Devolución{' '}
                                {pago.reembolso_estado === 'pendiente' ? 'pendiente' : 'realizada'}
                              </small>
                            )}
                          </>
                        ) : (
                          <small>Sin pago</small>
                        )}
                      </td>
                      <td className="acciones">
                        {['confirmada', 'atendida', 'no_asistio'].includes(c.estado) && empezo && (
                          <>
                            <button
                              className="boton secundario chico"
                              disabled={c.estado === 'atendida'}
                              onClick={() =>
                                accion(
                                  c.id,
                                  { accion: 'atencion', asistio: true },
                                  'Atención registrada.',
                                )
                              }
                            >
                              Atendida
                            </button>
                            <button
                              className="boton secundario chico"
                              disabled={c.estado === 'no_asistio'}
                              onClick={() =>
                                accion(
                                  c.id,
                                  { accion: 'atencion', asistio: false },
                                  'Inasistencia registrada.',
                                )
                              }
                            >
                              No asistió
                            </button>
                          </>
                        )}
                        {['confirmada', 'pendiente_pago'].includes(c.estado) && !empezo && (
                          <button
                            className="boton peligro chico"
                            onClick={() => {
                              const motivo = window.prompt(
                                'Motivo de la cancelación (se mostrará al paciente):',
                              );
                              if (motivo && motivo.trim().length >= 3)
                                void accion(
                                  c.id,
                                  { accion: 'cancelar', motivo },
                                  'Cita cancelada. Devolución registrada como pendiente.',
                                );
                            }}
                          >
                            Cancelar
                          </button>
                        )}
                        {pago?.reembolso_estado === 'pendiente' &&
                          data?.rol === 'administrador' && (
                            <button
                              className="boton secundario chico"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    '¿Confirmas que la devolución ya se realizó (anulación en Niubiz o transferencia)?',
                                  )
                                )
                                  void accion(
                                    c.id,
                                    { accion: 'reembolso_realizado' },
                                    'Devolución marcada como realizada.',
                                  );
                              }}
                            >
                              Devolución hecha
                            </button>
                          )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </section>
  );
}

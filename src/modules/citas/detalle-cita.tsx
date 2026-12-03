'use client';
import Link from 'next/link';
import { BotonMapa } from '@/components/boton-mapa';
import { useCallback, useEffect, useState } from 'react';
import {
  Aviso,
  CuentaRegresiva,
  EstadoCitaInsignia,
  enviarJson,
  useJson,
} from '@/components/comun';
import { BotonNiubiz } from '@/modules/pagos/boton-niubiz';
import { formatearFechaHora, formatearSoles, type DetalleCita } from './contratos';

const MENSAJE_PAGO: Record<string, { tipo: 'exito' | 'error' | 'alerta' | 'info'; texto: string }> =
  {
    aprobado: { tipo: 'exito', texto: 'Pago aprobado. Tu cita está confirmada.' },
    rechazado: {
      tipo: 'error',
      texto:
        'El pago no fue aprobado. Puedes intentarlo otra vez mientras el horario siga guardado.',
    },
    cancelado: { tipo: 'info', texto: 'No se completó el pago. Puedes intentarlo otra vez.' },
    tiempo: { tipo: 'alerta', texto: 'El formulario de pago expiró.' },
    verificando: {
      tipo: 'alerta',
      texto:
        'Estamos verificando el pago con la pasarela. No vuelvas a pagar; actualizaremos el estado.',
    },
    revision: {
      tipo: 'alerta',
      texto:
        'El pago llegó cuando el horario ya no estaba disponible. El centro te contactará para devolverlo o reprogramar.',
    },
  };

export function DetalleCitaPaciente({ citaId }: { citaId: string }) {
  const [revision, setRevision] = useState(0);
  const { data: cita, error, cargando } = useJson<DetalleCita>(`/api/v1/citas/${citaId}`, revision);
  const [pago, setPago] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const refrescar = useCallback(() => setRevision((r) => r + 1), []);

  useEffect(() => {
    setPago(new URLSearchParams(window.location.search).get('pago'));
  }, []);
  // Mientras se espera el pago o una verificación, consulta el estado periódicamente.
  useEffect(() => {
    if (cita?.estado !== 'pendiente_pago' && pago !== 'verificando') return;
    const id = setInterval(() => !document.hidden && refrescar(), 10000);
    return () => clearInterval(id);
  }, [cita?.estado, pago, refrescar]);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (cargando && !cita) return <p role="status">Cargando tu cita…</p>;
  if (!cita) return null;

  const limiteCancelacion = Date.parse(cita.inicio) - cita.horas_minimas_cancelacion * 3600000;
  const puedeCancelar =
    cita.estado === 'pendiente_pago' ||
    (cita.estado === 'confirmada' && Date.now() < limiteCancelacion);
  const aviso = pago ? MENSAJE_PAGO[pago] : null;

  async function cancelar() {
    const motivo = window.prompt('¿Por qué cancelas? (opcional)') ?? null;
    if (motivo === null) return;
    setCancelando(true);
    try {
      await enviarJson(`/api/v1/citas/${citaId}`, 'PATCH', { accion: 'cancelar', motivo });
      setMensaje(
        cita!.estado === 'confirmada'
          ? 'Cita cancelada. La devolución quedó registrada y el centro la procesará.'
          : 'Cita cancelada.',
      );
      refrescar();
    } catch (e) {
      setMensaje(e instanceof Error ? e.message : 'No se pudo cancelar.');
    } finally {
      setCancelando(false);
    }
  }

  return (
    <div className="dos-columnas">
      <section>
        <Link href="/mis-citas">← Mis citas</Link>
        <EstadoCitaInsignia estado={cita.estado} />
        <h1>{cita.servicio}</h1>
        <p className="centro">{cita.centro}</p>
        <p>
          <strong>{formatearFechaHora(cita.inicio)}</strong>
        </p>
        <dl className="datos lista">
          <div>
            <dt>Paciente</dt>
            <dd>{cita.paciente_nombre}</dd>
          </div>
          <div>
            <dt>Especialidad</dt>
            <dd>{cita.especialidad}</dd>
          </div>
          {cita.profesional && (
            <div>
              <dt>Profesional</dt>
              <dd>{cita.profesional}</dd>
            </div>
          )}
          <div>
            <dt>Lugar</dt>
            <dd>
              <div className="ubicacion">
                {[cita.sede, cita.direccion].filter(Boolean).join(' · ')}
                <BotonMapa
                  url={cita.url_mapa}
                  lugar={cita.centro}
                  direccion={cita.direccion ? `${cita.direccion}, Perú` : null}
                />
              </div>
            </dd>
          </div>
          <div>
            <dt>Precio total</dt>
            <dd>{formatearSoles(cita.precio_centimos)}</dd>
          </div>
        </dl>
        <h2>Condiciones</h2>
        <p className="apagado">
          {cita.condiciones ||
            `Puedes cancelar hasta ${cita.horas_minimas_cancelacion} horas antes.`}
        </p>
        {cita.motivo_cancelacion && <p>Motivo de cancelación: {cita.motivo_cancelacion}</p>}
      </section>

      <aside className="tarjeta resumen">
        {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
        {cita.estado === 'pendiente_pago' && (
          <>
            <CuentaRegresiva
              venceEn={cita.vence_en}
              horaServidor={cita.hora_servidor}
              alTerminar={refrescar}
            />
            <BotonNiubiz
              citaId={cita.id}
              etiqueta={`Pagar ${formatearSoles(cita.precio_centimos)}`}
            />
          </>
        )}
        {cita.estado === 'vencida' && (
          <Aviso tipo="alerta">
            El tiempo para pagar terminó y el horario se liberó.{' '}
            <Link href="/">Elige un horario nuevamente.</Link>
          </Aviso>
        )}
        {cita.estado === 'confirmada' && (
          <Aviso tipo="exito">Te esperamos. Llega unos minutos antes con tu documento.</Aviso>
        )}
        {cita.estado === 'pago_por_revisar' && (
          <Aviso tipo="alerta">{MENSAJE_PAGO.revision.texto}</Aviso>
        )}

        {cita.pago?.estado === 'autorizado' && (
          <section className="constancia" aria-label="Constancia de pago">
            <h2>Constancia de pago</h2>
            <dl className="datos lista">
              <div>
                <dt>Importe</dt>
                <dd>{formatearSoles(cita.precio_centimos)}</dd>
              </div>
              <div>
                <dt>N.º de pedido</dt>
                <dd>{cita.pago.numero_compra}</dd>
              </div>
              {cita.pago.tarjeta && (
                <div>
                  <dt>Tarjeta</dt>
                  <dd>
                    {cita.pago.marca?.toUpperCase()} {cita.pago.tarjeta}
                  </dd>
                </div>
              )}
              {cita.pago.codigo_autorizacion && (
                <div>
                  <dt>Autorización</dt>
                  <dd>{cita.pago.codigo_autorizacion}</dd>
                </div>
              )}
              <div>
                <dt>Fecha</dt>
                <dd>{formatearFechaHora(cita.pago.fecha, { dateStyle: 'medium' })}</dd>
              </div>
              {cita.pago.reembolso_estado && (
                <div>
                  <dt>Devolución</dt>
                  <dd>{cita.pago.reembolso_estado === 'pendiente' ? 'En proceso' : 'Realizada'}</dd>
                </div>
              )}
            </dl>
            <p className="nota">
              Esta constancia no reemplaza el comprobante tributario (boleta o factura), que emite
              el centro de salud.
            </p>
            <button className="boton secundario chico" onClick={() => window.print()}>
              Imprimir
            </button>
          </section>
        )}

        {puedeCancelar && (
          <button className="boton peligro" onClick={cancelar} disabled={cancelando}>
            {cancelando ? 'Cancelando…' : 'Cancelar cita'}
          </button>
        )}
        {cita.estado === 'confirmada' && !puedeCancelar && (
          <p className="nota">El plazo para cancelar en línea terminó. Comunícate con el centro.</p>
        )}
        {mensaje && <p role="status">{mensaje}</p>}
      </aside>
    </div>
  );
}

'use client';
import { useState } from 'react';
import { Aviso, useJson } from '@/components/comun';
import { formatearSoles, hoyEnLima } from '@/modules/citas/contratos';

type Liquidacion = {
  cobrado_centimos: number;
  atendidas: number;
  comision_centimos: number;
  neto_atendidas_centimos: number;
  por_atender: number;
  no_asistio: number;
  reembolsos_pendientes: number;
  reembolsos_pendientes_centimos: number;
};

export default function Page() {
  const hoy = hoyEnLima();
  const [desde, setDesde] = useState(`${hoy.slice(0, 8)}01`);
  const [hasta, setHasta] = useState(hoy);
  const { data, error, cargando } = useJson<Liquidacion>(
    `/api/v1/panel/liquidacion?desde=${desde}&hasta=${hasta}`,
  );
  const tarjetas: [string, string, string?][] = data
    ? [
        [
          'Cobrado por NUBA',
          formatearSoles(data.cobrado_centimos),
          'Pagos autorizados de citas en el periodo',
        ],
        ['Citas atendidas', String(data.atendidas)],
        ['Comisión NUBA', formatearSoles(data.comision_centimos), 'Solo sobre citas atendidas'],
        [
          'Neto para el centro',
          formatearSoles(data.neto_atendidas_centimos),
          'Citas atendidas menos comisión',
        ],
        ['Confirmadas por atender', String(data.por_atender)],
        ['No asistieron', String(data.no_asistio), 'Tratamiento según convenio'],
        [
          'Devoluciones pendientes',
          `${data.reembolsos_pendientes} · ${formatearSoles(data.reembolsos_pendientes_centimos)}`,
        ],
      ]
    : [];
  return (
    <section>
      <div className="encabezado">
        <h1>Liquidación</h1>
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
            Hasta
            <input
              type="date"
              value={hasta}
              onChange={(e) => e.target.value && setHasta(e.target.value)}
            />
          </label>
        </div>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {cargando && !data && <p role="status">Calculando…</p>}
      <div className="rejilla metricas">
        {tarjetas.map(([titulo, valor, nota]) => (
          <div className="tarjeta" key={titulo}>
            <span className="apagado">{titulo}</span>
            <strong className="cifra">{valor}</strong>
            {nota && <small className="apagado">{nota}</small>}
          </div>
        ))}
      </div>
      <p className="nota">
        Resumen informativo para conciliar. Los fondos de los centros son obligaciones con terceros,
        no ingresos de NUBA; la transferencia y los comprobantes se gestionan según el convenio.
      </p>
    </section>
  );
}

import { Agenda } from '@/modules/agenda/agenda';
import Link from 'next/link';
export function Reservations({ payments = false }: { payments?: boolean }) {
  if (!payments) return <Agenda />;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{payments ? 'PAGOS DEL LOCAL' : 'RESERVAS DEL LOCAL'}</div>
          <h1>
            {payments ? 'Cobros' : 'Reservas'}
            <span>.</span>
          </h1>
        </div>
      </div>
      <section className="panel">
        <h2>Valida los adelantos desde la agenda</h2>
        <p>
          Selecciona una reserva pendiente en la agenda y pulsa «Validar adelanto» para registrar
          dinero que ya recibiste.
        </p>
        <p>
          El reporte de cobros, el registro del saldo y los reembolsos siguen pendientes. No hay
          cobros automáticos.
        </p>
        <Link href="/negocio" className="button primary">
          Ir a la agenda
        </Link>
      </section>
    </>
  );
}

'use client';
import { useCatalog } from './provider';
import { CatalogStatus } from './status';
import { money } from '@/modules/bookings/domain';
export function Courts() {
  const { data } = useCatalog();
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">RECURSOS DEL LOCAL</div>
          <h1>
            Canchas<span>.</span>
          </h1>
          <p>Solo se muestran registros leídos de Supabase.</p>
        </div>
      </div>
      <CatalogStatus />
      {data && (
        <>
          <div className="court-cards">
            {data.resources.map((c) => (
              <article className="panel" key={c.id}>
                <span className="badge neutral">Cancha</span>
                <h2>{c.name}</h2>
                {c.format && <p>{c.format}</p>}
                {c.description && <p>{c.description}</p>}
                <div className="court-prices">
                  <div>
                    <small>Precio por hora</small>
                    <strong>
                      {c.hourly_price_cents === null ? 'Por definir' : money(c.hourly_price_cents)}
                    </strong>
                  </div>
                  <div>
                    <small>
                      {c.deposit_fixed_cents !== null
                        ? 'Adelanto por reserva'
                        : 'Adelanto por hora'}
                    </small>
                    <strong>
                      {(c.deposit_fixed_cents ?? c.deposit_per_hour_cents) === null
                        ? 'Por definir'
                        : money((c.deposit_fixed_cents ?? c.deposit_per_hour_cents)!)}
                    </strong>
                  </div>
                </div>
                {c.booking_increment_minutes && (
                  <p>Duración en múltiplos de {c.booking_increment_minutes} minutos.</p>
                )}
                <p>Consultar el catálogo no confirma disponibilidad para reservar.</p>
              </article>
            ))}
          </div>
          {!data.resources.length && (
            <section className="panel">
              <h2>No hay canchas publicadas</h2>
              <p>
                Completa y activa la cancha desde Supabase. Los borradores no aparecen en esta vista
                pública.
              </p>
            </section>
          )}
        </>
      )}
    </>
  );
}

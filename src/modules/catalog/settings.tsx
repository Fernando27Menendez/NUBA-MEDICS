'use client';
import { FIRST_BUSINESS } from './first-business';
import { useCatalog } from './provider';
import { CatalogStatus } from './status';
export function Settings() {
  const { data } = useCatalog();
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ALTA MANUAL DEL PRIMER NEGOCIO</div>
          <h1>
            Configuración<span>.</span>
          </h1>
          <p>Datos confirmados para preparar el alta; esta pantalla no escribe en la base.</p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="panel">
          <h2>{FIRST_BUSINESS.name}</h2>
          <p>
            Una sola cancha. Dirección, modalidad, horarios, precio y adelanto pendientes de
            definir.
          </p>
          <p>
            El nombre anterior es la configuración solicitada. Solo una lectura de Supabase confirma
            que el registro existe.
          </p>
          <h3>¿Dónde se guardará?</h3>
          <p>
            En PostgreSQL del proyecto Supabase que configures para Reservania, dentro del esquema public.
          </p>
          <ul className="setup-list">
            <li>businesses: nombre y tipo de negocio.</li>
            <li>branches: local, dirección y horario.</li>
            <li>resources: la única cancha, tarifa y adelanto.</li>
            <li>business_memberships: acceso del dueño y encargados.</li>
          </ul>
          <p>
            El alta se realiza en SQL Editor y los datos se completan en Table Editor. Todavía no
            hay edición desde esta web ni acceso privado implementado.
          </p>
        </section>
        <section className="panel">
          <h2>Conexión del catálogo</h2>
          {data ? (
            <p>
              Lectura verificada de Supabase: {data.business.name}. Esta conexión no habilita
              reservas ni pagos.
            </p>
          ) : (
            <CatalogStatus />
          )}
          <p>
            Consulta docs/GUIA_SUPABASE.md y ejecuta las dos migraciones antes del alta inicial.
          </p>
          <a
            className="button secondary"
            href="https://supabase.com/dashboard"
            target="_blank"
            rel="noreferrer"
          >
            Abrir Supabase
          </a>
        </section>
      </div>
    </>
  );
}

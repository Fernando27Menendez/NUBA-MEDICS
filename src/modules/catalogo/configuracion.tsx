'use client';
import { PRIMER_NEGOCIO } from './primer-negocio';
import { usarCatalogo } from './proveedor';
import { EstadoCatalogo } from './status';
export function Configuracion() {
  const { data } = usarCatalogo();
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
          <h2>{PRIMER_NEGOCIO.nombre}</h2>
          <p>
            Una sola cancha para vóley y fútbol 5. Los datos efectivos se consultan en Supabase.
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
            <li>negocios: nombre y tipo de negocio.</li>
            <li>sedes: local, dirección y horario.</li>
            <li>recursos: la única cancha, tarifa y adelanto.</li>
            <li>miembros_negocio: acceso del dueño y encargados.</li>
          </ul>
          <p>
            El alta se realiza en SQL Editor y los datos se completan en Table Editor. Todavía no
            hay edición de tarifas desde esta web. El acceso del negocio requiere sesión y membresía.
          </p>
        </section>
        <section className="panel">
          <h2>Conexión del catálogo</h2>
          {data ? (
            <p>
              Lectura verificada de Supabase: {data.negocio.nombre}. La agenda consulta disponibilidad
              y registra reservas mediante las funciones de la base.
            </p>
          ) : (
            <EstadoCatalogo />
          )}
          <p>
            Consulta docs/MODELO_EN_ESPANOL.md para aplicar la migración y validar el esquema actual.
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

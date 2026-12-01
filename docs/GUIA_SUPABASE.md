> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Alta manual de RINCONCITO UNVIERSITARIO

Actualizado: 05/10/2026. Una sola cancha. Conservamos el nombre exactamente como lo indicó el propietario.

## Paso actual: completar y publicar el catálogo real

**Siguiente etapa preparada:** [Agenda real](AGENDA_REAL.md). El dueño ya consiguió iniciar sesión y las capturas confirman los siete días de atención. La nueva migración `202610050003_booking_agenda.sql` está validada en PostgreSQL aislado, pendiente de aplicación en tu Supabase. Habilita reservas manuales pendientes de adelanto, cancelación y disponibilidad; no habilita cobros ni reservas de autoservicio.

Las últimas capturas del propietario confirman que `/api/v1/catalog` devuelve el negocio y una cancha con precio de 3000 céntimos, adelanto fijo de 1000 y duración en múltiplos de 60 minutos. El catálogo está publicado. Los pasos 1–4 siguientes ya se completaron; no repetir migraciones aplicadas.

1. Ejecuta una vez `supabase/migrations/202610050001_fixed_deposit.sql` en SQL Editor. Añade adelanto fijo por reserva, modalidades, duración y enlace de Maps; conserva el campo anterior por hora sin convertir datos existentes.
2. Ejecuta `supabase/configure_rinconcito.sql`. Completa los registros del seed y publica el catálogo en una transacción. Si no encuentra exactamente el alta esperada, cancela los cambios.
3. Abre `/api/v1/catalog`: debe devolver `data`, con una cancha, `hourly_price_cents: 3000`, `deposit_fixed_cents: 1000`, `deposit_per_hour_cents: null` y `booking_increment_minutes: 60`.
4. En `/canchas` deben verse S/ 30 por hora y S/ 10 de adelanto por reserva.

Datos confirmados: jr. jorge basadre n° 347; Maps https://maps.app.goo.gl/FSP7ai8WcGA5n5xj7 (enlace proporcionado, destino no verificado); vóley y fútbol 5 contra 5; atención de lunes a domingo de 07:00 a 23:00, hora de Lima. No se deduce ciudad ni distrito del enlace.

Siguiente SQL: ejecuta una vez `supabase/migrations/202610050002_weekly_hours.sql`. Guarda siete filas en `public.branch_weekly_hours`, con días ISO del 1 (lunes) al 7 (domingo), apertura 07:00 y cierre 23:00. La consulta final debe devolver esas siete filas. Esta migración está preparada localmente y pendiente de ejecución remota. No habilita todavía la agenda.

El futuro motor de disponibilidad usará `branch_weekly_hours` como fuente del horario semanal; `branches.opening_hour/closing_hour` quedan como campos anteriores, no como una segunda regla que el motor deba combinar. Cada día admite un intervalo, sin atención nocturna que cruce medianoche. Cierres excepcionales y múltiples intervalos diarios necesitarán soporte adicional si se requieren.

Ambas modalidades utilizan el MISMO `resource_id`. El futuro motor de reservas debe impedir solapamientos entre ellas, validar duraciones de horas completas y finalizar como máximo a las 23:00. El último turno de una hora es de 22:00 a 23:00. Una hora cuesta S/ 30, adelanto S/ 10 y saldo S/ 20; dos horas cuestan S/ 60, adelanto S/ 10 y saldo S/ 50. Estas son reglas previstas, no cobros ya implementados. La reserva deberá guardar modalidad y los importes acordados al crearla, sin recalcular reservas históricas al cambiar la tarifa.

Publicar aquí solo permite consultar el catálogo. Auth, agenda, reservas y pagos siguen pendientes.

## ¿En qué base estarán los datos?

En **PostgreSQL del proyecto Supabase de Reservania**, esquema `public`. La URL `NEXT_PUBLIC_SUPABASE_URL` determina el proyecto al que se conecta la web. `RESERVANIA_BUSINESS_ID` identifica el negocio dentro de esa base, no crea otra base.

El propietario configuró la conexión local. Los cambios en Supabase se aplican manualmente desde SQL Editor; crear archivos SQL en este repositorio no los ejecuta en la base remota.

Para desarrollo recomendamos un proyecto `reservania-dev`; para operar con clientes, otro `reservania-prod`. Son nombres propuestos, no proyectos ya creados. No se crea una BD por cancha o rubro: varios negocios compartirán tablas, separados por `business_id`, relaciones y permisos RLS.

| Dato | Destino | Estado |
| --- | --- | --- |
| Nombre RINCONCITO UNVIERSITARIO y tipo sports_courts | public.businesses | SQL de alta preparado |
| Local, dirección, Maps, zona y horario | public.branches | Datos reales en configure_rinconcito.sql, pendientes de aplicar |
| Única cancha, modalidades, duración, precio y adelanto fijo | public.resources | Datos reales en configure_rinconcito.sql, pendientes de aplicar |
| Dueño y encargados | public.business_memberships | Sin asignar hasta crear las cuentas |
| Identidad y login | auth.users, administrado por Supabase Auth | Login por implementar; no insertar usuarios por SQL |
| Clientes, reservas y pagos | Futuras migraciones del mismo proyecto | Tablas y operaciones aún no implementadas |
| Capturas de pago | Futuro bucket privado de Supabase Storage y metadatos en PostgreSQL | No implementado |

## 1. Crear o elegir el proyecto

Nombre provisional de la plataforma: **Reservania** (05/10/2026). Si ya creaste un proyecto Supabase con el nombre anterior, puedes usarlo: no necesitas recrear la base ni repetir migraciones por cambiar la marca. En el código la variable del negocio ahora se llama `RESERVANIA_BUSINESS_ID`.

En [Supabase Dashboard](https://supabase.com/dashboard), crea/selecciona el proyecto de desarrollo. Guarda la contraseña en un gestor. No pegues contraseñas ni claves secretas en el chat.

## 2. Crear el esquema

Desde SQL Editor ejecuta en orden:

1. `supabase/migrations/202610030001_foundation.sql`: crea las cuatro tablas y sus permisos.
2. `supabase/migrations/202610040001_draft_catalog.sql`: permite registrar borradores con datos desconocidos en NULL y exige precios/modalidad antes de activar una cancha.

Si ya aplicaste la primera, ejecuta solo la segunda. Las migraciones se aplican una vez; no se borran tablas existentes. No se han ejecutado ni validado contra tu PostgreSQL desde aquí.

## 3. Registrar el negocio a mano

Copia `supabase/seed.sql` en SQL Editor y ejecútalo. Inserta exactamente un negocio, un local y una cancha; no añade clientes, reservas ni movimientos financieros. Se puede repetir sin sobrescribir los datos existentes.

Identificadores:

- Negocio: `a1000000-0000-4000-8000-000000000001`.
- Local: `a2000000-0000-4000-8000-000000000001`.
- Cancha: `a3000000-0000-4000-8000-000000000001`.

El negocio se guarda con `published=false` y la cancha con `active=false`. Así no publicamos una oferta incompleta. `Cancha única` es una etiqueta administrativa, puedes cambiarla por su nombre real.

Para este negocio, utiliza los dos archivos del apartado «Paso actual». Importes en céntimos PEN: S/ 30 = 3000 y S/ 10 = 1000. `deposit_fixed_cents` representa adelanto por reserva; `deposit_per_hour_cents` queda NULL. La base impide configurar ambos modos simultáneamente.

La preparación de zona horaria es America/Lima y moneda PEN conforme al alcance del proyecto. No presupone una dirección del local.

## 4. Conectar la web

Copia `.env.example` a `.env.local` y configura los valores de tu proyecto:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://TU_PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=TU_CLAVE_PUBLICABLE
RESERVANIA_BUSINESS_ID=a1000000-0000-4000-8000-000000000001
```

Usa la clave publicable, nunca service_role ni una secret key. Reinicia el servidor. La lectura pública está en `/api/v1/catalog`.

- 503 NOT_CONFIGURED: faltan variables.
- 503 DATABASE_UNAVAILABLE: conexión, esquema o permisos incorrectos.
- 404 BUSINESS_NOT_PUBLISHED: no existe o aún está oculto; es esperado tras el alta en borrador.
- 200: catálogo publicado leído de PostgreSQL.

Para mostrar el catálogo tras completar los datos, establece `resources.active=true` y `businesses.published=true` en Table Editor. Esto publica el catálogo, **no habilita reservas ni pagos**. El panel actual tampoco permite consultar borradores privados: hasta implementar Auth se gestionan desde Supabase.

## 5. Verificar el alta

En SQL Editor puedes consultar:

```sql
select id, name, published from public.businesses
where id = 'a1000000-0000-4000-8000-000000000001';
select id, name, active, hourly_price_cents, deposit_per_hour_cents
from public.resources
where business_id = 'a1000000-0000-4000-8000-000000000001';
```

Debe existir una sola cancha para ese negocio. SQL Editor es administrativo: estas consultas no prueban el aislamiento RLS. Antes de producción faltan pruebas de acceso con visitantes y usuarios de distintos negocios.

## Limpieza de la versión anterior

Se eliminó el generador de datos ficticios, las operaciones simuladas y el antiguo seed de tres canchas. Al cargar la nueva web se borra solamente `nuba-demo-v1` del almacenamiento de ese navegador; no afecta otras claves. Otros navegadores se limpian al abrir la versión nueva.

Si ejecutaste el SQL de ejemplo anterior en una base remota, esos registros no se han borrado desde aquí: no tenemos conexión. El alta actual usa identificadores nuevos y no los reutiliza. Antes de limpiar registros remotos hay que revisar su contenido y dependencias; no se ejecutan borrados generales.

## Lo que sigue

Auth y permisos del panel, reservas transaccionales, disponibilidad por HTTP y WebSockets, comprobantes privados y movimientos de pago reales. No existe modo alternativo local cuando falla Supabase.

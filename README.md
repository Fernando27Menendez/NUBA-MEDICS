> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](docs/MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Reservania · Web con datos reales

Primer negocio: **RINCONCITO UNVIERSITARIO**, una sola cancha. Sin simulaciones, reservas locales ni bots.

## Ejecutar

Requiere Node.js 24 y npm.

```powershell
npm.cmd ci
npm.cmd run dev
```

Abrir http://127.0.0.1:3000. El catálogo y la disponibilidad se consultan en Supabase; si falla, se muestra un error sin datos ficticios. El panel requiere login y membresía de negocio. La agenda manual requiere la nueva migración de reservas; los cobros y el autoservicio de clientes siguen pendientes.

## Alta del negocio

Seguir [la guía de Supabase](docs/GUIA_SUPABASE.md) en el orden indicado. Para el proyecto ya conectado, el siguiente paso es [aplicar la migración de agenda](docs/AGENDA_REAL.md). No repetir migraciones anteriores. El seed inserta únicamente negocio, local y una cancha en borrador.

La base es PostgreSQL en Supabase, esquema `public`. El catálogo, la membresía y los horarios están conectados; las nuevas tablas `bookings` y `availability_versions` se crean al aplicar la migración de agenda. El navegador no guarda reservas locales.

- [Dónde entra cada dato y cómo cargarlo](docs/GUIA_SUPABASE.md).
- [Arquitectura modular](docs/MODULOS.md).
- [Estado y pendientes reales](docs/ESTADO_IMPLEMENTACION.md).

Verificar con `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run test:e2e` y `npm.cmd run build`. Las pruebas de navegador requieren Edge en Windows. Las pruebas usan entradas técnicas aisladas; no cargan datos en la aplicación ni en Supabase.

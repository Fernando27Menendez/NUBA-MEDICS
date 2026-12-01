> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Módulos actuales · 04/10/2026

- `src/app`: rutas Next.js y API HTTP versionada.
- `src/modules/catalog`: lectura real del negocio y recursos, estados de conexión, alta prevista y configuración informativa.
- `src/modules/agenda`: estado pendiente hasta conectar disponibilidad real.
- `src/modules/bookings`: estado pendiente de reservas/cobros y formato de moneda.
- `src/modules/booking-web`: web pública con reservas aún no habilitadas.
- `src/lib/supabase`: cliente del servidor con clave publicable y RLS; sin bypass de permisos.
- `supabase/migrations`: esquema versionado y soporte para borradores.
- `supabase/seed.sql`: alta manual real de un negocio, un local y una cancha.

Se retiró el módulo demo, su almacenamiento y sus reglas financieras simuladas. El catálogo proviene de GET /api/v1/catalog; nunca de una lista de respaldo. Un fallo HTTP muestra error y no equivale a catálogo vacío. El panel no es todavía privado y no expone información sensible: solo catálogo publicado y estado de preparación.

La futura API de reservas deberá imponer transacciones, exclusión de intervalos, precios de servidor, autorización e idempotencia. Las invalidaciones Realtime se publicarán después del commit y se recuperarán mediante snapshots HTTP. No se implementó ninguna de esas garantías en esta entrega.

La ruta sigue siendo web primero y Android/iOS con Expo posteriormente. Las apps nativas consumirán la misma API; DOM, CSS y pantallas Next.js no son componentes nativos reutilizables. Escalabilidad y aislamiento requieren pruebas de carga y de permisos antes de producción.

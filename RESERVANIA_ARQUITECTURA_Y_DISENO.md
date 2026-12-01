> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](docs/MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Reservania — Canchas, tiempo real, escalabilidad y diseño

> **Alcance vigente · 04/10/2026:** web primero, sin bots ni simulaciones. Primer negocio: RINCONCITO UNVIERSITARIO, una sola cancha. El catálogo solo procede de Supabase; hasta conectar cada servicio se muestran estados pendientes. Alta manual y ubicación de datos en [guía Supabase](docs/GUIA_SUPABASE.md). El [estado de implementación](docs/ESTADO_IMPLEMENTACION.md) distingue el código actual del producto objetivo. Android/iOS quedan para después.

**Versión:** 0.4 · **Fecha:** 03/10/2026.  
**Documento asociado:** [Plan maestro](RESERVANIA_PLAN_MAESTRO.md).  
**Estado:** base web y catálogo real preparados; conexión remota, reservas y pagos pendientes. Simulación retirada.

**Propuesta de fases añadida el 03/10/2026:** [RESERVANIA_FASES.md](RESERVANIA_FASES.md) concreta entregables web/móvil y propone pagos manuales, evidencia y registro de adelanto/saldo para un local. Las propuestas nuevas requieren sincronizar estados y contratos antes de implementar; no se consideran resueltos automáticamente los hallazgos de la revisión técnica.

## 1. Qué estaba contemplado y qué cambia

| Punto solicitado | Situación anterior | Decisión de esta revisión |
| --- | --- | --- |
| Primer negocio de canchas sintéticas | El piloto propuesto era barbería/salón | Cambiar flujo, tarifas, datos, pantallas y pruebas a canchas |
| Mostrar varias opciones disponibles | Previsto para profesionales | Generalizar a recursos y mostrar cantidad de canchas libres durante toda la duración |
| Elegir cancha o persona | Había selección de profesional | Selección explícita de cancha; persona reservable según configuración |
| WebSockets | Realtime estaba mencionado sin protocolo detallado | Adoptar Supabase Realtime Broadcast sobre WebSockets y definir recuperación |
| Segundo plano | Outbox y tareas descritas de forma general | Separar colas, consumidores, reintentos, expiración y conciliación |
| Escalabilidad | Base razonable, sin etapas ni límites medibles | Diseñar API sin estado, canales acotados, control de carga y crecimiento por métricas |
| UI minimalista y fundamentos | Reglas generales de accesibilidad y bocetos | Tres direcciones visuales, bibliografía, tokens y pruebas de comprensión |

Se conservan PostgreSQL, el aislamiento entre negocios, las transacciones de reserva, Google Auth y la salida web primero. No hace falta sustituir el stack para introducir WebSockets.

**Canal y alcance inicial confirmados:** entrada directa mediante la web del local, sin bots ni autorespuestas. La fase 1 incluye web adaptable de autoservicio y panel de encargados; no requiere aplicaciones instaladas. Los entregables y fases vigentes están en [RESERVANIA_FASES.md](RESERVANIA_FASES.md). La API y los contratos se preparan desde este lanzamiento para que Android/iOS los consuman posteriormente.

## 2. Reservas de canchas como primer producto

### 2.1 Cancha, encargado y persona reservable

Separaremos tres conceptos:

| Concepto | Ejemplo | ¿Su disponibilidad limita la reserva? |
| --- | --- | --- |
| Recurso físico exclusivo | Cancha 1, Cancha 2 | Sí, no puede tener dos reservas superpuestas |
| Usuario administrador | Encargado de recepción | No por defecto; puede gestionar varias canchas a la vez |
| Persona reservable | Entrenador, árbitro o un profesional de otro rubro | Sí, si el servicio contratado exige su presencia |

Una persona puede tener permisos administrativos y además ser reservable, pero serán relaciones diferentes. Cada empleado reservable debe corresponder a una identidad de recurso única dentro del negocio, evitando dobles agendas por sucursal.

El piloto contemplará una cancha completa por reserva. Si una cancha grande se divide en dos pequeñas, no basta con darles identificadores diferentes: habría que modelar sus unidades físicas compartidas y bloquearlas conjuntamente. Esa modalidad queda pendiente de confirmar antes de ofrecerla.

### 2.2 Flujo del cliente

1. Abrir el enlace web del local y elegir modalidad/duración —por ejemplo 60 o 120 minutos—.
2. Elegir fecha y consultar la agenda. Mantener un filtro opcional de cancha o características.
3. Ver «18:00 · 2 canchas disponibles» y abrir sus opciones.
4. Comparar nombre, fotografía pequeña, tamaño/modalidad, iluminación y precio exacto.
5. Elegir una cancha. Si corresponde, elegir persona o «sin preferencia» entre opciones compatibles.
6. Identificarse, revisar resumen y solicitar la retención transaccional.
7. Pagar y recibir confirmación.

Seleccionar en pantalla no crea una retención. Esta comienza cuando el servidor acepta la solicitud y devuelve su vencimiento. De esta manera explorar canchas no bloquea inventario. Si hay un cambio mientras el cliente inicia sesión, se conserva su selección y se ofrece una alternativa al revalidar.

Ejemplo para reservar de 18:00 a 20:00:

| Cancha | 18:00–19:00 | 19:00–20:00 | Resultado para 120 min |
| --- | --- | --- | --- |
| 1 | Libre | Ocupada | No disponible |
| 2 | Ocupada | Libre | No disponible |
| 3 | Libre | Libre | Disponible |

El resumen muestra **una cancha disponible**, no dos. Para una modalidad que requiera cancha y entrenador, se comprueba la intersección de sus intervalos y compatibilidad; se cuentan canchas elegibles, sin multiplicar el resultado por cada entrenador posible.

### 2.3 Tarifas y horarios

- Modalidades iniciales propuestas de 60/120 minutos e inicios cada 60 minutos; configurables.
- Horarios y cierres por cancha, además del horario del local.
- Tarifas por cancha, día de semana, franja y fechas de vigencia. Rechazar reglas ambiguas de igual prioridad.
- Si una reserva cruza dos tarifas, sumar segmentos en servidor y mostrar el desglose antes de retener. Para el piloto las fronteras de tarifa se alinearán con los bloques de venta.
- Si una parte del intervalo no tiene una tarifa aplicable, no ofrecerlo hasta corregir la configuración.
- Una reserva de 23:00 a 01:00 debe mostrar ambos días y comprobar ambos intervalos de apertura.
- Guardar el precio y las condiciones al crear la retención. No modificar su precio durante el plazo vigente aunque cambie la tarifa del catálogo.
- Bloqueos por mantenimiento no se mostrarán como reserva pagada; serán grises.
- La cancelación por lluvia u otras condiciones debe tener una política definida por el local antes de activar pagos.

Los campos específicos de cancha irán en `court_details`. Las modalidades, recursos y asignaciones mantendrán el núcleo común para los próximos rubros. Los permisos de encargados seguirán en membresías; no se crearán usuarios Auth para cada cancha.

## 3. Arquitectura de tiempo real y backend

### 3.1 Selección recomendada

**Next.js para web y API HTTP, PostgreSQL para integridad, Supabase Realtime Broadcast para WebSockets y colas persistentes para trabajo asíncrono.** La aplicación móvil usará la misma API y el mismo servicio Realtime.

Supabase documenta Broadcast como opción recomendada frente a suscripciones directas a cambios de Postgres cuando se priorizan escala y seguridad. Broadcast puede distribuir mensajes a los clientes mediante WebSocket. Usaremos ese transporte administrado con eventos del dominio diseñados por Reservania. [Comparación oficial](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes), [Broadcast](https://supabase.com/docs/guides/realtime/broadcast).

No agregaría Socket.IO al mismo tiempo: sería otra solución para una necesidad ya cubierta. Un gateway propio puede evaluarse si las métricas, cuotas o contratos lo justifican. La separación propuesta es una decisión operativa, no una afirmación de que Vercel no admite WebSockets: su documentación actual indica soporte con límites de duración y afinidad de conexión. [Vercel](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections).

```mermaid
flowchart LR
    LINK[Enlace HTTPS del local] --> C
    C[Web y apps móviles] -->|Comandos y consultas HTTPS| A[API Reservania sin estado]
    C -->|Login| AU[Supabase Auth]
    A --> T[Operaciones transaccionales]
    T --> DB[(PostgreSQL)]
    DB -->|Mensaje sanitizado tras commit| RT[Supabase Realtime Broadcast]
    RT -->|WebSocket| C
    DB --> O[Outbox transaccional]
    O --> Q[Colas persistentes]
    Q --> WK[Trabajadores con reintentos]
    WK --> EXT[Correo, conciliación y recordatorios]
    A --> PG[Pasarela]
    PG --> WH[Webhook: verificar y persistir]
    WH --> DB
```

Los comandos seguirán usando HTTP: retener, confirmar desde pago validado, cancelar y reprogramar. WebSockets avisarán que un dato cambió. El transporte en tiempo real no sustituye la transacción que decide quién obtiene el horario.

En fase 1, el cliente del diagrama es la web; Android/iOS se añaden después. No se implementa integración de WhatsApp. El enlace general es compartible y no concede permisos de gestión.

La primera salida incluye pruebas en navegadores de escritorio y móviles, especialmente retorno de OAuth, checkout, carga de capturas y recuperación al cerrar la ventana. Las funciones de captura/adelanto manual se especifican en el documento de fases y requieren sincronizar sus estados antes de implementar.

### 3.2 Módulos y responsabilidad

| Módulo | Responsabilidad |
| --- | --- |
| Identidad y acceso | Validar sesión, membresías, roles y alcance de sucursal |
| Catálogo | Negocios, canchas, modalidades, características y tarifas |
| Disponibilidad | Calcular intervalos vendibles por duración y recursos compatibles |
| Reservas | Retener, expirar, cancelar y reprogramar atómicamente |
| Pagos | Intentos, validación de cobros, conciliación y devoluciones |
| Tiempo real | Emitir invalidaciones seguras, versionadas y acotadas |
| Trabajos | Procesar efectos externos con seguimiento y reintentos |
| Reportes | Consultas y agregados para el dueño, fuera del camino crítico |

Inicialmente son módulos de un backend, no servicios separados. La API no guardará sesiones, bloqueos ni temporizadores de reservas en memoria. Su lógica estará en paquetes internos y operaciones SQL, desacoplada de los componentes React y de Server Actions, para poder cambiar el alojamiento sin reescribir las reglas.

### 3.3 Canales y privacidad

| Canal lógico | Suscriptores | Contenido permitido |
| --- | --- | --- |
| Disponibilidad de un local y día | Visitantes de ese calendario | Identificador público del local, fecha, revisión e invalidación |
| Operación de una sucursal | Encargados autorizados | Aviso de cambio de reserva; detalle por API autorizada |
| Mis reservas | Cliente autenticado | Aviso relativo a sus reservas o pagos |

Los canales privados requerirán autorización; conocer su nombre no da permiso para suscribirse. Renovar o retirar membresías exigirá actualizar/revalidar suscripciones. No se copiarán datos personales al canal público. [Autorización de Realtime](https://supabase.com/docs/guides/realtime/authorization).

Como el cliente puede consultar horarios sin login, el canal de disponibilidad puede ser público. Sus mensajes se tratarán como **señales no confiables para volver a consultar**, nunca como instrucciones que cambian cobros o reservas. Los publicadores legítimos serán de servidor; la configuración elegida deberá restringir envíos cuando sea posible. Un mensaje público falso no podrá crear ocupaciones, elevar permanentemente una versión local ni generar consultas ilimitadas: habrá validación de formato, coalescencia y límites.

No se suscribirá cada casilla por separado. Una conexión del SDK atenderá los canales necesarios de la pantalla visible, con bajas al cambiar de local/fecha y al desmontar componentes. Para una semana se suscribirá solo a los días visibles. El panel privado tendrá un conjunto equivalente según sus permisos.

### 3.4 Contrato de evento y consistencia

Ejemplo conceptual de invalidación pública:

```json
{
  "schema_version": 1,
  "event_id": "uuid",
  "type": "availability.changed",
  "branch_public_id": "local-publico",
  "local_date": "2026-09-24",
  "revision": 184,
  "emitted_at": "2026-09-24T23:00:00Z"
}
```

No incluye nombre del cliente, teléfono, referencia de pago ni identificador privado de reserva.

En la misma transacción que cambia una ocupación se incrementará `availability_versions` para cada día local afectado y se insertará un mensaje sanitizado mediante el mecanismo de Broadcast desde base. La publicación efectiva ocurrirá después del commit. El emisor deberá cubrir reservas, vencimientos, bloqueos, horarios, tarifas y desactivaciones. Para cambios de configuración extensos podrá usarse un aviso de revalidación del local en lugar de expandir miles de fechas.

Los eventos son pistas para reconsultar. La respuesta HTTP contendrá la versión de los datos, `server_time` y el próximo vencimiento relevante sin identificar al cliente. Datos y revisión deben leerse sobre una instantánea consistente. Solo una respuesta del servidor establecerá la versión aceptada por la interfaz.

Se tolerarán eventos duplicados, fuera de orden o perdidos. No se prometerá entrega exactamente una vez. Un evento nuevo durante una consulta marcará el resultado como pendiente de revalidar; una respuesta antigua no sobrescribirá una más reciente. Los cambios de ambos días de una reserva que cruce medianoche se publicarán juntos desde la misma transacción.

Las filas de revisión y los recursos se bloquearán en un orden documentado y estable. La revisión por local/día puede convertirse en un punto de contención: si la medición lo muestra, se dividirá por recurso/día conservando una forma consistente de invalidar consultas agregadas.

### 3.5 Conexión, reconexión y expiración

1. Abrir la suscripción y esperar confirmación; mientras tanto mostrar carga o el último dato marcado como previo.
2. Consultar una instantánea por HTTP, registrando avisos que lleguen durante la carga.
3. Si hubo avisos concurrentes, repetir la consulta de forma coalescida hasta alcanzar un estado sin cambios pendientes; limitar frecuencia bajo actividad intensa.
4. Ante un evento, invalidar las consultas afectadas con TanStack Query, agrupando ráfagas inicialmente en una ventana de 150–300 ms.
5. Reconectar con retroceso exponencial y variación aleatoria; resuscribir y volver a consultar, sin depender de haber recibido todos los mensajes anteriores.
6. Revalidar al volver a la pestaña o app y realizar una comprobación periódica ligera mientras la agenda esté visible, inicialmente cada 60 segundos con variación aleatoria.
7. Si falla WebSocket pero HTTP funciona, usar consultas cada 15–30 segundos mientras la agenda esté visible, con backoff ante errores y rate limiting del servidor.
8. Si falla toda conexión, señalar que la agenda está desactualizada y no aceptar comandos offline.

TanStack Query dispone de invalidación y reconsulta de datos; la estrategia por fechas, versiones y eventos de Reservania es diseño propio. [Documentación](https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation).

El próximo vencimiento enviado por HTTP permitirá programar una reconsulta local cuando expire una retención. No se enviará un evento por cada segundo del contador. El servidor tratará las retenciones vencidas como no ocupantes al consultar y las liberará bajo bloqueo al reservar; un trabajo periódico limpiará su estado persistido, inicialmente cada minuto. La expiración comercial ocurre por reloj del servidor, no por la puntualidad de Cron.

Una confirmación o un cobro no se pintará como completado antes de la respuesta válida del servidor. Se puede anticipar visualmente la selección o mostrar «Guardando», manteniendo reversión y errores comprensibles.

### 3.6 Trabajo en segundo plano fiable

| Operación | Tratamiento |
| --- | --- |
| Validar disponibilidad, asignar cancha y retener | Sincrónica y transaccional; resultado inmediato al cliente |
| Crear checkout | Petición externa después de commit, con timeout e idempotencia |
| Recibir webhook | Verificar autenticidad, persistir evento duradero y responder; procesamiento recuperable |
| Aplicar pago | Trabajador prioritario consulta proveedor y ejecuta transición idempotente; conciliación de respaldo |
| Actualizar calendario conectado | Broadcast tras commit, sin esperar correos o reportes |
| Confirmación por correo | Outbox y cola; reintentos por destinatario/evento |
| Recordatorio | Cola programada; volver a verificar estado y fecha antes de enviar |
| Expiración | Consulta y operación de reserva respetan vencimiento; limpieza periódica |
| Reembolso/conciliación | Trabajo rastreable, reintentos controlados y alerta si requiere intervención |
| Estadísticas | Agregados periódicos, nunca recalcular todo el historial al abrir la agenda |

La outbox guarda la intención en la misma transacción del negocio. Un despachador coloca el trabajo en una cola persistente. Si cae después de encolar y antes de marcarlo, puede repetir: por eso cada consumidor llevará una clave de deduplicación y registrará el resultado. Supabase Queues será la primera cola elegida; Cron iniciará lotes acotados y las funciones consumidoras finalizarán dentro de sus límites de ejecución. [Queues](https://supabase.com/docs/guides/queues).

Para pagos, el webhook intentará activar al consumidor inmediatamente después de persistir; el barrido periódico recuperará activaciones perdidas. No se dependerá de un proceso en memoria que continúe después de responder. Las tareas de fondo de funciones tienen límites; la cola conserva el trabajo cuando una ejecución termina. [Límites del trabajo de fondo](https://supabase.com/docs/guides/functions/background-tasks).

Se definirá timeout, ventana de visibilidad, reintentos con backoff, máximo de intentos y una bandeja de fallos para cada clase. Reservar presupuesto de ejecución para pagos y vencimientos antes de correos o analítica. Los trabajadores concurrentes tomarán trabajos mediante leases o mecanismos de la cola, sin procesar indefinidamente el mismo fallo.

Para operaciones externas con resultado incierto, consultar primero su estado antes de repetir. La idempotencia de Reservania no garantiza que un proveedor de correo o pago deduplique por sí mismo. Los pagos tardíos seguirán la política explícita de devolución/conciliación del plan maestro.

## 4. Rendimiento y crecimiento sostenible

### Frontend

- Renderizar catálogo y contenido público con las capacidades de servidor de Next.js; cargar el calendario interactivo solo donde se usa.
- Consultar un rango acotado y los recursos pertinentes; no descargar el historial del negocio para calcular huecos en el navegador.
- Claves de caché por negocio, sucursal, fecha, duración y filtros; purgar datos privados al cerrar sesión o cambiar de rol/negocio.
- Conservar el contenido previo mientras se revalida y mostrar estados discretos, evitando pantallas que parpadean en cada evento.
- Cargar fotos comprimidas, tamaños adecuados y dimensiones reservadas; cargar reportes y animaciones avanzadas bajo demanda.
- Cancelar consultas obsoletas al cambiar rápidamente de fecha y evitar un efecto de React que cree varias suscripciones para la misma vista.
- Virtualizar listas grandes solo tras medir; conservar navegación y semántica accesibles de la agenda.
- Usar CSS para transiciones simples y Motion solo para interacciones que ayuden a comprender un cambio.
- En móvil nativo, no asumir que el sistema mantendrá un socket en segundo plano. Al volver se sincronizará; las notificaciones push serán un canal adicional en la fase móvil.

### Backend y base de datos

- API horizontalmente escalable sin estado local. Clientes de base y pool de conexiones acordes con el entorno de ejecución.
- Índices y consultas por negocio/recurso/rango; pruebas con `EXPLAIN ANALYZE` y datos representativos antes de aumentar infraestructura.
- Límites de rango, tamaño de página, solicitudes y retenciones por cuenta/local para evitar agotamiento de recursos.
- Precio, disponibilidad final y pagos siempre validados contra la fuente transaccional, sin confiar en una caché o réplica atrasada.
- Caché pública para catálogo; inicialmente evitar caché compartida de disponibilidad. Si se incorpora, incluir revisión/TTL y revalidar toda escritura.
- Bloqueos limitados a los recursos implicados y transacciones cortas; vigilar tiempo de espera, conexiones y contención.
- Usar lotes y paginación en trabajos. Separar reportes costosos del camino de reserva.
- Mantener región de API/base próxima y medir desde dispositivos del mercado objetivo.
- No crear shards, réplicas o un Redis obligatorio antes de conocer el cuello de botella.

### Etapas y señales para evolucionar

| Etapa | Arquitectura | Señal que justifica el siguiente cambio |
| --- | --- | --- |
| Piloto | Next.js + Supabase + Broadcast + colas/funciones acotadas | Incumplimiento medido de latencia, atraso o cuotas bajo carga prevista |
| Varios locales | Más cómputo según necesidad, consumidores concurrentes y consultas optimizadas | Límites de ejecución o despliegue de API/trabajadores afectan operación |
| Operación mayor | API Node y trabajadores desplegables por separado; contratos existentes | Aislamiento, costos o cargas específicas justifican separar módulos |
| Escala alta | Partición/archivo de históricos, procesamiento de reportes separado; evaluación de gateway y almacenamiento | Métricas demuestran un cuello concreto y una prueba verifica la mejora |

El número de negocios no es suficiente para dimensionar. Mediremos conexiones simultáneas, cambios por segundo, receptores por canal, reconsultas, costo por reserva y latencia.

Ejemplo de cálculo de demanda —no capacidad prometida—: 100 locales con 20 visitantes simultáneos representan aproximadamente 2.000 conexiones. Un evento por segundo enviado a 20 visitantes implica unas 20 entregas por segundo en ese local; si sucede a la vez en los 100, serían unas 2.000 entregas por segundo más las consultas HTTP resultantes. Las cuotas y la facturación del proveedor deben contrastarse con ese patrón, no solo con la cantidad de reservas.

### Objetivos y pruebas

| Indicador | Objetivo inicial de diseño |
| --- | --- |
| Reserva duplicada sobre el mismo recurso | Ninguna en pruebas de concurrencia; invariante de base de datos |
| Disponibilidad HTTP | p95 < 1 s con la carga acordada del piloto |
| Commit → actualización visible con conexión sana | p95 < 2 s, incluyendo invalidación y reconsulta |
| Recuperación tras reconexión | Agenda sincronizada antes de presentarse como actualizada |
| Confirmación visible tras recibir webhook válido | p95 < 5 s bajo operación normal del proveedor; alertar y conciliar si se retrasa |
| Experiencia web pública | LCP ≤ 2,5 s, INP ≤ 200 ms y CLS ≤ 0,1 en el percentil 75, separando móvil y escritorio |
| Costo | Medir conexiones, mensajes, ejecución y correo por negocio/reserva |

Los objetivos web usan las métricas de referencia de [Core Web Vitals](https://web.dev/articles/vitals); deben medirse en dispositivos y redes reales, no solo en una computadora de desarrollo. Todos los objetivos quedan sujetos a prueba, no constituyen un SLA contratado.

Escenarios obligatorios:

1. Cincuenta intentos concurrentes sobre la misma cancha: solo una retención vigente.
2. Misma hora y canchas distintas: ambas reservas válidas.
3. Dos horas sin una misma cancha libre: no ofrecer disponibilidad agregada falsa.
4. Reserva cruzando medianoche: cambios visibles en ambos días.
5. Caída de WebSocket con HTTP disponible: consulta de respaldo y reserva válida.
6. Eventos perdidos, duplicados, falsos o fuera de orden: no corrompen estado ni provocan consultas sin límite.
7. Caída del trabajador después de llamar a un proveedor: conciliación sin duplicar el efecto comercial.
8. Cambio de membresía: canal privado y API dejan de exponer datos fuera del alcance permitido.
9. Ráfaga de reconexiones: backoff y consultas agrupadas mantienen la carga dentro de límites.
10. Reserva, mantenimiento y cambio de horario concurrentes: no generan un estado incompatible.

## 5. Dirección de UI: minimalismo con información visible

### 5.1 Fundamentos y cómo los aplicaremos

Las siguientes aplicaciones son decisiones para Reservania inspiradas en estas fuentes; no son citas literales ni resultados de experimentos realizados con nuestros usuarios.

| Fuente | Aporte | Aplicación propuesta en Reservania |
| --- | --- | --- |
| Steve Krug, *Don't Make Me Think, Revisited* | Claridad y facilidad para recorrer una interfaz | Etiquetas «Elegir cancha», «Duración» y «Pagar adelanto»; evitar iconos sin texto en acciones principales |
| Don Norman, *The Design of Everyday Things* | Señales, correspondencia entre acción y resultado y feedback | Una celda seleccionable parece accionable; retención, pago y confirmación tienen respuestas distintas |
| Adam Wathan y Steve Schoger, *Refactoring UI* | Jerarquía y decisiones visuales consistentes | Tamaño y peso destacan hora/precio; espaciado y contraste separan información sin exceso de bordes |
| Heurísticas de Nielsen | Reconocimiento, estado visible y control del usuario | Conservar el resumen de cancha/hora y ofrecer volver o cambiar sin perder el contexto |

Referencias de los autores: [Steve Krug](https://sensible.com/dont-make-me-think/), [Don Norman](https://jnd.org/books/the-design-of-everyday-things-revised-and-expanded-edition/), [Refactoring UI](https://refactoringui.com/). Referencia de usabilidad: [Nielsen Norman Group](https://www.nngroup.com/articles/ten-usability-heuristics/).

En términos de percepción, agruparemos fecha, duración y cancha por proximidad; mantendremos alineación estable entre horas y columnas; y revelaremos detalles secundarios al seleccionar una opción. Así se reduce lo que la persona debe recordar sin esconder precio, políticas o disponibilidad. La preferencia por reconocer opciones en vez de recordarlas tiene aplicación directa en formularios y navegación. [Reconocimiento y memoria](https://www.nngroup.com/articles/recognition-and-recall/).

### 5.2 Psicología y teoría del color

No basaremos la marca en afirmaciones universales como «el azul genera confianza» o «el verde hace comprar». Los efectos dependen del contexto, cultura, contraste y tarea; la literatura pide prudencia al convertir asociaciones en reglas de producto. [Revisión sobre color y funcionamiento psicológico](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2015.00368/full).

Para Reservania la elección tendrá una función concreta:

- **Tono:** reservar verde/amarillo/rojo para los estados que ya reconoce el usuario.
- **Luminosidad:** usar texto oscuro sobre fondos claros y comprobar contraste de cada combinación.
- **Saturación:** superficies suaves para una agenda densa; acento más intenso en la acción principal y foco.
- **Jerarquía:** la cancha elegida tendrá borde y marca de selección además del color de disponibilidad.
- **Redundancia:** texto, icono y estado accesible; nunca comunicar solo mediante color.

El rojo de una cancha ocupada no significa que la compra de su dueño haya fallado. En «Mis reservas» una reserva confirmada mostrará una marca de confirmación y texto claro; el semáforo pertenece al contexto de disponibilidad.

### 5.3 Tres alternativas visuales

| Opción | Paleta de marca propuesta | Apariencia | Evaluación |
| --- | --- | --- | --- |
| **A. Claro funcional — recomendada** | Fondo `#F8FAFC`, tarjetas `#FFFFFF`, texto `#0F172A`, acento índigo `#4F46E5` | Limpia, tipografía legible, bordes discretos y espacio moderado | Buena separación del semáforo; adaptable a deportes y futuros rubros |
| B. Deportivo sobrio | Fondo `#F4F4F5`, blanco, grafito `#18181B`, acento azul `#0369A1` | Encabezados más marcados, fotos reales de canchas, geometría contenida | Aporta identidad deportiva al piloto; conviene mantener el panel más neutral |
| C. Cálido editorial | Fondo `#FAF7F2`, blanco, texto `#292524`, acento violeta `#6D28D9` | Superficies cálidas, fotografías y más aire | Útil si la marca busca cercanía y otros servicios; cuidar densidad de la agenda |

Recomiendo **A** para el producto y fotos del local para dar identidad deportiva a su página pública. La recomendación se basa en separar funciones del color y reutilizar el sistema entre rubros; no en prometer un efecto psicológico del índigo. Las tres alternativas son propuestas propias que deben compararse con el mismo contenido y las mismas tareas.

No activaría un modo oscuro como requisito del primer piloto. Puede incorporarse con tokens semánticos y revisión de contraste posterior; no basta invertir los colores.

### 5.4 Tokens iniciales de la opción A

| Token | Propuesta | Uso |
| --- | --- | --- |
| `brand` | `#4F46E5` | Botón principal y borde de selección |
| `background` / `surface` | `#F8FAFC` / `#FFFFFF` | Fondo y paneles |
| `text` / `muted-text` | `#0F172A` / `#475569` | Texto principal y secundario |
| `available-bg` / `available-text` | `#DCFCE7` / `#166534` | Disponible, con círculo o icono y etiqueta |
| `held-bg` / `held-text` | `#FEF3C7` / `#92400E` | En proceso, con reloj y etiqueta |
| `occupied-bg` / `occupied-text` | `#FEE2E2` / `#991B1B` | Ocupado, con candado y etiqueta |
| `unavailable-bg` / `unavailable-text` | `#F1F5F9` / `#475569` | Cierre o mantenimiento, con etiqueta |
| Tipografía | Sistema sans-serif inicialmente; cuerpo 16 px | Menos descarga y buena legibilidad |
| Espaciado | Escala de 4/8/12/16/24/32 px | Consistencia entre pantallas |
| Radios | 8–12 px | Tarjetas y controles discretos |
| Botones | Altura mínima propuesta de 44 px | Interacción táctil cómoda |
| Hora y contador | Cifras tabulares | Evitar saltos de ancho |

Son tokens de partida, no una certificación de accesibilidad. Antes de aprobar el diseño se comprobarán texto normal ≥ 4,5:1, texto grande ≥ 3:1 y contraste aplicable de componentes/foco ≥ 3:1, además de teclado y lector de pantalla. Una superficie pastel no se usará por sí sola como borde suficiente para identificar un control. [WCAG 2.2](https://www.w3.org/WAI/WCAG22/quickref/).

### 5.5 Pantallas y comportamientos

**Escritorio del dueño:** barra lateral compacta; filtros y fecha sobre la agenda; horas verticales y canchas en columnas. Al seleccionar una reserva se abre un panel lateral. La vista semanal exige elegir cancha para mantener una matriz legible.

**Cliente en móvil:** fecha y duración visibles; lista de franjas con cantidad disponible; selector de cancha como panel con tarjetas; resumen persistente y un único botón principal. Las opciones ocupadas pueden verse sin revelar datos de terceros. El filtro «Solo disponibles» será opcional.

**Selección de persona:** solo aparece si la modalidad permite o exige contratar a alguien. «Encargado de atención» como dato informativo no implica reservar su tiempo.

**Cambios en vivo:** actualizar la celda afectada con una transición breve, conservar scroll y foco y mostrar «Ese horario cambió» cuando afecte la selección. No reordenar opciones mientras alguien está pulsando ni lanzar un toast por cada evento.

**Estados obligatorios:** primera carga, vacío, error recuperable, actualización silenciosa, retención, vencimiento, pago verificándose, confirmación y desconexión. Los mensajes accesibles anunciarán cambios importantes sin leer toda la agenda cada segundo.

### 5.6 Frameworks y componentes actuales

| Herramienta | Decisión | Beneficio concreto |
| --- | --- | --- |
| Next.js + React + TypeScript | Mantener | Web pública, panel, API y contratos tipados |
| CSS con tokens | Implementado en la primera interfaz | Colores semánticos, estados y diseño adaptable; Tailwind queda como alternativa posterior |
| Radix Dialog + Lucide | Implementado en la primera interfaz | Diálogos accesibles e iconos; shadcn/ui se reevaluará si necesitamos más primitivas |
| Motion para React | Añadir de forma selectiva | Transición de paneles y cambios de selección; respetar movimiento reducido |
| TanStack Query | Usar en agenda y datos interactivos | Revalidación específica tras eventos y manejo de errores |
| React Native + Expo | Mantener para fase móvil | Componentes nativos sobre la misma API; compartir tokens y contratos |

Tailwind permite centralizar variables de tema; shadcn/ui aporta código de componentes que podemos adaptar. Motion ofrece mecanismos para respetar la preferencia de movimiento reducido. [Tailwind](https://tailwindcss.com/docs/theme), [shadcn/ui](https://ui.shadcn.com/docs), [Motion](https://motion.dev/docs/react-use-reduced-motion).

La primera implementación usa Radix para el diálogo y una agenda específica de Reservania. Tailwind, shadcn y Motion mencionados arriba son alternativas aún no instaladas. Antes de añadir un calendario externo se comprobarán licencia de vista por recursos, accesibilidad y peso. Las versiones instaladas están fijadas en package.json y package-lock.json.

Interacciones propuestas: transiciones de 120–200 ms, panel lateral que preserva contexto y una confirmación discreta al seleccionar. CSS será suficiente para hover/foco; Motion se reservará para transiciones compuestas. Desactivar desplazamientos animados cuando el usuario prefiera movimiento reducido. Evitar fondos animados, contadores parpadeantes y confeti que distraiga de la reserva.

## 6. Siguiente ejecución y decisiones pendientes

Orden recomendado:

1. Precisar cuántas canchas tiene el local, horarios, duración mínima, tarifas y adelanto.
2. Elegir la dirección visual —A es la propuesta predeterminada, todavía no aprobada por el usuario—.
3. Prototipar la agenda con varias canchas, selector móvil, retención y pago.
4. Validar con el encargado y clientes: encontrar una franja, distinguir estados y escoger cancha.
5. Implementar esquema, restricciones, tarifas y pruebas de concurrencia.
6. Implementar API, Broadcast, recuperación y colas; verificar los casos de fallo descritos.
7. Integrar pagos y operación del piloto según el plan maestro.

Pendientes del negocio: duración de bloques; alquiler continuo después de medianoche; canchas físicamente subdivisibles; tarifas por hora; persona reservable opcional; condiciones por lluvia; y aceptación de reservas sin adelanto. Ninguno cambia la decisión ya tomada de comenzar con canchas sintéticas.

No se contratan servicios ni se despliega infraestructura en esta revisión. Los presupuestos y tiempos del plan maestro deberán ajustarse una vez conocidas las reglas del local y medida la carga del prototipo.

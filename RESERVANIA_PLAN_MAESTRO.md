> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](docs/MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Reservania — Plan de producto, arquitectura y lanzamiento

> **Alcance vigente · 04/10/2026:** web primero, sin bots ni simulaciones. Primer negocio: RINCONCITO UNVIERSITARIO, una sola cancha. El catálogo solo procede de Supabase; hasta conectar cada servicio se muestran estados pendientes. Alta manual y ubicación de datos en [guía Supabase](docs/GUIA_SUPABASE.md). El [estado de implementación](docs/ESTADO_IMPLEMENTACION.md) distingue el código actual del producto objetivo. Android/iOS quedan para después.

**Versión:** 0.4, web primero; automatización de WhatsApp fuera del alcance inicial.  
**Fecha de actualización:** 3 de octubre de 2026.  
**Estado:** base web y catálogo real preparados; conexión remota, reservas y pagos pendientes. Simulación retirada.
**Objetivo:** lograr que un primer negocio gestione su agenda y reciba reservas reales con pago, sin depender de llamadas o de hojas de cálculo.

**Propuesta de fases añadida el 03/10/2026:** [RESERVANIA_FASES.md](RESERVANIA_FASES.md) detalla una primera web para un local, adelanto con tarjeta/Yape, captura con revisión manual y cobro presencial del saldo. Incluye alternativas y decisiones pendientes; sus nuevos estados y reglas deben armonizarse con este plan antes de implementar.

## 1. Propuesta y decisiones iniciales

Reservania será una plataforma de reservas para negocios que venden servicios asociados a tiempo y recursos: canchas, profesionales, sillas, cabinas o espacios. El centro de la experiencia será una agenda visual similar a un horario escolar.

El primer negocio será **un local de canchas sintéticas**, con una o varias canchas reservables. El cliente verá cuántas opciones están disponibles en una franja y elegirá una cancha específica. El modelo admitirá otros rubros y profesionales reservables; las primeras pantallas y pruebas estarán centradas en alquiler de canchas.

La revisión detallada de recursos, WebSockets, escalabilidad y alternativas visuales está en [Arquitectura y diseño](RESERVANIA_ARQUITECTURA_Y_DISENO.md). Este plan conserva la visión general; el documento complementario concreta cómo implementarla.

La ruta confirmada es **web adaptable completa para un local → consolidación web → varios negocios → Android e iOS**, reutilizando el backend. Desde fase 1 el cliente consulta, se identifica, reserva y paga por la web; el dueño tiene un panel privado. No necesita instalar una aplicación. La PWA instalable es opcional para una fase posterior; una reserva siempre requerirá conexión. El enlace se puede compartir manualmente; no implementaremos automatizaciones de mensajería en este alcance.

Decisiones propuestas, modificables antes de implementar:

| Tema | Propuesta inicial | Motivo |
| --- | --- | --- |
| Primer mercado | Perú, PEN y zona `America/Lima`, como supuesto pendiente de confirmar | Acotar pagos, idioma y operación |
| Primer rubro | Canchas sintéticas, confirmado por el usuario | Reservar una cancha durante un intervalo completo |
| Producto | Una plataforma Reservania compartida por muchos negocios | Evitar mantener una aplicación independiente por local |
| Canal inicial | Web del primer local con enlace compartible | Autoservicio sin instalar apps; panel privado para encargados |
| Web | Next.js + React + TypeScript | Página pública, reservas y administración en un proyecto |
| Aplicaciones | React Native + Expo + TypeScript | Android e iOS con una base móvil compartida |
| Base de datos | PostgreSQL administrado en Supabase | Relaciones, transacciones y control de cruces de horario |
| Acceso | Supabase Auth; Google y código por correo | Reducir fricción y evitar desarrollar autenticación propia |
| Producción web | Vercel Pro; Supabase de pago | Despliegue administrado y operación inicial sencilla |
| Cobros | Checkout alojado de una pasarela compatible con el país | Reducir el manejo de información de tarjetas |
| Modelo comercial Reservania | Suscripción mensual por negocio, inicialmente gestionada por web | Separar el cobro de Reservania del pago de las citas |

La selección tecnológica es una recomendación de arquitectura. Las capacidades y condiciones comerciales citadas se revisaron en documentación oficial; habrá que volver a verificar precios y políticas al contratar o publicar.

## 2. Qué debe lograr la primera versión

### Cliente

1. Abrir la web del negocio mediante su enlace compartible.
2. Consultar servicios, duración, precio y disponibilidad sin iniciar sesión.
3. Elegir duración, fecha y hora, y después una de las canchas disponibles; también se podrá filtrar primero por cancha. Mostrar nombre, características y precio antes de retenerla.
4. Identificarse con Google o código por correo antes de retener el horario.
5. Ver un resumen con precio, adelanto, saldo y condiciones.
6. Obtener una retención temporal y pagar.
7. Recibir confirmación y consultar, cancelar o reprogramar según la política.

### Negocio

1. Configurar su perfil, canchas, modalidades de alquiler, tarifas, encargados y horarios.
2. Compartir un enlace o QR de reservas.
3. Ver su agenda en tiempo casi real.
4. Registrar también las citas recibidas por teléfono o presencialmente.
5. Bloquear mantenimiento, cierres y otras excepciones por cancha o local.
6. Consultar pagos, próximas citas, cancelaciones e inasistencias.
7. Recibir avisos sin tener que aprobar manualmente cada reserva pagada.

La entrada inicial es la web del negocio. El enlace se comparte manualmente; no autentica al visitante ni concede permisos. Un buscador de todos los negocios queda para una fase posterior.

### Fuera del primer lanzamiento

Inventario, planillas, emisión tributaria, fidelización, reseñas, marketplace, clases grupales, capacidad compartida mayor que uno, reservas recurrentes, sincronización bidireccional con calendarios externos y servicios que requieren varias etapas o varios profesionales. Son ampliaciones posibles, pero cada una necesita reglas específicas.

## 3. Agenda: colores y reglas del negocio

| Representación | Significado público | Regla |
| --- | --- | --- |
| Verde + «Disponible» | Se puede solicitar ese horario | Todos los recursos necesarios están libres durante el servicio completo y sus márgenes |
| Amarillo + reloj + «En proceso» | Hay una retención temporal pendiente de pago | Nadie más puede tomar ese mismo recurso en ese intervalo |
| Rojo + candado + «Ocupado» | Existe una reserva confirmada | El horario está comprometido, aunque pudiera quedar saldo por pagar |
| Gris + «No disponible» | Fuera de horario, descanso, bloqueo o tiempo pasado | No se puede reservar |

**El color representa disponibilidad; no sustituye al estado del pago.** Una cita confirmada con un adelanto puede estar roja y mostrar «Saldo pendiente» al dueño. No se publicarán nombres, servicios contratados ni datos personales de otros clientes.

En la vista por cancha cada columna muestra su estado. En una vista agregada, si dos canchas están ocupadas y otra está libre durante toda la duración solicitada, se mostrará «1 cancha disponible» en verde. Al elegir la franja se abrirá la selección de cancha. Si no quedan libres pero hay retenciones vigentes, el resumen será amarillo; si todas las opciones operativas están ocupadas, rojo; si ninguna es operativa, gris. El detalle mostrará siempre el estado individual.

El encargado que administra el local no se consume al reservar una cancha. Para otros negocios, o si se ofrece un entrenador, el cliente podrá elegir una persona reservable y se comprobará su disponibilidad. La selección será opcional por configuración de producto. Una cancha exclusiva tiene capacidad de una reserva simultánea, aunque jueguen varias personas.

### Valores iniciales propuestos

| Regla | Valor de partida |
| --- | --- |
| Intervalo entre inicios ofrecidos | 60 minutos para el piloto, configurable por local |
| Duración | 60 o 120 minutos como propuesta; el local decidirá sus modalidades |
| Margen de preparación o limpieza | Por cancha/modalidad; cero por defecto propuesto, hasta validar la operación |
| Retención de pago | 10 minutos, ajustable tras probar la pasarela |
| Anticipación mínima | 60 minutos, configurable |
| Ventana para reservar | 30 días, configurable |
| Pago | Adelanto configurable o pago completo |
| Cancelación/reprogramación | Política explícita del negocio, mostrada antes de pagar |

Estos valores son hipótesis de producto. Deben ajustarse con el negocio piloto. Reservar 120 minutos exige una misma cancha libre durante todo el intervalo; no basta con tener una cancha libre la primera hora y otra la segunda. Se admitirán horarios que crucen medianoche y tarifas por franja con un precio total explícito antes del pago.

### Estados internos

La disponibilidad verde se calcula; no se guardará una fila por cada casilla libre.

```text
held ── pago validado dentro del plazo ──> confirmed ──> completed
  │                                          ├──────> no_show
  ├── plazo agotado ──> expired               └──────> cancelled
  └── cancelación ────> cancelled
```

Los pagos tienen estados propios: `pending`, `approved`, `failed`, `cancelled`, `refund_pending`, `partially_refunded`, `refunded` y `disputed`. Una reserva puede tener varios intentos de pago, pero un mismo cobro nunca debe contabilizarse dos veces.

Para reservas presenciales sin adelanto, un miembro autorizado podrá confirmar la cita como «pago en local». Se registrará quién lo hizo; esto no equivale a marcar el pago como recibido.

## 4. Cómo impediremos reservas duplicadas

La pantalla orienta al usuario; la base de datos decide si la operación es válida. La actualización en tiempo real no evita por sí sola que dos personas intenten reservar simultáneamente.

Proceso de retención:

1. La API valida identidad, negocio, modalidad, cancha y persona reservable si aplica, reglas y límites de solicitudes.
2. Calcula duración, márgenes y precio en el servidor; no acepta estos valores como autoridad desde el teléfono.
3. En una transacción bloquea los recursos afectados en orden estable, libera retenciones vencidas relacionadas y vuelve a verificar horarios y excepciones.
4. Inserta la reserva y todas sus asignaciones de recursos. Una restricción de exclusión impide intervalos superpuestos.
5. Si hay conflicto devuelve una respuesta recuperable —por ejemplo HTTP 409— y alternativas actualizadas.
6. Después del commit crea el intento de checkout. Si falla, permite reintentar sobre la misma retención sin duplicarla; el vencimiento permanece vigente.

Cada recurso de capacidad uno tendrá asignaciones con un intervalo `tstzrange` de límites `[inicio, fin)`, incluyendo preparación y limpieza. Se utilizará una exclusión GiST por negocio, recurso e intervalo para asignaciones activas. PostgreSQL documenta esta combinación de rangos y restricciones para evitar superposiciones. [Referencia de PostgreSQL](https://www.postgresql.org/docs/15/rangetypes.html).

No se pondrá `now()` en el predicado de un índice para intentar que las retenciones expiren solas. La expiración será una transición explícita: un trabajo periódico la ejecutará y la operación de reservar limpiará también las retenciones vencidas pertinentes, bajo los mismos bloqueos. Así un retraso del trabajo no vuelve reservable dos veces un horario.

La disponibilidad pública descontará solo ocupaciones efectivas y retenciones aún vigentes; cualquier disponibilidad mostrada se revalida al solicitarla. Cambiar horarios laborales, crear bloqueos o reprogramar citas usará el mismo protocolo de concurrencia. No se podrá crear un descanso encima de una cita sin resolver esa cita explícitamente.

Reglas complementarias:

- Usar el reloj del servidor para vencimientos; el contador del navegador es informativo.
- Guardar instantes en UTC y la zona IANA de cada sucursal; construir horarios laborales en su zona local.
- Usar claves de idempotencia para retenciones, cobros, reprogramaciones y reembolsos.
- Reprogramar de forma atómica: si el nuevo intervalo no puede asignarse, se conserva el anterior.
- Por defecto el cliente elige una cancha concreta antes de retenerla. Si se habilita «cualquiera disponible», asignar un recurso concreto dentro de la transacción y mostrarlo antes de pagar; no cambiarlo silenciosamente después.
- Guardar precio, moneda, duración y política aplicados como una copia histórica en la reserva.
- No mantener una transacción de base de datos abierta mientras se consulta a la pasarela.

### Pago aprobado después del vencimiento

El webhook y el vencimiento compiten bajo bloqueo de la misma reserva y sus recursos. Si la retención ya expiró, un pago tardío **no confirmará automáticamente la cita**: se registrará como cobro sin reserva vigente y se iniciará la devolución o el procedimiento de conciliación del proveedor, con aviso al cliente y al negocio. El proceso debe tener seguimiento hasta su resolución. Esta política evita quitarle el horario a una persona que lo reservó después.

## 5. Stack propuesto

| Capa | Selección | Uso en Reservania |
| --- | --- | --- |
| Lenguaje | TypeScript | Contratos y validaciones coherentes entre aplicaciones |
| Web | Next.js + React | Páginas públicas, flujo de reserva, panel administrativo y API HTTP |
| Diseño web | CSS con tokens + Radix Dialog + Lucide en la primera interfaz; Tailwind/shadcn/Motion se reevaluarán al crecer | Sistema visual minimalista y componentes accesibles sin añadir dependencias todavía innecesarias |
| Móvil | React Native + Expo + Expo Router | Aplicación Android/iOS después del piloto web |
| Datos remotos | TanStack Query cuando haya interacción cliente | Revalidación, caché y recuperación de consultas |
| Validación | Zod | Validación explícita de entradas en servidor y contratos compartidos |
| Backend inicial | API versionada en Next.js + funciones SQL transaccionales | Un núcleo de reservas compartido por web y móvil |
| Datos | Supabase PostgreSQL | Datos relacionales, permisos y transacciones |
| Identidad y archivos | Supabase Auth + Storage | Sesiones y archivos con controles de acceso |
| Actualizaciones | Supabase Realtime Broadcast sobre WebSockets | Invalidaciones por local/fecha y canales privados por usuario o rol; reconexión y reconsulta |
| Tareas | Outbox transaccional + Supabase Queues + consumidores acotados invocados por Cron | Expiración, recordatorios y conciliación con reintentos, deduplicación y seguimiento de fallos |
| Correo | Resend o proveedor SMTP transaccional equivalente | Códigos de acceso, confirmaciones y recordatorios |
| Observabilidad | Sentry + registros estructurados | Errores, fallos de pago y seguimiento de incidentes |
| Verificación | Vitest, Playwright y pruebas SQL/RLS | Reglas, recorridos y aislamiento entre negocios |
| Código y despliegue | GitHub, GitHub Actions, Vercel y Expo EAS | Revisión, validación y publicación repetible |

Se fijarán versiones estables compatibles al comenzar; no se dependerá de versiones canary ni de actualizaciones automáticas sin validación. La agenda será un componente de dominio específico, con pruebas de teclado y rendimiento. Antes de adoptar un calendario externo se revisarán soporte de recursos y licencia comercial.

Next.js admite despliegue en Node.js y Docker, lo que deja una salida futura de Vercel. Expo permite compilar y enviar aplicaciones a tiendas, aunque la revisión y publicación siguen siendo procesos de Apple y Google. [Next.js](https://nextjs.org/docs/app/getting-started/deploying), [Expo Build](https://docs.expo.dev/build/setup/), [Expo Submit](https://docs.expo.dev/deploy/submit-to-app-stores/).

Referencias de los componentes complementarios: [shadcn/ui](https://ui.shadcn.com/docs/components), [TanStack](https://tanstack.com/libraries/react), [trabajos en Supabase](https://supabase.com/blog/processing-large-jobs-with-edge-functions). Su incorporación exacta se resolverá al implementar cada módulo.

### Alternativas de base de datos

| Opción | Evaluación para este proyecto |
| --- | --- |
| PostgreSQL administrado en Supabase | Recomendación: centraliza datos e identidad y permite expresar las invariantes de reservas en SQL |
| PostgreSQL administrado en otro proveedor | Alternativa válida si se prefiere separar autenticación, archivos y despliegue; exige más integración |
| Firestore o MongoDB | No los elegiría como base principal aquí: el problema necesita muchas relaciones y control preciso de intervalos; no significa que sea imposible implementarlo |
| PostgreSQL autoadministrado | Posponer: implica que el equipo opere parches, recuperación, disponibilidad y monitoreo |

No propongo microservicios ni Redis al inicio. Un backend modular y una base relacional bien protegida son una base razonable para el piloto. La necesidad de más infraestructura se decidirá con métricas.

## 6. Arquitectura compartida por web y móvil

```mermaid
flowchart TD
    B[Enlace web del local] --> W
    W[Web y PWA Next.js] --> A[API Reservania /api/v1]
    M[Android e iOS con Expo] --> A
    W --> I[Supabase Auth]
    M --> I
    A --> D[(PostgreSQL: reservas y recursos)]
    A --> P[Pasarela de pago]
    P --> H[Webhook verificado]
    H --> D
    D --> O[Outbox y colas persistentes]
    O --> N[Correo y notificaciones]
    D --> R[Supabase Broadcast: WebSockets tras commit]
    R --> W
    R --> M
```

La lógica de reservas estará en operaciones transaccionales comunes. Web y móvil no escribirán libremente sobre tablas de pagos o asignaciones. Las lecturas autorizadas podrán usar RLS; las operaciones sensibles pasarán por la API y permisos explícitos.

El cliente nunca recibirá una clave de servicio de Supabase ni secretos de pago. El acceso de servidor que pueda omitir RLS exigirá comprobaciones explícitas de identidad y negocio. Las funciones privilegiadas tendrán permisos mínimos y un `search_path` fijado.

El canal público de disponibilidad transportará únicamente invalidaciones sanitizadas; no se expondrán eventos completos de reservas privadas. Tras reconexión, cambio de fecha o regreso a la app, se consultará el estado actual. Si solo falla WebSocket pero HTTP funciona, se usará consulta periódica limitada y las reservas seguirán pasando por validación transaccional. Sin conexión al servidor se conservará una vista marcada como desactualizada y se impedirá enviar reservas.

La API será modular y sin estado de sesión en memoria. Realtime gestionará las conexiones persistentes por separado y los trabajadores procesarán tareas fuera de las peticiones. La sección 3 del documento complementario define contratos de eventos, recuperación, límites, métricas y crecimiento por etapas.

Estructura propuesta:

```text
apps/
  web/                 # Sitio, panel y API
  mobile/              # Expo, en fase posterior
packages/
  domain/              # Tipos y reglas compartidas sin secretos
  contracts/           # Esquemas de entrada/salida
  design-tokens/       # Colores, espaciado y tipografía
supabase/
  migrations/          # Esquema, funciones, permisos e índices
  tests/               # Integridad y aislamiento
docs/                  # Decisiones, operación y especificaciones
```

Se compartirán contratos y reglas, no necesariamente todos los componentes visuales: una agenda de escritorio y una pantalla móvil tienen necesidades distintas.

## 7. Modelo de datos y separación por negocio

**Una base compartida, con `business_id` en las entidades del negocio.** Los tipos de negocio se guardarán como catálogo y configuración; canchas, barberías y salones compartirán el núcleo transaccional, con reglas específicas por modalidad.

| Entidad | Contenido principal |
| --- | --- |
| `business_types` | Rubros y plantillas iniciales de configuración |
| `businesses` | Nombre, slug público, tipo principal, estado y configuración |
| `branches` | Sucursales, dirección y zona horaria |
| `profiles` | Perfil global mínimo vinculado a la identidad de Auth |
| `business_memberships` | Usuario, negocio, rol y estado de acceso |
| `membership_branches` | Alcance de acceso por sucursal cuando se necesite |
| `customers` | Ficha de cliente del negocio; vínculo opcional con usuario registrado |
| `services` | Modalidades de alquiler o servicios, duración, márgenes y estado |
| `service_resources` | Canchas/recursos compatibles con cada modalidad |
| `resource_rate_rules` | Tarifas por cancha, día, franja y vigencia, sin ambigüedad entre reglas |
| `staff` | Personas que pueden prestar servicios; no confundir con permisos administrativos |
| `staff_services` | Qué servicios puede realizar cada profesional |
| `resources` | Recursos de capacidad uno: cancha, profesional, cabina o silla |
| `court_details` | Modalidad deportiva, superficie, aforo informativo e iluminación |
| `service_resource_requirements` | En el piloto, una cancha exclusiva; persona adicional solo si la modalidad la exige |
| `working_hours` | Horarios semanales de sucursal y recursos |
| `schedule_exceptions` | Festivos, ausencias, aperturas especiales y descansos |
| `bookings` | Cliente, servicio, estado, vencimiento y condiciones históricas |
| `resource_allocations` | Ocupación de recursos por reserva o bloqueo, intervalo y estado activo |
| `payment_attempts` | Proveedor, importe, moneda, identificador externo y estado |
| `payment_events` | Recepción deduplicada de notificaciones de la pasarela |
| `refunds` | Devoluciones, importe, motivo y seguimiento |
| `notification_outbox` | Eventos persistidos con la reserva; entregas y reintentos por destino |
| `availability_versions` | Revisión de disponibilidad por local y día, modificada con las ocupaciones |
| `audit_logs` | Actor, acción, fecha y cambios relevantes |
| `business_subscriptions` | Plan y estado comercial del negocio en Reservania, cuando se automatice |

Las entidades se crearán según se implemente su funcionalidad; esta tabla es el modelo objetivo, no una obligación de construir todas las ampliaciones antes del piloto.

Un cliente puede usar su cuenta en varios negocios, pero cada negocio solo verá su propia relación e historial. Los clientes registrados por recepción pueden existir sin una cuenta Reservania. Vincular esa ficha a una cuenta requerirá verificación; no se hará por coincidencia de nombre o correo aportado por terceros.

### Integridad y robustez

- Claves foráneas compuestas con `business_id` para impedir referencias cruzadas entre negocios, incluso si un identificador es válido.
- Índices por negocio, sucursal, fecha, recurso y estado, ajustados con planes de consulta reales.
- Importes en unidades menores enteras y moneda explícita; nunca cálculos monetarios con coma flotante.
- Restricciones de duración positiva, fin posterior al inicio y valores monetarios válidos.
- Unicidad de eventos de pago y claves de idempotencia, con alcance de proveedor/cuenta.
- Desactivar modalidades, canchas o profesionales sin borrar su historial de reservas.
- Migraciones SQL versionadas; ningún cambio manual irreproducible en producción.
- Evitar guardar fotos, comprobantes o documentos binarios directamente en tablas; usar almacenamiento de objetos con permisos.
- JSONB solo para configuración variable; las relaciones y campos críticos tendrán columnas y restricciones.

### Acceso por rol

| Rol | Alcance |
| --- | --- |
| Visitante | Perfil público, servicios y disponibilidad sanitizada |
| Cliente | Sus propias reservas y pagos; sin datos de otros clientes |
| Profesional reservable | Su agenda y los datos necesarios para atender sus citas, cuando aplique |
| Encargado/recepción | Agenda de canchas y clientes de sus sucursales autorizadas |
| Dueño | Configuración, equipo y reportes de su negocio |
| Soporte Reservania | Acceso excepcional, limitado y auditado |

RLS aplicará permisos por operación, no solo filtros de lectura. También se revisarán vistas, funciones, canales en tiempo real y Storage. Las pruebas incluirán intentar acceder al negocio B desde una sesión del negocio A. [Documentación RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## 8. Login, Google y cuentas

Propuesta: **Supabase Auth con Google y código de un solo uso por correo**. El cliente podrá explorar antes de identificarse. Dueños y personal accederán por invitación; iniciar sesión con un dominio o correo determinado no concederá automáticamente permisos administrativos.

Google requiere configurar el proyecto OAuth, identidad visual, orígenes y redirecciones autorizadas. Se solicitará acceso básico de identidad; no acceso a Gmail ni al calendario para reservar una cita. [Guía de Google en Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google).

Requisitos de implementación:

- Separar credenciales y callbacks de desarrollo, pruebas y producción.
- Usar PKCE y el flujo recomendado por el SDK; validar redirecciones y estado de autenticación.
- Web: sesiones con cookies seguras y protección de las operaciones autenticadas frente a CSRF según su mecanismo.
- Móvil: almacenamiento seguro de credenciales, deep links y retorno desde OAuth probados en dispositivos reales.
- OTP con vencimiento, límites de reintentos y envío; SMTP de producción para no depender del correo de desarrollo.
- MFA obligatorio para administradores de infraestructura y recomendado para dueños; exigirlo para acciones sensibles cuando se habilite.
- Vinculación de proveedores solo mediante flujos verificados; revocar sesiones al retirar acceso de personal.
- Recuperación de acceso, cierre de sesión, eliminación de cuenta y exportación de datos contemplados desde el diseño.

Para iOS se planificará **Sign in with Apple** junto con Google. Las reglas de Apple sobre login de terceros exigen evaluar una alternativa con determinadas garantías de privacidad y sus excepciones; se revisará el caso concreto al publicar. También se distinguirá el pago de servicios presenciales de la suscripción digital a Reservania. [Reglas de Apple, secciones 4.8 y 3.1](https://developer.apple.com/app-store/review/guidelines/).

## 9. Pagos y conciliación

Si el piloto es en Perú, propongo evaluar primero **Mercado Pago Checkout Pro**, sujeto a que el negocio pueda contratarlo y a confirmar medios de pago, tiempos de acreditación, comisiones y devoluciones. La documentación local describe el checkout alojado. No se asumirá que cualquier pasarela admite todos los métodos locales. [Documentación de Checkout Pro](https://www.mercadopago.com.pe/developers/es/docs/checkout-pro-preferences/overview).

Para el primer negocio, el cobro debe corresponder a su cuenta comercial. Reservania registrará el resultado. Incorporar más negocios exigirá validar el mecanismo de autorización o conexión de cuentas que permita el proveedor; no se usará una única cuenta de Reservania para mezclar fondos de todos los locales. Las credenciales comerciales se conservarán cifradas y solo accesibles al servidor.

Flujo propuesto:

1. Crear la retención de horario.
2. Crear el checkout con importe y referencia calculados en servidor.
3. El cliente paga en el entorno del proveedor.
4. La página de retorno muestra «Estamos verificando tu pago» hasta tener evidencia del servidor.
5. Verificar firma del webhook, persistir y deduplicar el evento; activar su procesamiento prioritario y consultar el pago al proveedor.
6. Validar cuenta receptora, moneda, importe, referencia y estado; confirmar la reserva dentro de una transacción si sigue vigente. Un trabajador con reintentos y conciliación recuperará el procesamiento ante fallos.
7. Guardar el evento de notificación en la misma transacción; un trabajador entrega el mensaje con reintentos.

La verificación de la firma debe seguir el formato exacto del producto elegido. [Referencia de webhooks](https://www.mercadopago.com.pe/developers/es/docs/links-and-debts/additional-content/your-integrations/notifications/webhooks).

El MVP debe probar pagos fallidos, abandonados, duplicados, tardíos, eventos fuera de orden y caídas temporales. Un proceso periódico conciliará los intentos pendientes con la pasarela. Solo se ofrecerán métodos compatibles con el plazo de retención elegido; los métodos de acreditación demorada requieren otra política antes de habilitarse.

Las cancelaciones seguirán una política aceptada y guardada en la reserva. Una devolución tendrá estado propio: no se mostrará «reembolsado» hasta la confirmación correspondiente. Cargar un comprobante o regresar a una URL de éxito no demuestra que el pago se haya recibido.

## 10. Diseño de experiencia y pantallas

### Criterios comunes

- Agenda como foco; navegación y acciones secundarias fuera de la cuadrícula.
- Identidad visual neutra con un color de marca distinto de los colores operativos.
- Verde, amarillo y rojo siempre acompañados por texto e iconos.
- Objetivo de accesibilidad WCAG 2.2 AA: contraste, teclado, foco visible, etiquetas y mensajes comprensibles. Como pauta de diseño móvil, áreas táctiles de al menos 44 × 44; verificar cada plataforma.
- Fecha, zona horaria, precio total, adelanto y saldo visibles antes de confirmar.
- Una acción principal por paso; conservar selecciones al volver atrás.
- No depender de pasar el mouse, arrastrar o distinguir colores para completar una tarea.
- Mensajes de error con una salida: «Ese horario acaba de ocuparse. Hay lugar a las 16:15».
- El amarillo indicará retención, no un error; usar tonos suaves con texto oscuro y comprobar contraste.

La referencia de accesibilidad será [WCAG 2.2](https://www.w3.org/WAI/WCAG22/quickref/). Cumplirla exige comprobar la implementación; elegir una biblioteca de componentes no garantiza el resultado.

### Pantallas del cliente

| ID | Pantalla | Contenido y acción principal | Estados que deben diseñarse |
| --- | --- | --- | --- |
| C01 | Página del negocio | Nombre, dirección, fotos, canchas, horario y «Reservar» | Local cerrado temporalmente, sin canchas publicadas |
| C02 | Modalidad de alquiler | Duración y características; tarifas orientativas identificadas | Modalidad no disponible |
| C03 | Horario y cancha | Fecha, duración, cantidad disponible; selector de cancha y precio exacto | Carga, ninguna cancha libre todo el intervalo, horario tomado, desconexión |
| C04 | Acceso y contacto | Google, correo con código y datos mínimos | Código vencido, reenvío, retorno de OAuth |
| C05 | Resumen y retención | Cancha, inicio/fin, duración, importe y política; «Ir a pagar» | Contador, retención vencida, checkout fallido |
| C06 | Verificación de pago | Estado consultado al servidor y ayuda | Procesando, rechazado, pago tardío en resolución |
| C07 | Confirmación | Código de reserva, dirección, calendario y «Ver mi reserva» | Confirmada, con saldo pendiente |
| C08 | Mis reservas y detalle | Próximas, pasadas, cancelar y reprogramar | Sin reservas, plazo de cancelación vencido, devolución pendiente |
| C09 | Mi cuenta | Contacto, proveedores vinculados y privacidad | Recuperación y eliminación de cuenta |

### Pantallas del negocio

| ID | Pantalla | Contenido y acción principal | Estados que deben diseñarse |
| --- | --- | --- | --- |
| B01 | Configuración inicial | Perfil → canchas → modalidades/tarifas → encargados → horarios → pagos → prueba → publicar | Configuración incompleta y validaciones |
| B02 | Agenda | Día/semana, canchas, filtros, «Nueva reserva» y «Bloquear horario» | Sin reservas, sin configurar, carga, desconexión |
| B03 | Detalle de reserva | Cliente, servicio, pago e historial; acciones según rol | Cancelada, reprogramada, devolución en curso |
| B04 | Canchas y tarifas | Alta, características, duración, márgenes, tarifas y adelanto | Duplicado, desactivado, cambios solo para futuras reservas |
| B05 | Encargados y horarios | Permisos, apertura, mantenimiento y cierres | Invitación pendiente, cierre con reservas afectadas |
| B06 | Clientes | Búsqueda, contacto e historial del negocio | Sin resultados, ficha sin cuenta vinculada |
| B07 | Cobros | Pagado, pendiente, devoluciones y conciliación | Pago sin reserva, fallo de proveedor |
| B08 | Resumen | Ocupación, reservas, inasistencias y cobros | Sin datos; métricas con definición visible |
| B09 | Configuración | Sucursal, políticas, enlace, notificaciones y cuenta comercial | Cambios no guardados, credenciales pendientes |

### Bocetos funcionales

Estos bocetos especifican estructura, no constituyen todavía un diseño visual final.

**Agenda administrativa de escritorio: día y columnas por cancha.**

```text
Reservania / Negocio                     [Sucursal ▾] [Mi cuenta]
Agenda  Canchas  Clientes  Encargados  Cobros  Configuración

[Hoy] [<]  Martes 22 septiembre  [>]  [Día | Semana]
[Canchas ▾]                   [+ Reserva] [Bloquear]
Disponible ○   En proceso ◷   Ocupado ▣   No disponible —

Hora        Cancha 1             Cancha 2             Cancha 3
18:00       ○ Disponible         ▣ Ocupado            ○ Disponible
19:00       ◷ En proceso         ▣ Ocupado            ○ Disponible
20:00       ▣ Ocupado            ○ Disponible         — Mantenimiento

Al elegir una cita: panel lateral con detalle y acciones.
```

La vista semanal mostrará días para una cancha seleccionada. No se intentará encajar días × todas las canchas en una matriz ilegible. Las tarjetas ocuparán una altura proporcional a su duración.

**Reserva en teléfono: día y lista accesible de horarios.**

```text
← Reservar en el negocio
Fútbol · 60 minutos                       [Cambiar]
Cancha: Mostrar todas                     [Filtrar]
Lun 21  [Mar 22]  Mié 23  Jue 24        [Calendario]

○ 18:00   2 canchas disponibles          [Ver canchas]
◷ 19:00   Sin libres; 1 en proceso
▣ 20:00   Todas ocupadas
○ 21:00   1 cancha disponible            [Ver cancha]

[Resumen de selección]
[Continuar]
```

Los datos del boceto son ilustrativos; la vista móvil representa otro estado de ejemplo. En móvil se conservarán los estados visibles y se ofrecerá un filtro «Solo disponibles», sin obligar al cliente a desplazarse horizontalmente por una semana completa. Para el dueño habrá vista diaria por cancha y una lista de próximas reservas. La selección de franja abre tarjetas comparables con nombre de cancha, características, importe y acción «Elegir esta cancha».

La dirección visual recomendada es **minimalismo claro con acento índigo**, manteniendo verde/amarillo/rojo exclusivamente para disponibilidad. Las tres opciones, su fundamento bibliográfico, tokens y microinteracciones están desarrollados en la sección 5 de [Arquitectura y diseño](RESERVANIA_ARQUITECTURA_Y_DISENO.md).

Antes de programar las pantallas completas se probará un prototipo con el dueño y entre tres y cinco clientes potenciales: encontrar una hora, entender el amarillo, pagar, cancelar y crear una cita manual. Se documentarán los puntos de confusión y los cambios.

## 11. Producción y operación

### Entornos

| Entorno | Datos | Uso |
| --- | --- | --- |
| Desarrollo | Ficticios, locales cuando sea viable | Construcción diaria |
| Staging | Ficticios y cuentas sandbox | Pruebas de integración y revisión del negocio |
| Producción | Datos reales | Operación comercial |

Cada entorno tendrá secretos, callbacks, URLs de webhook y base separados. Las vistas previas no accederán a producción. La región de la API y de la base se elegirá considerando latencia desde el mercado objetivo, disponibilidad y requisitos de residencia de datos.

### Pipeline y publicación web

1. Revisión de cambios y validación automática: tipos, lint y pruebas relevantes.
2. Migraciones y pruebas en staging, con datos ficticios.
3. Prueba integral de reserva, pago y cancelación.
4. Migraciones compatibles con la versión anterior, despliegue y comprobación posterior.
5. Validación del negocio piloto y activación del enlace público.

El rollback de aplicación no deshace automáticamente una migración. Los cambios de esquema se harán por etapas: añadir, migrar datos, cambiar lectores y retirar lo antiguo posteriormente. Una emergencia podrá pausar nuevas reservas manteniendo la consulta de citas existentes.

### Respaldos y recuperación

Configurar respaldos según el plan contratado, comprobar retención y ensayar una restauración antes del lanzamiento. Los respaldos de base no reemplazan una copia de los objetos de Storage. PITR tiene condiciones y costo propios. [Respaldos de Supabase](https://supabase.com/docs/guides/platform/backups).

Objetivos propuestos a acordar: RTO de 4 horas —tiempo para recuperar el servicio— y RPO de 24 horas si solo se contratan copias diarias. Perder un día de citas puede ser inaceptable: si el negocio necesita un RPO de minutos, se debe presupuestar PITR y comprobarlo. Estas cifras son metas internas, no garantías del proveedor. La conciliación de pagos ayudará a reconstruir cobros, pero no recupera todos los datos de agenda.

### Monitoreo y soporte

- Alertar sobre fallos de API, webhooks sin procesar, pagos sin reserva, retraso de trabajos y errores de notificación.
- Mantener identificadores de correlación; ocultar correos, teléfonos, tokens y datos de tarjetas en registros.
- Medir latencia de disponibilidad, conflictos, abandono de checkout y tasa de confirmación.
- Configurar alertas de gasto y límites de uso donde estén disponibles.
- Disponer de una guía para caída de pasarela, caída de base, devolución y restauración.
- Ofrecer una exportación autorizada de la agenda para contingencia; las citas registradas fuera del sistema deberán reconciliarse antes de reabrir reservas.

Antes de operar habrá políticas de privacidad, retención de datos, cancelación y soporte adaptadas al país. Identificar quién responde por los datos del negocio y de sus clientes, y revisar las obligaciones locales antes de publicarlas. No se presume que un texto genérico cubra todos los mercados.

Como referencia operativa se utilizará el [checklist de producción de Supabase](https://supabase.com/docs/guides/deployment/going-into-prod).

### Android e iOS

Después de validar el piloto web:

1. Implementar los recorridos móviles sobre la misma API.
2. Configurar identificadores, firma y cuentas de desarrollador bajo control del titular de Reservania.
3. Probar retorno de Google/Apple, checkout, enlaces de reservas, lector de pantalla y recuperación tras cerrar la app.
4. Distribuir con pruebas internas de Android y TestFlight.
5. Completar fichas, capturas, privacidad, eliminación de cuenta y acceso de revisión.
6. Cumplir los requisitos de pruebas correspondientes a la cuenta de Google Play.
7. Enviar a revisión y publicar por etapas, observando errores y pagos.

EAS Submit facilita el envío; no garantiza aprobación ni sustituye los pasos finales de las tiendas. Google tiene requisitos específicos para ciertas cuentas personales nuevas, que se revisarán al crear la cuenta. [Expo](https://docs.expo.dev/deploy/submit-to-app-stores/), [Google Play](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en).

## 12. Presupuesto inicial orientativo

Las cifras siguientes son referencias en USD, no cotizaciones ni límites garantizados. Excluyen desarrollo, impuestos, comisiones de cobro y costos por exceso de uso.

| Concepto | Referencia para planificar |
| --- | --- |
| Supabase | Pro desde aproximadamente USD 25/mes; cómputo adicional, otros proyectos y extras pueden aumentar el total |
| Vercel | Pro desde aproximadamente USD 20/mes; confirmar asientos y consumo contratado |
| Dominio | Reservar un presupuesto anual según nombre y registrador |
| Correo, monitoreo y trabajos | Estimar según volumen y cuotas de cada proveedor |
| Staging adicional y recuperación avanzada | Presupuestar por separado; no suponer que están incluidos |
| Pagos | Comisiones y eventuales costos de devolución según contrato del negocio |
| Tiendas y Expo | Verificar tarifas de cuentas y plan de compilaciones al iniciar móvil |

Las referencias publicadas de Supabase y Vercel suman aproximadamente **USD 45/mes de base** para una configuración pequeña; no representan el costo completo. Propongo reservar inicialmente **USD 70–150/mes para infraestructura de un piloto pequeño**, como margen de planificación que deberá reemplazarse por una estimación configurada. PITR, mensajería, mayor tráfico o varios entornos pueden superar ese rango. [Supabase Pricing](https://supabase.com/pricing), [Vercel Pricing](https://vercel.com/pricing).

La viabilidad comercial se medirá por negocio: ingreso de suscripción menos infraestructura atribuible, soporte y mensajería. Las tarifas que el cliente paga al local y las comisiones de su pasarela se contabilizan aparte de la suscripción Reservania. Las cifras anteriores son referencias de la revisión inicial del 20/09; esta revisión añade la necesidad de medir mensajes WebSocket, colas y ejecución de trabajadores antes de cerrar el presupuesto.

## 13. Plan de ejecución por entregables

La secuencia de fases de producto vigente está en [RESERVANIA_FASES.md](RESERVANIA_FASES.md): fase 1 con autoservicio web y panel; fase 2 de consolidación; fase 3 de varios negocios; fase 4 móvil; fase 5 de crecimiento. La tabla siguiente enumera hitos de desarrollo orientativos, no otra numeración de fases. Sus estimaciones anteriores deben revisarse incluyendo los flujos manuales de adelanto.

Estimación orientativa para una persona con experiencia y acceso oportuno al negocio piloto. Los plazos dependen de alcance, pruebas y altas comerciales; no son un compromiso de fecha.

| Hito | Entregable | Criterio de salida | Esfuerzo orientativo |
| --- | --- | --- | --- |
| 0. Definición | Rubro, reglas, política de pago y recorrido | Dueño puede explicar cómo manejará un día real | 3–5 días |
| 1. Diseño | Prototipo de agenda y reserva, estados y componentes | Pruebas de comprensión y ajustes documentados | 1 semana |
| 2. Fundamentos | Proyecto, migraciones, Auth, negocios y roles | Dos negocios de prueba aislados | 1–2 semanas |
| 3. Agenda | Servicios, equipo, horarios, retenciones y reservas manuales | Pruebas de concurrencia y reprogramación pasan | 2 semanas |
| 4. Cobros | Checkout, webhooks, expiración, devoluciones y avisos | Casos normales y fallos conciliados en sandbox | 1–2 semanas |
| 5. Piloto web | Autoservicio web, panel, configuración real y soporte | Cliente reserva en la web sin instalar apps; local concilia adelanto y saldo | Reestimar según integración de reservas y pasarela |
| 6. Móvil | Android/iOS sobre API estable | Pruebas en dispositivos y publicación aprobada | 3–5 semanas más revisión externa |

Orden sugerido de primeros tickets:

1. Especificar disponibilidad, retención y política de pago con ejemplos reales.
2. Diseñar C03, C05 y B02 antes de extender las demás pantallas.
3. Crear repositorio, estructura, migraciones y entornos.
4. Implementar identidad, membresías y pruebas entre negocios.
5. Implementar catálogo, horarios y motor transaccional de reservas.
6. Conectar agenda pública y administrativa al motor.
7. Integrar pago, conciliación y notificaciones.
8. Validar accesibilidad, operación, recuperación y piloto.

## 14. Criterios para considerar listo el primer negocio

### Integridad técnica

- [ ] Dos solicitudes simultáneas para la misma cancha e intervalo producen como máximo una retención vigente; para canchas distintas ambas pueden prosperar.
- [ ] La disponibilidad de 120 minutos requiere una misma cancha libre durante todo el intervalo.
- [ ] Un cambio aparece en las otras agendas conectadas y se recupera tras una desconexión o un evento perdido.
- [ ] Horarios que cruzan medianoche y tarifas por franja producen duración, disponibilidad e importe correctos.
- [ ] Un servicio con márgenes no puede cruzarse con otra cita o un bloqueo.
- [ ] Una retención vencida deja de impedir nuevas reservas aunque el trabajo periódico llegue tarde.
- [ ] Un pago tardío se concilia sin confirmar una reserva vencida ni desplazar otra cita.
- [ ] Webhooks repetidos y fuera de orden no duplican cobros, reservas ni devoluciones.
- [ ] Un negocio no puede consultar ni modificar datos de otro por API, SQL expuesto, Storage o tiempo real.
- [ ] Reprogramar a un horario ocupado conserva la cita original.
- [ ] Caídas y reintentos no pierden las notificaciones pendientes guardadas en la outbox.

### Experiencia y operación

- [ ] Se completa una reserva desde un teléfono real y una computadora.
- [ ] Los estados se entienden sin distinguir colores; el flujo funciona con teclado.
- [ ] El dueño puede configurar sus servicios y crear una reserva presencial sin asistencia técnica.
- [ ] Se verifican pago, cancelación y devolución reales de prueba con importes acordados.
- [ ] El negocio comprende adelantos, saldos y la política de pago tardío.
- [ ] Se prueba restauración y existe un responsable de soporte e incidentes.
- [ ] Se publican dominio, contacto, privacidad y condiciones aplicables.
- [ ] Credenciales y cuentas de producción pertenecen a sus titulares correspondientes.

Prueba de carga inicial propuesta: 50 solicitudes concurrentes sobre un mismo horario deben preservar la exclusión; en una carga representativa del piloto, objetivo de disponibilidad p95 menor a 1 segundo medido desde el mercado objetivo, excluyendo la pasarela. Son objetivos a verificar, no capacidad prometida de antemano.

### Validación de negocio durante el piloto

Observar durante dos semanas: porcentaje de reservas autónomas, abandono por paso, minutos administrativos por día, inasistencias, solicitudes de ayuda y pagos que requieren intervención. Una meta inicial propuesta es procesar al menos 20 reservas reales y lograr que el dueño opere una semana sin depender de asistencia técnica diaria. Estos umbrales deberán adaptarse al volumen del local.

## 15. Decisiones que revisaremos contigo

Estas preguntas no impiden usar este documento como base; sus respuestas modificarán el alcance antes de construir.

| Decisión | Supuesto actual | Qué cambia si se modifica |
| --- | --- | --- |
| País inicial | Perú | Moneda, pasarela, privacidad y despliegue |
| Primer negocio | Canchas sintéticas, confirmado | Validar horarios y modalidades del local concreto |
| Primer canal | Web adaptable; PWA opcional y apps después | Validar recorrido web; sin bots en el alcance inicial |
| Cobro para confirmar | Adelanto o pago total automático | Retenciones, saldos y devoluciones |
| Forma de reserva | Duración + fecha/hora + cancha elegida | Permitir filtrar primero por cancha; persona solo donde aplique |
| Recursos simultáneos | Una cancha por reserva | Entrenador, árbitro o canchas subdivididas requieren validar reglas adicionales |
| WebSockets | Realtime Broadcast, incluido en la arquitectura | Ajustar canales, cuotas y pruebas a la demanda |
| UI | Minimalismo claro con índigo, propuesta | Elegir entre las tres direcciones del documento complementario |
| Monetización Reservania | Suscripción por negocio | Facturación, planes y obligaciones de cobro |
| Recuperación | Presupuestar según pérdida máxima tolerable | Plan de respaldo, PITR y costo |

La próxima revisión debería precisar modalidades, tarifas, flujo de pago y dirección visual. El rubro de canchas sintéticas ya está confirmado. Después se elaborarán el prototipo visual y las migraciones iniciales, manteniendo estos documentos como registro de decisiones.

## 16. Historial

| Versión | Cambio |
| --- | --- |
| 0.1 | Propuesta inicial de producto, stack, datos, pantallas, operación y lanzamiento |
| 0.2 | Canchas sintéticas como primer rubro; selección de recursos, Broadcast/WebSockets, colas, escalabilidad y alternativas de UI fundamentadas |
| 0.3 | Aclaración de «por interno»: distribución por bot de WhatsApp, autoservicio web desde fase 1, panel privado y aplicaciones posteriores |

| 0.4 | Inicio de implementación modular web; bots fuera del alcance inicial. Estado efectivo documentado en docs/ESTADO_IMPLEMENTACION.md. |

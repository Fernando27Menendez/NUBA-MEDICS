> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](docs/MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Reservania — Fases de implementación y cobro de reservas

> **Alcance vigente · 04/10/2026:** web primero, sin bots ni simulaciones. Primer negocio: RINCONCITO UNVIERSITARIO, una sola cancha. El catálogo solo procede de Supabase; hasta conectar cada servicio se muestran estados pendientes. Alta manual y ubicación de datos en [guía Supabase](docs/GUIA_SUPABASE.md). El [estado de implementación](docs/ESTADO_IMPLEMENTACION.md) distingue el código actual del producto objetivo. Android/iOS quedan para después.

**Versión:** 0.3 · **Fecha:** 03/10/2026.  
**Estado:** base web y catálogo real preparados; conexión remota, reservas y pagos pendientes. Simulación retirada.
**Documentos relacionados:** [Plan maestro](RESERVANIA_PLAN_MAESTRO.md) y [Arquitectura y diseño](RESERVANIA_ARQUITECTURA_Y_DISENO.md).

## 1. Alcance acordado y supuestos

La primera fase será una **web para un solo local de canchas sintéticas**, con disponibilidad actualizada en tiempo real, reservas con adelanto y cobro del saldo presencialmente. Un local puede tener varias canchas y varios encargados.

Se contemplan tarjeta, Yape integrado a una pasarela y una alternativa manual mediante captura de Yape. El OCR será opcional: ayuda a leer una imagen, pero no valida la recepción del dinero.

**Alcance confirmado:** empezar por toda la interfaz web y modularizar el proyecto. Después conectar Supabase y cargar manualmente el primer negocio. Cliente y encargado usarán la web; no se desarrollan bots ni autorespuestas. Android/iOS serán posteriores.

El enlace de entrada es compartible y no concede permisos privados. La web será el canal inicial y su enlace se podrá compartir manualmente. La fase 1 incluye autoservicio web completo para el local y operación administrativa; no es solamente una maqueta o un panel interno.

Este documento concreta fases y propone reglas nuevas para pagos manuales. Las recomendaciones, plazos y valores ilustrativos no equivalen a decisiones comerciales aprobadas. Los hallazgos de consistencia de la revisión anterior siguen abiertos salvo donde aquí se plantea expresamente una resolución; deben sincronizarse con los otros documentos antes de implementar.

## 2. Ruta por fases

| Fase | Resultado | Alcance | Condición para avanzar |
| --- | --- | --- | --- |
| **1. Web de un local** | Cliente reserva en la web; encargados operan el local | Autoservicio web, identificación, mis reservas, canchas, tiempo real, adelanto y saldo presencial | Recorrido desde la web hasta cobro conciliado, sin instalar apps ni cruzar reservas |
| **2. Consolidación web** | Mejorar la operación con datos del piloto | Rendimiento, conversión, automatizaciones adicionales y PWA opcional | Métricas de operación/carga aceptadas y mejoras verificadas |
| **3. Varios locales/negocios** | Incorporación repetible con aislamiento | Roles por sucursal, alta de negocios, cuentas comerciales separadas y capacidad medida | Dos negocios no comparten datos ni cobros; carga objetivo superada |
| **4. Android e iOS** | Apps móviles sobre el backend existente | Expo, API compatible, autenticación, pagos, enlaces y notificaciones | Pruebas nativas y aprobación independiente de cada tienda |
| **5. Crecimiento operativo** | Más tráfico y funcionalidades sin degradar las reservas | Optimización, trabajadores independientes si hace falta y nuevos rubros | Cambios justificados por métricas y validados con carga |

La plataforma se diseña con `business_id` y `branch_id` desde fase 1, aunque solo se configure un negocio. No se construirá todavía un portal para incorporar negocios ni un marketplace. Ampliar a varias plataformas y soportar más tráfico son trabajos diferentes: ambos necesitan criterios de prueba propios.

## 3. Fase 1 — Web de reservas de un local

### 3.1 Usuarios y pantallas

| Pantalla | Función |
| --- | --- |
| Web del local | Entrada directa por enlace; ubicación, canchas, modalidades y acceso a disponibilidad |
| Agenda del cliente | Disponibilidad sanitizada por fecha/duración, selección de cancha e importe |
| Identificación del cliente | Google o código por correo antes de retener; recibir un enlace no autentica al cliente |
| Adelanto y confirmación | Resumen, tarjeta/Yape o captura, estado real del pago y reserva |
| Mis reservas | Consultar y cancelar según política; reprogramación dentro del alcance financiero definido |
| Acceso | Dueño y encargados invitados; sin registro público de administradores |
| Agenda | Día por canchas, semana por cancha, estados y última sincronización |
| Nueva reserva | Cliente/contacto, cancha, fecha, inicio/fin, total y adelanto requerido |
| Detalle | Reserva, pagos, evidencia, historial y acciones según rol |
| Pendientes de revisar | Capturas, importe declarado, vencimiento de revisión y responsable |
| Cobro presencial | Validar adelanto, registrar saldo y cerrar cuenta |
| Configuración | Canchas, horarios, tarifas, monto/porcentaje de adelanto y cuenta receptora |
| Cierre diario | Cobros verificados por medio, importes por revisar, saldos y devoluciones |

El cliente creará su reserva desde la web. El encargado también podrá registrar reservas recibidas por teléfono o presencialmente sin crear una cuenta del cliente. El enlace general del local es distinto de un enlace individual de pago: este último usará un token opaco, con vencimiento, revocable y de alcance limitado; no permitirá ver otras reservas, cambiar tarifas ni consultar el panel. La idempotencia y los límites se aplican también a las rutas de pago con token.

### 3.2 Entregables de fase 1

| Bloque | Entregable | Verificación |
| --- | --- | --- |
| 1A. Fundamentos | Proyecto, migraciones, roles, contrato API y ambientes separados | Solo usuarios autorizados ven datos privados; núcleo independiente de las pantallas |
| 1B. Agenda y reservas | Web del cliente y panel, identidad, canchas, tarifas, mis reservas y exclusión transaccional | Clientes y encargados comparten disponibilidad sin duplicar una cancha |
| 1C. Tiempo real | Broadcast, recuperación y consulta HTTP independiente | Cambio visible en otro dispositivo; HTTP funciona sin socket |
| 1D. Registro manual | Carga de captura, revisión, adelanto y saldo | Subir imagen no aumenta el dinero verificado |
| 1E. Pasarela | Tarjeta y Yape automático habilitados para el comercio | Cobro real de prueba, consulta al proveedor y devolución controlada |
| 1F. Preparación operativa | Staging, respaldo, recuperación, soporte y dominio | Restauración probada y flujos completos en web móvil/escritorio |
| 1G. Piloto completo | Web de escritorio/móvil, operación presencial, conciliación y soporte | Cliente completa el recorrido sin instalar apps; dueño resuelve pagos pendientes |

Si la afiliación comercial demora, se puede iniciar un **piloto manual limitado** tras 1D, identificado como tal. No se declarará terminada la integración de tarjeta/Yape automático hasta completar 1E. No se simulará aceptación de tarjeta mediante formularios propios o comprobantes.

### 3.2.1 Orden actual de implementación

Primero interfaz modular con estados pendientes sin datos ficticios, luego catálogo y Auth en Supabase, reservas transaccionales, disponibilidad en tiempo real y adelantos. El alta del primer negocio se realiza manualmente siguiendo [la guía](docs/GUIA_SUPABASE.md). El detalle del código disponible y lo pendiente está en [estado de implementación](docs/ESTADO_IMPLEMENTACION.md).

Bots y autorespuestas no forman parte de esta fase ni de sus condiciones de salida. El enlace web no contendrá credenciales ni datos personales y no otorgará acceso al panel.

### 3.2.2 Base preparada para crecer desde el primer lanzamiento

- API HTTP documentada, errores comunes, idempotencia y política de compatibilidad definidos desde 1A; no posponerlos hasta desarrollar móvil.
- Backend, transacciones, pagos y autorización independientes del navegador y de componentes React.
- Contratos y tipos compartibles; credenciales y código privilegiado solo en servidor.
- Identificadores de negocio/sucursal, aislamiento probado y configuración del primer local sin valores incrustados en las reglas.
- Adaptadores separados para pasarela y avisos, con eventos duraderos y observabilidad.
- Web adaptable completa y lista para producción; Android/iOS serán clientes posteriores del mismo backend, no una nueva implementación de reservas.
- Pruebas de recuperación, concurrencia, pagos y carga como condiciones de salida. Estar preparado para crecer no implica capacidad ilimitada sin medirla.

### 3.3 Estados de agenda y pago

Separaremos la ocupación de la cancha, el estado de la evidencia y el dinero recibido:

| Situación | Estado de reserva propuesto | Color de agenda | Dinero verificado |
| --- | --- | --- | --- |
| Recurso libre | Disponibilidad calculada | Verde | No aplica |
| Checkout o carga de comprobante en curso | `held` | Amarillo | Cero hasta verificación |
| Captura recibida y pendiente de revisión | `provisional_manual` | Amarillo + «Separada: adelanto por verificar» | Cero por esa captura |
| Adelanto verificado suficiente | `confirmed` | Rojo + «Saldo pendiente» en panel | Importe verificado del adelanto |
| Importe total recibido | `confirmed` hasta realizarse el servicio | Rojo + «Pagado» en panel | Total verificado |
| Servicio finalizado | `completed` | Historial | Se conserva el historial financiero |
| Mantenimiento/cierre | Bloqueo operativo | Gris | No aplica |

`provisional_manual` es una ocupación exclusiva real del intervalo aunque el dinero no esté verificado. No puede venderse a otro cliente. Su política de revisión es diferente del checkout de 10 minutos. La restricción de exclusión debe cubrir `held` vigente, `provisional_manual` y `confirmed` mediante asignaciones activas consistentes.

Un estado comercial de reserva no implica automáticamente pago. Tampoco «servicio finalizado» debe borrar una deuda. Para el piloto se propone cobrar antes de entregar la cancha; cualquier excepción de crédito necesita autorización del dueño y registro separado.

## 4. Referencia Págalo.pe y elección de pasarela

Págalo.pe permite pagar tasas y servicios de entidades públicas. Su página presenta opciones como tarjetas y Yape; esa experiencia puede inspirar el resumen, la selección de medio, la verificación y la constancia. No se ha identificado una integración comercial general para cobrar alquileres privados de Reservania, por lo que no se plantea como proveedor. [Págalo.pe](https://pagalo.pe/), [Banco de la Nación en gob.pe](https://www.gob.pe/es/7815-pagar-online-tramites-y-servicios-del-estado-pagalo-pe).

| Camino | ¿Tarjeta? | ¿Yape? | Cómo se verifica | Papel propuesto |
| --- | --- | --- | --- | --- |
| Culqi Checkout | Sí, sujeto a afiliación | Sí, sujeto a habilitación | API y notificaciones del proveedor | Primera opción a evaluar para integrar ambos medios |
| Mercado Pago | Sí, según producto contratado | Documentado para Checkout API en Perú | API y notificaciones del proveedor | Alternativa; comprobar el producto exacto y su habilitación |
| Yape directo al negocio + captura | No | Transferencia manual | Encargado contrasta con movimientos de la cuenta receptora | Respaldo o piloto manual |
| OCR sobre captura | No procesa pagos | No procesa pagos | Solo extrae datos del archivo | Ayuda opcional a la revisión |

Culqi documenta tarjetas y Yape en su Checkout y un flujo de tokenización/cargo. Mercado Pago documenta Yape en Checkout API; no se debe inferir que cualquier modalidad de Checkout Pro tendrá idéntica disponibilidad. [Culqi Checkout](https://docs.culqi.com/es/documentacion/checkout/v4), [API Culqi](https://apidocs.culqi.com/), [Yape en Mercado Pago](https://www.mercadopago.com.pe/developers/es/docs/checkout-api-payments/integration-configuration/yape?scope=prod).

La propuesta anterior de Mercado Pago Checkout Pro se mantiene como antecedente, no como selección definitiva. Para este requerimiento se compararán Culqi y el producto adecuado de Mercado Pago, y se elegirá **una sola pasarela inicial** tras verificar tarjeta y Yape en la cuenta del local.

### 4.1 Pasos para habilitar cobros automáticos

1. El titular del negocio solicita afiliación con el proveedor elegido y entrega los requisitos que este le solicite.
2. Confirmar medios habilitados, límites, comisiones, impuestos aplicables al servicio, abonos y tratamiento de devoluciones. No se presupuestan tarifas sin contrato vigente.
3. Obtener credenciales de prueba y producción en entornos separados; las privadas solo estarán en servidor.
4. Configurar el checkout/SDK oficial para que los datos de tarjeta y códigos de aprobación sean capturados por el flujo del proveedor. Reservania no guardará PAN, CVV, contraseña de Yape ni códigos de un solo uso.
5. Crear en servidor el intento de pago por el adelanto exacto, vinculado a la reserva y cuenta comercial receptora.
6. Consultar el resultado al proveedor y persistirlo; registrar los webhooks mediante el mecanismo de autenticación que ese producto documente. No asumir que todos usan la firma de Mercado Pago.
7. Deduplicar eventos, conciliar estados inciertos y confirmar por transacción únicamente cuando se cumplan importe, moneda, titular receptor y reglas de ocupación.
8. Probar sandbox y después un cobro real de importe acordado con el dueño, incluyendo el procedimiento de devolución.

El token de tarjeta/Yape creado por el SDK no equivale a un cargo aprobado. Ni la URL de regreso ni una pantalla del navegador prueban el pago. La constancia emitida por Reservania identifica la reserva y el registro del cobro; no se presentará como comprobante tributario si no existe esa integración.

## 5. Opción manual — Subir captura de Yape

### 5.1 Recorrido

1. El cliente selecciona la cancha y se identifica en la web —o el encargado registra la solicitud—; el servidor retiene el intervalo durante un plazo de carga propuesto de 10 minutos.
2. Reservania muestra el total, adelanto, QR/número y nombre del receptor del negocio. La configuración del receptor solo la modifica el dueño y queda auditada.
3. El cliente transfiere desde Yape. Se muestra cómo completar la operación si está usando un solo teléfono; no depender exclusivamente de escanear un QR en su propia pantalla.
4. El cliente o encargado carga una captura y declara monto, fecha/hora y nombre del pagador; identificador de operación solo si está disponible en la evidencia.
5. El servidor comprueba que la retención siga vigente y registra la evidencia. En una transacción pasa a `provisional_manual` y mantiene la ocupación exclusiva.
6. Se muestra «Cancha separada provisionalmente. Adelanto pendiente de verificación». El panel recibe el cambio en tiempo real.
7. El encargado comprueba el ingreso en los movimientos de la cuenta receptora, asigna ese ingreso a la reserva y registra la revisión.
8. Si el adelanto verificado cubre lo requerido, la reserva pasa a confirmada. El día del servicio se cobra solo el saldo restante verificado.

Si la carga termina después del vencimiento, la captura puede registrarse como evidencia de un pago por conciliar, pero no reactiva la reserva ni desplaza una nueva ocupación. Un encargado resolverá reubicación o devolución tras verificar si existió la transferencia.

Yape recomienda verificar que el pago aparezca en los movimientos; una pantalla de pago puede ser falsa. Ese contraste será el criterio de verificación manual. [Seguridad de Yape](https://www.yape.com.pe/seguridad/estafas).

### 5.2 Revisar al llegar, como alternativa solicitada

Es posible separar la cancha con captura y revisar el adelanto el día de uso. Ese modo se llamará **revisión presencial diferida** y deberá estar habilitado por el dueño.

- La reserva permanece amarilla como `provisional_manual` hasta la verificación; no se comunica como adelanto confirmado.
- La captura válida como archivo permite la separación provisional; no garantiza autenticidad ni recepción de fondos.
- La revisión vence operativamente al inicio del servicio y aparecerá en pendientes. No se aplica el temporizador de checkout después de recibir la captura.
- Llegado el horario, no se libera automáticamente la cancha mientras alguien podría estar siendo atendido. El encargado resuelve llegada, validación, rechazo o inasistencia; el intervalo reservado termina a su hora prevista.
- Antes de permitir el uso, el encargado comprueba el adelanto recibido y cobra el saldo. Si no logra verificarlo, la reserva sigue pendiente de resolución: no se registra ese dinero como recibido ni se cobra otra vez sin explicar y acordar qué ocurrirá con el pago alegado.
- Si se detecta ausencia de ingreso o evidencia inválida, el encargado puede rechazar la evidencia y solicitar regularización, o cancelar con motivo según política. Un error de OCR nunca cancela por sí mismo.
- Una revisión posterior que encuentre un cobro duplicado o un adelanto no aplicado debe conciliarlo y, cuando corresponda, devolverlo con seguimiento.

Recomiendo verificar el adelanto antes del día de uso cuando sea posible: reservar hasta el partido sobre una imagen no verificada deja al local expuesto a bloquear una cancha sin ingreso real. La opción diferida se documenta porque permite la operación solicitada, no porque el OCR elimine ese riesgo.

Como el piloto incluye autoservicio desde el primer lanzamiento, habrá límites por identidad, vencimientos de carga, control de solicitudes repetidas y seguimiento de pendientes desde fase 1. El dueño decidirá si habilita revisión presencial diferida; una imagen nueva no prolongará indefinidamente una retención.

### 5.3 Qué hará y qué no hará el OCR

El primer piloto puede funcionar con captura y revisión humana sin OCR. Si luego se incorpora, se ejecutará en segundo plano después de guardar el archivo, sin bloquear la agenda.

El OCR propondrá importe, fecha, receptor y datos visibles, con confianza por campo. El encargado verá imagen y extracción, podrá corregirla y deberá verificar el ingreso real. No se presumirá que todas las versiones de Yape muestran los mismos campos. Un dato ausente o de baja confianza quedará pendiente.

El OCR no prueba autenticidad, titularidad, movimiento bancario, fondos recibidos ni que la misma operación no se haya usado antes. El hash detecta el mismo archivo, pero no todas sus ediciones. Comparar monto y fecha ayuda a buscar movimientos, pero no garantiza unicidad. El ledger de ingresos verificados y sus asignaciones impedirá aplicar dos veces un mismo ingreso identificado por el negocio.

La tecnología OCR se elegirá tras medir una muestra de comprobantes autorizados y anonimizados: exactitud por campo, costo, tiempo y tratamiento de datos. No es una dependencia para lanzar la fase 1.

## 6. Adelanto, saldo y cierre presencial

Ejemplo ilustrativo: alquiler de **S/ 120**, adelanto requerido de **S/ 40**.

| Momento | Evidencia/declaración | Cobrado verificado | Deuda verificada | Información al encargado |
| --- | --- | --- | --- | --- |
| Captura cargada | S/ 40 declarados | S/ 0 | S/ 120 | Si se verifica el adelanto, restarán S/ 80; aún no descontarlo contablemente |
| Adelanto comprobado | Ingreso de S/ 40 aplicado | S/ 40 | S/ 80 | Cobrar saldo de S/ 80 |
| Saldo presencial recibido | Efectivo, Yape verificado o tarjeta aprobada | S/ 120 | S/ 0 | Cuenta pagada |

La pantalla separará «adelanto declarado», «adelanto verificado», «saldo estimado si se verifica» y «saldo efectivamente pendiente». No se mostrará S/ 80 como deuda definitiva solo por recibir una captura.

Proceso al llegar:

1. Abrir la reserva por código o búsqueda autorizada.
2. Verificar cualquier adelanto pendiente consultando la cuenta del negocio; los adelantos ya confirmados por pasarela no necesitan una captura adicional.
3. Registrar el saldo por el medio usado. Un POS presencial externo se registra con su referencia y verificación del encargado; no implica que Reservania controle ese POS.
4. Recalcular el saldo desde los movimientos verificados y mostrar el resultado a ambas partes.
5. Registrar llegada y después finalización del servicio. El cierre del dinero y el del servicio son estados independientes.

Dos encargados que intenten aplicar el mismo ingreso o cobrar el mismo saldo deben recibir el estado actualizado bajo bloqueo de la reserva. No borrar movimientos para corregir errores: registrar ajustes o devoluciones auditadas. Si existe un saldo negativo por cobro excesivo, mostrar excedente pendiente de resolución, no ocultarlo ajustándolo a cero.

## 7. Modelo mínimo de datos y transiciones

Además del modelo existente, fase 1 requiere:

| Entidad/campo conceptual | Propósito |
| --- | --- |
| Política de adelanto | Monto fijo o porcentaje, moneda, redondeo y copia histórica |
| `booking_payment_policy` | Modo automático/manual, revisión inmediata/diferida y fechas límite |
| `payment_evidence` | Ruta privada del archivo, hash, datos declarados, extracción OCR opcional y estado de revisión |
| `payment_reviews` | Encargado, fecha, decisión, evidencia bancaria consultada y motivo |
| `payment_receipts` | Ingreso real verificado, medio, cuenta receptora y referencia externa o registro manual auditado |
| `payment_allocations` | Importe de cada ingreso aplicado a una reserva, con control de sumas y concurrencia |
| `payment_adjustments` / `refunds` | Correcciones y devoluciones sin perder trazabilidad |
| `payment_attempts` / `payment_events` | Intentos del proveedor y recepción duradera de eventos |

Todos incluyen el negocio y los alcances pertinentes. Un recibo bancario no se cuenta otra vez porque haya dos capturas o dos webhooks. Dos cargos reales diferentes sí se registran por separado, pero solo se aplica lo adeudado; el excedente queda en conciliación/devolución. La deuda se calcula con entradas aplicadas y reversiones, no sumando estados de intentos.

Transiciones principales propuestas:

```text
held -- captura recibida dentro de plazo --> provisional_manual
provisional_manual -- adelanto verificado suficiente --> confirmed
provisional_manual -- cancelación autorizada --> cancelled
provisional_manual -- falta de llegada resuelta --> no_show
held -- pago automático válido y ocupación vigente --> confirmed
held -- vencimiento sin resolución --> expired
confirmed -- servicio realizado --> completed
```

Una evidencia rechazada no exige cancelar inmediatamente la reserva: puede quedar en regularización mientras siga vigente la política. Estado de evidencia, ocupación y contabilidad evolucionan de forma coordinada, pero son distintos.

Los archivos irán a Storage privado con permisos y enlaces temporales. Se limitarán tamaño y formatos permitidos, se validará el contenido real y se impedirá ejecutar archivos subidos. Capturas y resultados OCR nunca se envían por Broadcast público. Se definirá retención documental y eliminación antes del piloto; no conservar capturas indefinidamente por defecto.

## 8. Reglas de integración que deben quedar cerradas antes del cobro real

La fase 1 no debe heredar silenciosamente los vacíos detectados en los otros planes:

| Hallazgo | Propuesta para fase 1 / decisión pendiente |
| --- | --- |
| Pago puntual procesado tarde | Guardar por separado aprobación del proveedor, recepción y procesamiento. Proponer retención de checkout de 10 min más una ventana de conciliación de 2 min: durante ella no aceptar nuevos intentos y conservar ocupación. Confirmar solo con aprobación antes del límite de pago y ocupación todavía protegida. Si llega después de liberarla, registrar cobro y conciliar/devolver sin desplazar otra reserva. Validar estas ventanas contra el proveedor antes de activarlas |
| Temporizador mostrado | Informar al cliente del límite de pago y del período posterior «Verificando pago»; la ventana técnica no debe presentarse como más tiempo para pagar |
| Dos pagos reales | Registrar ambos; aplicar solo deuda pendiente y resolver excedente. Evitar más de un intento activo sin cerrar/conciliar el anterior |
| Cambio de medio | No permitir pasar de checkout incierto a Yape manual sin conciliar o invalidar el intento anterior; manejar de todas formas un eventual segundo ingreso |
| Reprogramación con diferencia | En fase 1, reprogramación directa solo con total y adelanto requerido iguales. Cambios económicos se tramitan asistidos con cotización, regularización y aceptación; el autoservicio de este caso queda fuera hasta diseñar su flujo financiero |
| Entrada a la cola | Persistir evento y trabajo de pago de forma atómica cuando comparten PostgreSQL. Activar consumidor después de commit; Cron solo recupera trabajo ya duradero. Evitar despertar un consumidor antes de que exista el trabajo |
| Realtime y carga inicial | Iniciar HTTP sin depender del éxito de WebSocket; luego suscribir y revalidar con control de carreras |
| Fechas y versión temporal | Suscribir dependencias del intervalo completo y márgenes, no solo fecha visible. Definir orden de respuesta con revisión y tiempo del servidor antes de implementar caché |
| Revocación y canales públicos | Mantener datos internos en API autorizada y definir revocación exigible de canales. Desde fase 1, la agenda del cliente requiere invalidaciones públicas sanitizadas y acotadas por local/rango, con publicación y límites resueltos antes de abrirla. No emitir datos de reservas privadas por esos canales |

La ventana de conciliación automática es una propuesta acotada, no una garantía de que todos los proveedores notifiquen en dos minutos. Los pagos tardíos siempre deben tener tratamiento explícito. En manual, `provisional_manual` usa la política de revisión definida en la sección 5, no esta ventana automática.

## 9. Criterios de salida de fase 1

- [ ] Cliente abre la web y completa consulta, identificación, reserva y adelanto desde la web sin instalar apps.
- [ ] Un enlace general reenviado no expone datos privados ni concede acceso al panel.
- [ ] Retorno de login y pago probado en navegadores de escritorio y móvil, conservando la selección y recuperando el estado del servidor.
- [ ] Mis reservas y cancelación disponibles al cliente según política; reprogramación limitada al alcance financiero definido.
- [ ] Dos dispositivos ven los mismos cambios y recuperan el estado tras desconexión.
- [ ] Reservas de una misma cancha no se superponen, incluidas las provisionales manuales.
- [ ] Retención sin pago/captura vence; captura aceptada a tiempo mantiene la cancha según su política propia.
- [ ] Captura después del vencimiento no recupera una cancha ocupada por otro cliente.
- [ ] Una captura editada, repetida o ilegible no incrementa dinero verificado automáticamente.
- [ ] Un mismo ingreso no puede aplicarse dos veces; dos ingresos distintos dejan trazabilidad de excedentes.
- [ ] Adelanto, saldo, efectivo, POS externo y devoluciones cuadran en el cierre diario.
- [ ] El encargado puede resolver revisión presencial diferida sin confundir declaración con pago.
- [ ] Tarjeta y Yape automático se prueban con el comercio habilitado, incluida respuesta perdida y conciliación.
- [ ] Cobros cercanos al vencimiento y retrasos del consumidor preservan la ocupación y la contabilidad definidas.
- [ ] Carga de comprobantes privada, permisos de encargados, respaldo y restauración verificados.
- [ ] Se acuerdan cancelación, lluvia, inasistencia, retención documental y responsables de revisión.
- [ ] El dueño opera un período piloto y confirma que el cierre de dinero coincide con sus movimientos reales.

No se fijará fecha final sin conocer afiliación comercial, número de canchas y reglas del local. Los entregables 1A–1G permiten revisar avances concretos y separar una demora externa de una demora de desarrollo.

## 10. Fases posteriores con entregables verificables

### Fase 2 — Consolidación web y PWA opcional

El autoservicio, identificación, mis reservas, cancelación y cobro del adelanto ya forman parte de fase 1. Esta fase mejora conversión, rendimiento y operación usando métricas del piloto, y puede añadir avisos transaccionales por WhatsApp y una PWA instalable de forma opcional. La PWA tendrá actualización controlada y política de caché que no conserve datos privados ni habilite reservas offline.

Salida: mejoras medidas respecto del piloto, prueba de carga del siguiente volumen objetivo y actualización de PWA sin afectar sesiones o pagos pendientes. Los controles de canales públicos y revisión manual son requisitos iniciales, no tareas diferidas a esta fase.

### Fase 3 — Varios negocios

Incorporación por configuración, permisos probados entre negocios y conexión independiente de cada cuenta comercial según soporte contractual del proveedor. Medir conexiones, entregas Broadcast, consultas, cola y costo por reserva antes de ampliar el piloto. No mezclar fondos de distintos negocios en la cuenta del primero.

Salida: dos negocios operan de forma aislada, con conciliación propia y una prueba de carga representativa del siguiente volumen objetivo. La fila de revisión por local/día y las reconsultas por espectador deben medirse como posibles puntos de contención.

### Fase 4 — Android e iOS

Propuesta de alcance inicial móvil: recorridos del cliente; el dueño mantiene el panel web adaptable hasta priorizar administración nativa. Esta decisión de alcance queda pendiente de aprobación.

| Subfase | Entregable | Criterio |
| --- | --- | --- |
| 4A | Consumir desde Expo el contrato HTTP y paquetes comunes preparados en fase 1 | Web y móvil interpretan importes, errores e idempotencia igual; pruebas de compatibilidad con versiones antiguas |
| 4B | Expo + pantallas nativas + sesiones seguras | Google/correo y Apple donde corresponda, reanudación y cierre de sesión probados |
| 4C | Pago, captura, enlaces y push | Regreso desde proveedor y notificaciones sin dar un pago por aprobado desde el cliente |
| 4D | Pruebas Android e iOS independientes | Cierre de app durante pago, cambio de red, accesibilidad, permisos denegados y dispositivo real |
| 4E | Publicación y mantenimiento | EAS, firma del titular, pruebas internas/TestFlight, revisión de tienda, despliegue gradual y procedimiento de recuperación |

Se comparte backend y contratos, no se convierte automáticamente la web en aplicación nativa. Las notificaciones registran dispositivos y eliminan tokens revocados. Los cambios nativos requieren compilaciones compatibles; la API debe tolerar apps que no se actualicen inmediatamente. La publicación de Android y la de iOS pueden ocurrir en fechas diferentes.

### Fase 5 — Crecimiento

Optimizar índices y consultas, separar consumidores cuando los límites lo justifiquen, archivar históricos y añadir recursos/rubros solo con invariantes explícitas. Mantener pruebas de concurrencia, aislamiento, pagos y compatibilidad de clientes como condiciones de cada despliegue. Una nueva infraestructura debe resolver una limitación medida.

## 11. Decisiones pendientes para convertir esta propuesta en ejecución

1. Validar la interfaz web y crear el proyecto Supabase de desarrollo; cargar manualmente el primer negocio antes de conectar reservas.
2. Número de canchas, duraciones, tarifas, monto/porcentaje del adelanto y reglas de lluvia/cancelación.
3. Si la captura se revisa pronto o se permite esperar hasta la llegada; quién resolverá esos pendientes.
4. Cuenta receptora de Yape y titular de la afiliación a Culqi/Mercado Pago.
5. Pasarela elegida tras comprobar habilitación real de tarjeta y Yape.
6. Aprobar las propuestas de vencimiento/conciliación y límites de reprogramación antes del cobro real.

No es necesario elegir OCR para empezar. **Captura privada + revisión de movimientos + registro de adelanto/saldo** ya permite el piloto manual. La integración del proveedor permite después verificar automáticamente tarjeta y Yape sin cambiar el núcleo contable de la reserva.

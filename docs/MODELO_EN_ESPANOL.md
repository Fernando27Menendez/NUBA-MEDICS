# Modelo de Reservania en español

Cambio de vocabulario, sin modificar importes, plazos ni permisos del producto.

## Qué se traduce
Tablas y columnas propias, funciones RPC, estados, modalidades, roles del negocio, restricciones, índices, políticas, triggers, rutas de API y modelos del código.

Se conservan nombres definidos por herramientas: `auth.users`, `anon`, `authenticated`, `public`, `supabase_realtime`, Next.js (`page.tsx`, `route.ts`, `GET`), HTML y claves de SDK. No se traducen secretos, UUID, nombres comerciales ni textos ingresados por clientes. Los archivos SQL anteriores son historial inmutable.

## Aplicación
1. Detener el servidor de la app y las escrituras. Conservar un respaldo verificable de Supabase.
2. Probar en una copia del proyecto el archivo `supabase/migrations/202610230001_modelo_en_espanol.sql` completo. Requiere las migraciones anteriores, incluida la reparación de invitados.
3. Ejecutar el SQL completo en SQL Editor. Si hay un error, la transacción revierte todos los cambios. No ejecutar fragmentos ni borrar tablas.
4. Reiniciar la app con el código actualizado. Los nombres antiguos ya no sirven. No ejecutar después scripts de configuración históricos.
5. Verificar catálogo, login del negocio, agenda, invitado, expiración, adelanto y cancelación. Revisar los conteos por tabla y los UUID antes/después.
6. Para nuevas altas usar `alta_inicial.sql`, `configurar_rinconcito.sql` y `asignar_propietario_rinconcito.sql` con el esquema español. Los scripts anteriores se conservan para reproducir la instalación histórica.

La migración no se ha aplicado remotamente desde este trabajo. El resumen exportado no incluía todos los objetos: un esquema con diferencias puede fallar y debe revisarse antes de reintentar. Se evita CASCADE para no borrar dependencias desconocidas. No se promete compatibilidad con versiones antiguas de la app.

## Equivalencias de tablas
| Anterior | Actual |
|---|---|
| `businesses` | `negocios` |
| `branches` | `sedes` |
| `resources` | `recursos` |
| `business_memberships` | `miembros_negocio` |
| `branch_weekly_hours` | `horarios_semanales_sede` |
| `bookings` | `reservas` |
| `booking_payments` | `adelantos_verificados` |
| `availability_versions` | `versiones_disponibilidad` |
| `guest_booking_access` | `accesos_reserva_invitado` |

## Columnas por tabla

### Para qué sirve cada tabla y cómo se relaciona

| Tabla | Función y relaciones |
|---|---|
| `negocios` | Identifica cada negocio. Es la raíz de sus sedes, recursos, miembros y reservas. |
| `sedes` | Locales de un negocio, con dirección y zona horaria. Una sede tiene recursos y horarios semanales. |
| `recursos` | Lo que se reserva: actualmente, la cancha. Pertenece a un negocio y una sede. Guarda modalidades, tarifa y adelanto. Vóley y fútbol comparten este recurso, por eso sus reservas no pueden solaparse. |
| `miembros_negocio` | Vincula una cuenta de `auth.users` con un negocio y su rol: propietario o encargado. Se usa para autorizar el acceso administrativo. |
| `horarios_semanales_sede` | Apertura y cierre por día de la semana de una sede. Se consulta al calcular disponibilidad y crear reservas. |
| `reservas` | Une negocio, sede y recurso con cliente, horario, estado e importes. Las reservas de invitado tienen vencimiento; las manuales no tienen ese plazo. |
| `adelantos_verificados` | Registra el adelanto validado de una reserva y quién lo validó. Actualmente admite un adelanto por reserva; no representa un historial completo de cobros del saldo. |
| `versiones_disponibilidad` | Contador por recurso que cambia cuando se modifica una reserva. Permite avisar a las agendas sin publicar nombres ni teléfonos de clientes. |
| `accesos_reserva_invitado` | Vincula una reserva con el hash de su token privado. Permite consultar esa reserva sin crear una cuenta. No almacena el token en texto legible. |

La relación principal es **negocio → sedes → recursos → reservas**. La cuenta de autenticación identifica al usuario; la membresía determina a qué negocio puede acceder. Cambiar los nombres no modifica esas relaciones.

### negocios
| Anterior | Actual |
|---|---|
| `id` | `id` |
| `name` | `nombre` |
| `business_type` | `tipo_negocio` |
| `published` | `publicado` |
| `created_at` | `creado_en` |

### sedes
| Anterior | Actual |
|---|---|
| `id` | `id` |
| `business_id` | `negocio_id` |
| `name` | `nombre` |
| `address` | `direccion` |
| `timezone` | `zona_horaria` |
| `opening_hour` | `hora_apertura` |
| `closing_hour` | `hora_cierre` |
| `maps_url` | `url_mapa` |

### recursos
| Anterior | Actual |
|---|---|
| `id` | `id` |
| `business_id` | `negocio_id` |
| `branch_id` | `sede_id` |
| `name` | `nombre` |
| `kind` | `tipo_recurso` |
| `format` | `formato` |
| `description` | `descripcion` |
| `hourly_price_cents` | `precio_hora_centimos` |
| `deposit_per_hour_cents` | `adelanto_hora_centimos` |
| `currency` | `moneda` |
| `active` | `activo` |
| `deposit_fixed_cents` | `adelanto_fijo_centimos` |
| `booking_increment_minutes` | `incremento_reserva_minutos` |
| `modalities` | `modalidades` |

### miembros_negocio
| Anterior | Actual |
|---|---|
| `business_id` | `negocio_id` |
| `user_id` | `usuario_id` |
| `role` | `rol` |

### horarios_semanales_sede
| Anterior | Actual |
|---|---|
| `business_id` | `negocio_id` |
| `branch_id` | `sede_id` |
| `iso_weekday` | `dia_semana_iso` |
| `opens_at` | `abre_a` |
| `closes_at` | `cierra_a` |

### reservas
| Anterior | Actual |
|---|---|
| `id` | `id` |
| `business_id` | `negocio_id` |
| `branch_id` | `sede_id` |
| `resource_id` | `recurso_id` |
| `created_by` | `creado_por` |
| `request_id` | `solicitud_id` |
| `customer_name` | `nombre_cliente` |
| `customer_phone` | `telefono_cliente` |
| `modality` | `modalidad` |
| `starts_at` | `inicio` |
| `ends_at` | `fin` |
| `status` | `estado` |
| `total_cents` | `total_centimos` |
| `deposit_due_cents` | `adelanto_requerido_centimos` |
| `currency` | `moneda` |
| `created_at` | `creado_en` |
| `cancelled_at` | `cancelado_en` |
| `cancelled_by` | `cancelado_por` |
| `source` | `origen` |
| `expires_at` | `vence_en` |

### versiones_disponibilidad
| Anterior | Actual |
|---|---|
| `resource_id` | `recurso_id` |
| `version` | `version` |

### adelantos_verificados
| Anterior | Actual |
|---|---|
| `id` | `id` |
| `booking_id` | `reserva_id` |
| `business_id` | `negocio_id` |
| `request_id` | `solicitud_id` |
| `amount_cents` | `importe_centimos` |
| `currency` | `moneda` |
| `method` | `medio` |
| `reference` | `referencia` |
| `verified_by` | `verificado_por` |
| `verified_at` | `verificado_en` |

### accesos_reserva_invitado
| Anterior | Actual |
|---|---|
| `booking_id` | `reserva_id` |
| `token_hash` | `hash_token` |

## Funciones
| Anterior | Actual |
|---|---|
| `create_manual_booking` | `crear_reserva_manual` |
| `cancel_manual_booking` | `cancelar_reserva_manual` |
| `get_availability` | `consultar_disponibilidad` |
| `get_availability_snapshot` | `calcular_disponibilidad` |
| `verify_manual_deposit` | `validar_adelanto_manual` |
| `create_guest_booking` | `crear_reserva_invitado` |
| `get_guest_booking` | `consultar_reserva_invitado` |
| `expire_guest_bookings` | `vencer_reservas_invitado` |
| `guard_booking_expiry` | `proteger_vencimiento_reserva` |
| `notify_booking_change` | `notificar_cambio_reserva` |

## Estados y valores
| Anterior | Actual |
|---|---|
| `sports_courts` | `canchas_deportivas` |
| `court` | `cancha` |
| `owner` | `propietario` |
| `staff` | `encargado` |
| `volleyball` | `voley` |
| `football_5` | `futbol_5` |
| `pending_deposit` | `pendiente_adelanto` |
| `confirmed` | `confirmada` |
| `cancelled` | `cancelada` |
| `expired` | `vencida` |
| `guest` | `invitado` |
| `cash` | `efectivo` |
| `card` | `tarjeta` |
| `transfer` | `transferencia` |
| `free` | `libre` |
| `pending` | `pendiente` |
| `occupied` | `ocupada` |
| `past` | `pasada` |

## Validación funcional

La configuración nueva usa `RESERVANIA_NEGOCIO_ID`; el nombre anterior
`RESERVANIA_BUSINESS_ID` sigue admitido para no invalidar tu `.env.local`.
No se ha leído ni reescrito el contenido privado de ese archivo.

Rutas actuales: `/api/v1/negocios`, `/api/v1/catalogo`, `/api/v1/disponibilidad`,
`/api/v1/reservas` y `/api/v1/reservas-invitado`. La reserva usa `recursoId`,
`fecha`, `horaInicio`, `horas`, `modalidad`, `nombreCliente`, `telefonoCliente`.
Las respuestas de dominio emplean nombres de columnas en español. Las claves
genéricas del SDK/transporte, como `data`, `error` y el estado HTTP, no cambian.

Los módulos propios están en `src/modules/catalogo`, `reservas`, `reserva-web`,
`autenticacion` y `agenda`. Los nombres reservados de librerías no se traducen.
- Una reserva manual se crea pendiente de adelanto y conserva su total.
- Un invitado no necesita cuenta. Al continuar al pago obtiene 15 minutos; reintentar no duplica ni extiende.
- Vóley y fútbol no pueden ocupar simultáneamente el mismo recurso.
- El encargado valida exactamente el adelanto; una pendiente vencida no permite confirmar.
- Una cuenta sin membresía no lee reservas ni adelantos de otro negocio.
- La señal Realtime usa versiones_disponibilidad sin nombres ni teléfonos.
- Los importes siguen en céntimos y PEN. Confirmada sigue significando adelanto validado, no pago total.

## Documentos anteriores
Los PDF del 22 de octubre son una fotografía del esquema inglés anterior. Para los nombres actuales prevalece este documento; sus límites funcionales siguen siendo válidos. Traducir no añade saldo, pagos automáticos, OCR ni nuevos rubros.

## Comprobaciones locales realizadas

- 15 pruebas automatizadas de lógica, autenticación, API y base de datos.
- 3 pruebas en Edge: acceso, agenda semanal y reserva de invitado hasta su enlace privado y contador.
- Compilación de producción y comprobación de tipos.
- La prueba de migración conserva identificadores, horarios, importes y vencimientos de registros anteriores. Verifica también la traducción de estados, roles y medio de pago, el acceso mediante el token anterior y que RLS continúe habilitado.

Los datos de prueba viven en una base aislada o en respuestas interceptadas del navegador. No se insertaron en Supabase. Estas comprobaciones no sustituyen verificar la aplicación contra tu proyecto después de ejecutar la migración.

# NUBA MEDICS

Web app para **comparar servicios de salud, elegir un horario, reservar y pagar la cita** en centros de salud
de Puno. Next.js + Supabase (PostgreSQL con RLS) + Niubiz (Botón de pago web).

El alcance y las reglas del MVP están en [docs/MVP_NUBA.md](docs/MVP_NUBA.md).

## Puesta en marcha

1. **Base de datos.** En Supabase → SQL Editor, ejecuta una sola vez
   [`supabase/nuba_esquema_completo.sql`](supabase/nuba_esquema_completo.sql) (crea 12 tablas con RLS y el
   catálogo de especialidades).
2. **Datos de prueba (opcional).** Ejecuta [`supabase/datos_prueba.sql`](supabase/datos_prueba.sql): un centro
   ficticio con dos servicios y horarios. Solo para desarrollo.
3. **Variables.** Copia `.env.example` a `.env.local` y completa las claves de Supabase y Niubiz.
4. **Instalar y ejecutar:**

   ```bash
   npm ci
   npm run dev        # http://127.0.0.1:3000
   ```

5. **Cuenta de un centro.** Crea el usuario en Supabase → Authentication y vincúlalo en SQL Editor:

   ```sql
   insert into public.miembros_centro (centro_id, usuario_id, rol)
   values ('<uuid del centro>', '<uuid del usuario>', 'administrador');
   ```

   Ingresa en `/centro/acceso`.

## Pagos de prueba con Niubiz

Con `NIUBIZ_ENTORNO=sandbox` usa el comercio y las credenciales de prueba publicados por Niubiz en
«Data para pruebas» (desarrolladores.niubiz.com.pe) y sus tarjetas de prueba. Ejemplo publicado: Visa
`4551 7081 6176 8059`, 07/2028, CVV 111 (aprobada). Las tarjetas con fecha vencida de esa página ya no sirven.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Pruebas: base de datos en PGlite (en memoria), Niubiz simulado y acceso |
| `npm run typecheck` | Comprobación de tipos |
| `npm run build` | Compilación de producción |

## Estructura

```
supabase/                 Esquema y datos de prueba (SQL)
src/app/(publico)/        Búsqueda, servicio, mis citas, perfil, acceso
src/app/panel/            Panel del centro: agenda y liquidación
src/app/api/v1/           API: catálogo, disponibilidad, citas, perfil, pagos, panel
src/modules/citas/        Contratos, directorio, página de servicio, detalle de cita
src/modules/pagos/        Integración Niubiz (servidor) y botón de pago (cliente)
src/modules/autenticacion Inicio de sesión y registro
```

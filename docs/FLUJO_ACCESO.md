> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Flujo de acceso

La portada `/` y `/reservar` presentan el catálogo real al cliente.
El switch Cliente / Negocio navega entre `/reservar` y `/negocio/login`.
Seleccionar Negocio no otorga un rol ni inicia una sesión.

- Cliente: `/iniciar-sesion` y `/registrarse`.
- Negocio: `/negocio/login`, con Supabase Auth por correo/contraseña, sin registro público.
- Panel privado: `/negocio`, `/canchas`, `/reservas`, `/pagos` y `/configuracion`.

El formulario del negocio envía las credenciales mediante una Server Action a
Supabase Auth. La sesión usa cookies HttpOnly, SameSite=Lax y Secure en producción
(producción requiere HTTPS). No se usan claves administrativas ni localStorage.
Proxy refresca y verifica la sesión con getUser; Proxy y layout comprueban la
membresía owner/staff para RESERVANIA_BUSINESS_ID usando RLS. Un usuario sin
membresía no entra al panel. Se retiró el enlace público de vista previa.

Los formularios de CLIENTES siguen siendo visuales y muestran un aviso; no envían
ni guardan datos. Registro de clientes, confirmación de correo, recuperación de
contraseña, Google, reservas de autoservicio y pagos siguen pendientes. Las reservas manuales del encargado se describen en [Agenda real](AGENDA_REAL.md). Cada futura operación
privada deberá volver a verificar sesión/membresía y aplicar RLS; proteger el
layout por sí solo no autoriza endpoints o acciones nuevas.

## Prueba manual del propietario

1. Reinicia `npm run dev` tras instalar las dependencias.
2. Abre http://127.0.0.1:3000/negocio/login.
3. Introduce el correo y contraseña de la cuenta creada en Authentication,
   vinculada mediante `supabase/assign_rinconcito_owner.sql`.
4. Debe entrar a `/negocio` y mostrar Propietario y tu correo.
5. Recarga: debe conservar la sesión. Pulsa Cerrar sesión.
6. Abre `/negocio` directamente: debe volver al login. Repite desde incógnito.

No hace falta otra migración ni configurar redirecciones de correo para este
login con contraseña y cuenta ya confirmada. Si falla, comprueba que el usuario
esté confirmado y que pertenezca al mismo proyecto configurado en `.env.local`.
No compartas contraseña, tokens ni cookies. La prueba con la cuenta real debe
hacerla el propietario; las pruebas automáticas no usan sus credenciales.

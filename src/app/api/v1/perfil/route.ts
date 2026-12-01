import { falla, leerJson, ok } from '@/lib/http';
import { usuarioActual } from '@/lib/sesion';
import { datosPerfil } from '@/modules/citas/contratos';
export const dynamic = 'force-dynamic';

export async function GET() {
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión.', 401);
  const { data, error } = await sesion.db
    .from('pacientes')
    .select('nombres,apellidos,tipo_documento,numero_documento,telefono,acepta_publicidad')
    .eq('usuario_id', sesion.user.id)
    .maybeSingle();
  if (error) return falla('No se pudo cargar tu perfil.', 503);
  return ok({ correo: sesion.user.email, perfil: data });
}

export async function PUT(request: Request) {
  const leido = await leerJson(request);
  if ('respuesta' in leido) return leido.respuesta;
  const parsed = datosPerfil.safeParse(leido.body);
  if (!parsed.success) return falla(parsed.error.issues[0]?.message ?? 'Revisa tus datos.');
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión.', 401);
  const d = parsed.data;
  const { error } = await sesion.db.from('pacientes').upsert(
    {
      usuario_id: sesion.user.id,
      nombres: d.nombres,
      apellidos: d.apellidos,
      tipo_documento: d.documento.tipo,
      numero_documento: d.documento.numero,
      telefono: d.telefono,
      acepta_publicidad: d.aceptaPublicidad,
    },
    { onConflict: 'usuario_id' },
  );
  if (error) return falla('No se pudo guardar tu perfil.', 503);
  return ok({ guardado: true });
}

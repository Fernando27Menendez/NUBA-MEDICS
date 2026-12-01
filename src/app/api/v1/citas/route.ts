import { falla, leerJson, ok } from '@/lib/http';
import { usuarioActual } from '@/lib/sesion';
import { datosCita, errorDeBase } from '@/modules/citas/contratos';
export const dynamic = 'force-dynamic';

// Citas de la cuenta (la RLS limita a las propias).
export async function GET() {
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión para ver tus citas.', 401);
  const { data, error } = await sesion.db
    .from('citas')
    .select(
      'id,estado,inicio,fin,precio_centimos,paciente_nombre,vence_en,' +
        // citas no tiene FK directa a centros/sedes: se llega a través del servicio.
        'servicio:servicios(nombre,especialidad:especialidades(nombre),centro:centros(nombre),sede:sedes(nombre,direccion))',
    )
    .eq('usuario_id', sesion.user.id)
    .order('inicio', { ascending: false })
    .limit(100);
  if (error) return falla('No se pudieron cargar tus citas.', 503);
  return ok(data);
}

// Reserva: bloquea el horario 5 minutos en estado «pendiente de pago».
export async function POST(request: Request) {
  const leido = await leerJson(request);
  if ('respuesta' in leido) return leido.respuesta;
  const parsed = datosCita.safeParse(leido.body);
  if (!parsed.success) return falla('Revisa los datos del paciente y el horario.');
  const sesion = await usuarioActual();
  if (!sesion) return falla('Inicia sesión para reservar.', 401);
  const d = parsed.data;
  const { data, error } = await sesion.db.rpc('crear_cita', {
    p_servicio_id: d.servicioId,
    p_inicio: d.inicio,
    p_paciente_nombre: d.pacienteNombre,
    p_paciente_tipo_documento: d.documento.tipo,
    p_paciente_numero_documento: d.documento.numero,
    p_paciente_telefono: d.pacienteTelefono,
    p_solicitud_id: d.solicitudId,
  });
  if (error) {
    const e = errorDeBase(error);
    return e
      ? falla(e.mensaje, e.estado)
      : falla('No se pudo reservar. Reintenta la misma solicitud.', 503);
  }
  return ok(data, 201);
}

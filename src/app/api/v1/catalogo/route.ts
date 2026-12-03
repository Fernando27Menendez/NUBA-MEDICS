import { basePublica } from '@/lib/supabase/server';
import type { ServicioCatalogo } from '@/modules/citas/contratos';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };

// Servicios publicados con su centro, sede, especialidad, profesional y próximo horario libre.
// Los filtros (necesidad, especialidad, ubicación, precio) se aplican en el navegador: el piloto
// maneja pocos centros. Con más oferta, mover los filtros a la consulta.
export async function GET() {
  const db = basePublica();
  if (!db)
    return Response.json(
      { error: 'La conexión con la base de datos no está configurada.' },
      { status: 503, headers },
    );
  try {
    const consultar = (columnasSede: string) =>
      db
        .from('servicios')
        .select(
          'id,nombre,descripcion,duracion_minutos,precio_centimos,horas_minimas_cancelacion,condiciones,' +
            'centro:centros!inner(id,nombre,tipo,telefono,publicado),' +
            `sede:sedes(${columnasSede}),` +
            'especialidad:especialidades(nombre,categoria),' +
            'profesional:profesionales(nombres,colegiatura)',
        )
        .eq('activo', true)
        .eq('centro.publicado', true)
        .order('nombre');
    const base = 'id,nombre,direccion,distrito,ciudad,url_mapa';
    let [servicios, proximos] = await Promise.all([
      consultar(`${base},latitud,longitud`),
      db.rpc('proximos_horarios'),
    ]);
    // Sin la migración de ubicación (columnas latitud/longitud), el buscador sigue funcionando.
    if (servicios.error?.code === '42703') servicios = await consultar(base);
    if (servicios.error) throw servicios.error;
    if (proximos.error) throw proximos.error;
    const proximo = new Map(
      (proximos.data as { servicio_id: string; inicio: string }[]).map((p) => [
        p.servicio_id,
        p.inicio,
      ]),
    );
    const data = (servicios.data as unknown as ServicioCatalogo[]).map((s) => ({
      ...s,
      proximo_horario: proximo.get(s.id) ?? null,
    }));
    return Response.json({ data }, { headers });
  } catch {
    return Response.json(
      { error: 'No se pudo cargar el catálogo. Inténtalo nuevamente en unos momentos.' },
      { status: 503, headers },
    );
  }
}

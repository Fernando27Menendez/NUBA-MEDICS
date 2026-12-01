import { basePublica } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
export async function GET(request?: Request) {
  const negocioId =
    (request && new URL(request.url).searchParams.get('negocioId')) ||
    (process.env.RESERVANIA_NEGOCIO_ID ?? process.env.RESERVANIA_BUSINESS_ID);
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    !negocioId
  )
    return Response.json(
      {
        error: {
          code: 'SIN_CONFIGURAR',
          message:
            'Supabase no está configurado. Completa la conexión para consultar los datos reales.',
        },
      },
      { status: 503, headers },
    );
  try {
    const db = basePublica()!;
    const { data: negocio, error: errorNegocio } = await db
      .from('negocios')
      .select('id,nombre')
      .eq('id', negocioId)
      .maybeSingle();
    if (errorNegocio) throw errorNegocio;
    if (!negocio)
      return Response.json(
        {
          error: {
            code: 'NEGOCIO_NO_PUBLICADO',
            message: 'El negocio no está dado de alta o todavía no está publicado en Supabase.',
          },
        },
        { status: 404, headers },
      );
    const { data: recursos, error } = await db
      .from('recursos')
      .select('id,nombre,formato,descripcion,precio_hora_centimos,adelanto_hora_centimos,adelanto_fijo_centimos,incremento_reserva_minutos,modalidades',
      )
      .eq('negocio_id', negocioId)
      .eq('activo', true)
      .order('nombre');
    if (error) throw error;
    return Response.json({ data: { negocio, recursos } }, { headers });
  } catch {
    return Response.json(
      {
        error: {
          code: 'BASE_NO_DISPONIBLE',
          message: 'No se pudo consultar Supabase. Revisa la conexión y las migraciones.',
        },
      },
      { status: 503, headers },
    );
  }
}

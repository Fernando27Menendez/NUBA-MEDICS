import { serverDatabase } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
export async function GET(request?: Request) {
  const businessId =
    (request && new URL(request.url).searchParams.get('businessId')) ||
    process.env.RESERVANIA_BUSINESS_ID;
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    !businessId
  )
    return Response.json(
      {
        error: {
          code: 'NOT_CONFIGURED',
          message:
            'Supabase no está configurado. Completa la conexión para consultar los datos reales.',
        },
      },
      { status: 503, headers },
    );
  try {
    const db = serverDatabase()!;
    const { data: business, error: businessError } = await db
      .from('businesses')
      .select('id,name')
      .eq('id', businessId)
      .maybeSingle();
    if (businessError) throw businessError;
    if (!business)
      return Response.json(
        {
          error: {
            code: 'BUSINESS_NOT_PUBLISHED',
            message: 'El negocio no está dado de alta o todavía no está publicado en Supabase.',
          },
        },
        { status: 404, headers },
      );
    const { data: resources, error } = await db
      .from('resources')
      .select(
        'id,name,format,description,hourly_price_cents,deposit_per_hour_cents,deposit_fixed_cents,booking_increment_minutes,modalities',
      )
      .eq('business_id', businessId)
      .eq('active', true)
      .order('name');
    if (error) throw error;
    return Response.json({ data: { business, resources } }, { headers });
  } catch {
    return Response.json(
      {
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'No se pudo consultar Supabase. Revisa la conexión y las migraciones.',
        },
      },
      { status: 503, headers },
    );
  }
}

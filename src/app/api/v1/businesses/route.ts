import { serverDatabase } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';
export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const db = serverDatabase();
    if (!db) throw new Error();
    const { data, error } = await db
      .from('businesses')
      .select('id,name,business_type,branches(name,address),resources(id,name)')
      .eq('published', true)
      .order('name');
    if (error) throw error;
    return Response.json({ data }, { headers });
  } catch {
    return Response.json(
      { error: 'No se pudieron cargar los negocios. Inténtalo nuevamente.' },
      { status: 503, headers },
    );
  }
}

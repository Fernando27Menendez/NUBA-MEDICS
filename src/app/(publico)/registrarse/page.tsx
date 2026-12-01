import { rutaSegura } from '@/lib/sesion';
import { PaginaAcceso } from '@/modules/autenticacion/pagina-acceso';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ siguiente?: string }>;
}) {
  const { siguiente } = await searchParams;
  return <PaginaAcceso modo="registro" siguiente={rutaSegura(siguiente, '')} />;
}

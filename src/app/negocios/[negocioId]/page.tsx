import { notFound } from 'next/navigation';
import { z } from 'zod';
import { ProveedorCatalogo } from '@/modules/catalogo/proveedor';
import { PaginaCliente } from '@/modules/reserva-web/pagina-cliente';
export default async function Page({ params }: { params: Promise<{ negocioId: string }> }) {
  const { negocioId } = await params;
  if (!z.uuid().safeParse(negocioId).success) notFound();
  return (
    <ProveedorCatalogo negocioId={negocioId}>
      <PaginaCliente />
    </ProveedorCatalogo>
  );
}

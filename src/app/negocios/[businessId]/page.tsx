import { notFound } from 'next/navigation';
import { z } from 'zod';
import { CatalogProvider } from '@/modules/catalog/provider';
import { CustomerPage } from '@/modules/booking-web/customer-page';
export default async function Page({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  if (!z.uuid().safeParse(businessId).success) notFound();
  return (
    <CatalogProvider businessId={businessId}>
      <CustomerPage />
    </CatalogProvider>
  );
}

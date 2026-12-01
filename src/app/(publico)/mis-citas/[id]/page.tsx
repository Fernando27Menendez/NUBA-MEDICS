import { notFound } from 'next/navigation';
import { z } from 'zod';
import { DetalleCitaPaciente } from '@/modules/citas/detalle-cita';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <DetalleCitaPaciente citaId={id} />;
}

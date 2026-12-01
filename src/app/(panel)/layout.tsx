import { Shell } from '@/components/shell';
import { ProveedorCatalogo } from '@/modules/catalogo/proveedor';
import { redirect } from 'next/navigation';
import { baseAutenticada } from '@/lib/supabase/auth-server';
import { membresiaNegocio } from '@/modules/autenticacion/membresia';
export const dynamic = 'force-dynamic';
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  let account;
  try {
    const db = await baseAutenticada();
    const {
      data: { user },
      error,
    } = await db.auth.getUser();
    if (!error && user) {
      const member = await membresiaNegocio(db, user.id);
      if (member)
        account = { email: user.email ?? 'Cuenta de negocio', rol: member.rol as string };
    }
  } catch {
    /* Fail closed when identity or membership cannot be verificado. */
  }
  if (!account) redirect('/negocio/login');
  return (
    <ProveedorCatalogo>
      <Shell account={account}>{children}</Shell>
    </ProveedorCatalogo>
  );
}

import { Shell } from '@/components/shell';
import { CatalogProvider } from '@/modules/catalog/provider';
import { redirect } from 'next/navigation';
import { authDatabase } from '@/lib/supabase/auth-server';
import { businessMembership } from '@/modules/auth/membership';
export const dynamic = 'force-dynamic';
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  let account;
  try {
    const db = await authDatabase();
    const {
      data: { user },
      error,
    } = await db.auth.getUser();
    if (!error && user) {
      const member = await businessMembership(db, user.id);
      if (member)
        account = { email: user.email ?? 'Cuenta de negocio', role: member.role as string };
    }
  } catch {
    /* Fail closed when identity or membership cannot be verified. */
  }
  if (!account) redirect('/negocio/login');
  return (
    <CatalogProvider>
      <Shell account={account}>{children}</Shell>
    </CatalogProvider>
  );
}

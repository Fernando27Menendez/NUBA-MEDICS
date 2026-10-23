'use client';
import { useRouter } from 'next/navigation';

export function AudienceSwitch({ business = false }: { business?: boolean }) {
  const router = useRouter();
  return (
    <div className="audience-control">
      <span className={!business ? 'selected' : ''}>Cliente</span>
      <button
        type="button"
        role="switch"
        aria-label="Modo negocio"
        aria-checked={business}
        className="audience-switch"
        onClick={() => router.push(business ? '/reservar' : '/negocio/login')}
      >
        <span />
      </button>
      <span className={business ? 'selected' : ''}>Negocio</span>
    </div>
  );
}

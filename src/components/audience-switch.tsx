'use client';
import { useRouter } from 'next/navigation';

export function SelectorPerfil({ negocio = false }: { negocio?: boolean }) {
  const router = useRouter();
  return (
    <div className="audience-control">
      <span className={!negocio ? 'selected' : ''}>Cliente</span>
      <button
        type="button"
        role="switch"
        aria-label="Modo negocio"
        aria-checked={negocio}
        className="audience-switch"
        onClick={() => router.push(negocio ? '/reservar' : '/negocio/login')}
      >
        <span />
      </button>
      <span className={negocio ? 'selected' : ''}>Negocio</span>
    </div>
  );
}

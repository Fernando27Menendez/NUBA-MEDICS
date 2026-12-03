import Link from 'next/link';
import { LogoHorizontal } from './logo-nuba';

export function Marca() {
  return (
    <Link href="/" className="marca" aria-label="NUBA, inicio">
      <LogoHorizontal alto={34} />
    </Link>
  );
}

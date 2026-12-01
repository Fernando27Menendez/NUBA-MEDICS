import Link from 'next/link';

export function Marca() {
  return (
    <Link href="/" className="marca" aria-label="NUBA, inicio">
      <span className="marca-simbolo" aria-hidden="true">
        +
      </span>
      nuba
    </Link>
  );
}

import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="contenido estrecho">
      <h1>No encontramos esta página</h1>
      <p>
        <Link href="/">Volver a buscar atención</Link>
      </p>
    </main>
  );
}

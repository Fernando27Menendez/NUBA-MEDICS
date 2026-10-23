import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="empty">
      <h1>No encontramos esa página.</h1>
      <Link className="button primary" href="/">
        Volver a la agenda
      </Link>
    </main>
  );
}

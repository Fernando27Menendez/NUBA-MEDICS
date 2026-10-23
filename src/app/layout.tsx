import type { Metadata } from 'next';
import './globals.css';
import { ThemeToggle } from '@/components/theme-toggle';
export const metadata: Metadata = {
  title: 'Reservania · Tu cancha, en orden',
  description: 'Reservania · Reservas de canchas sintéticas.',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        {children}
        <ThemeToggle />
      </body>
    </html>
  );
}

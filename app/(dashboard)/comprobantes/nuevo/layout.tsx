import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Nuevo comprobante' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

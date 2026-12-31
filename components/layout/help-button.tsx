'use client';

import { HelpCircle } from 'lucide-react';
import { useHelpStore } from '@/lib/help-store';

/**
 * Botón flotante «Ver guía» (abajo a la derecha). Solo aparece en las páginas que
 * tienen recorrido guiado. Su id lo usan los propios recorridos para señalarlo.
 */
export function HelpButton() {
  const startTour = useHelpStore((s) => s.startTour);
  if (!startTour) return null;

  return (
    <button
      id="tour-help-btn"
      type="button"
      onClick={startTour}
      aria-label="Ver la guía de esta pantalla"
      title="Ver la guía de esta pantalla"
      className="fixed bottom-4 right-4 z-40 flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card pl-2.5 pr-4 text-sm font-medium text-foreground shadow-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:bottom-6 sm:right-6"
    >
      <HelpCircle className="h-5 w-5 text-brand" aria-hidden />
      Ver guía
    </button>
  );
}

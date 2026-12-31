'use client';

import * as React from 'react';

interface CollapsibleProps {
  open: boolean;
  id: string;
  children: React.ReactNode;
}

/**
 * Contenido que se expande/colapsa animando la altura (grid 0fr → 1fr, sin medir).
 * El contenido se monta la primera vez que se abre y queda `inert` mientras está cerrado,
 * así no recibe foco ni lo lee un lector de pantalla. Es interrumpible: cambiar `open`
 * a mitad de la animación revierte desde la altura actual.
 */
export function Collapsible({ open, id, children }: CollapsibleProps) {
  const [mounted, setMounted] = React.useState(open);
  if (open && !mounted) setMounted(true);

  return (
    <div
      id={id}
      inert={!open}
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[var(--ease-smooth)] ${
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      }`}
    >
      <div className="min-h-0 overflow-hidden">{mounted ? children : null}</div>
    </div>
  );
}

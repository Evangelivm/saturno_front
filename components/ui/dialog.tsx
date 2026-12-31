'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const ACCENTS = {
  primary: { bar: 'bg-primary', icon: 'bg-primary/10 text-primary' },
  brand: { bar: 'bg-brand', icon: 'bg-brand/10 text-brand' },
  success: { bar: 'bg-success', icon: 'bg-success/10 text-success' },
  warning: { bar: 'bg-warning', icon: 'bg-warning/10 text-warning' },
  destructive: { bar: 'bg-destructive', icon: 'bg-destructive/10 text-destructive' },
} as const;

/** Debe coincidir con la duración de la transición (duration-300) para desmontar tras la salida. */
const EXIT_MS = 300;

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  accent?: keyof typeof ACCENTS;
  size?: 'sm' | 'md';
  /** Si es false, ni Escape ni el clic en el fondo cierran el diálogo (ej. mientras guarda). */
  dismissible?: boolean;
  children?: React.ReactNode;
}

/**
 * Diálogo modal accesible: role="dialog" + aria-modal, foco atrapado, cierre con
 * Escape, scroll del body bloqueado y devolución del foco al cerrar. En móvil sube
 * como bottom sheet; en pantallas ≥ sm aparece centrado con fade + escala.
 * Respeta prefers-reduced-motion (la regla global deja las transiciones en ~0ms).
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  icon,
  accent = 'primary',
  size = 'md',
  dismissible = true,
  children,
}: DialogProps) {
  const titleId = React.useId();
  const descId = React.useId();
  const panelRef = React.useRef<HTMLDivElement>(null);

  // `rendered` mantiene el nodo montado durante la animación de salida;
  // `visible` dispara la transición de entrada/salida.
  const [rendered, setRendered] = React.useState(open);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setRendered(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }
    setVisible(false);
    const t = setTimeout(() => setRendered(false), EXIT_MS);
    return () => clearTimeout(t);
  }, [open]);

  // Bloqueo de scroll + foco inicial + devolver el foco al cerrar.
  React.useEffect(() => {
    if (!rendered) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [rendered]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      if (dismissible && !e.defaultPrevented) {
        e.stopPropagation();
        onClose();
      }
      return;
    }
    if (e.key !== 'Tab' || !panelRef.current) return;

    const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (n) => n.offsetParent !== null,
    );
    if (nodes.length === 0) {
      e.preventDefault();
      panelRef.current.focus();
      return;
    }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  if (!rendered || typeof document === 'undefined') return null;

  const tone = ACCENTS[accent];

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      onKeyDown={handleKeyDown}
    >
      <div
        aria-hidden="true"
        className={cn(
          'fixed inset-0 bg-black/40 transition-opacity duration-300 ease-[var(--ease-smooth)]',
          visible ? 'opacity-100' : 'opacity-0',
        )}
        onClick={dismissible ? onClose : undefined}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          'relative z-10 w-full max-h-[90vh] overflow-y-auto bg-card text-card-foreground shadow-2xl outline-none',
          'rounded-t-2xl sm:rounded-2xl sm:mx-4',
          size === 'sm' ? 'sm:max-w-sm' : 'sm:max-w-md',
          'transition-[transform,opacity] duration-300 ease-[var(--ease-smooth)]',
          visible
            ? 'translate-y-0 opacity-100 sm:scale-100'
            : 'translate-y-6 opacity-0 sm:translate-y-0 sm:scale-95',
        )}
      >
        <div className={cn('h-1.5', tone.bar)} />
        <div className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {icon && (
                <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', tone.icon)}>
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                <h2 id={titleId} className="text-base sm:text-lg font-semibold leading-tight">
                  {title}
                </h2>
                {description && (
                  <p id={descId} className="text-sm text-muted-foreground">
                    {description}
                  </p>
                )}
              </div>
            </div>
            {dismissible && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="-mr-1 -mt-1 shrink-0 rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

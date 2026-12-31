import * as React from 'react';
import { cn } from '@/lib/utils';

/** Bloque de carga con brillo suave (keyframe `shimmer`). Decorativo: se oculta a lectores de pantalla. */
export function Skeleton({ className, style, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded-md bg-muted', className)}
      style={{
        backgroundImage:
          'linear-gradient(90deg, transparent 0%, hsl(var(--card) / 0.7) 50%, transparent 100%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.5s ease-in-out infinite',
        ...style,
      }}
      {...props}
    />
  );
}

/** Filas de tabla/lista de carga. */
export function SkeletonRows({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('divide-y', className)} role="status" aria-label="Cargando">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-4">
          <Skeleton className="h-4 w-4 shrink-0" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="hidden h-4 w-1/5 sm:block" />
          <Skeleton className="ml-auto h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

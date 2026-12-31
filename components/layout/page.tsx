import * as React from 'react';
import { cn } from '@/lib/utils';

type PageContainerProps = React.HTMLAttributes<HTMLDivElement>;

/**
 * Contenedor común de las páginas del dashboard. Como en el diseño aprobado, ocupa todo el ancho
 * disponible junto al menú lateral, con 32 px a cada lado (16 px en móvil). Solo en monitores muy
 * anchos se detiene en 1800 px y se centra, para que el contenido no se estire demasiado.
 */
export function PageContainer({ className, ...props }: PageContainerProps) {
  return <div className={cn('mx-auto w-full max-w-[1800px] px-4 py-5 sm:px-8 sm:pb-8 sm:pt-6', className)} {...props} />;
}

interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Botones o indicadores alineados a la derecha (debajo del título en móvil). */
  actions?: React.ReactNode;
}

/** Título de página (un único h1) con descripción y acciones opcionales. */
export function PageHeader({ title, description, actions, className, ...props }: PageHeaderProps) {
  return (
    <div
      className={cn('flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between', className)}
      {...props}
    >
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold leading-tight tracking-[-0.01em] sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:gap-3">{actions}</div>}
    </div>
  );
}

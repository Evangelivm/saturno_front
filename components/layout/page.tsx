import * as React from 'react';
import { cn } from '@/lib/utils';

const widths = {
  sm: 'max-w-lg', // formularios cortos
  md: 'max-w-3xl', // ajustes
  lg: 'max-w-5xl', // flujos de formulario con varias secciones
  xl: 'max-w-7xl', // listados y tablas
} as const;

interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: keyof typeof widths;
}

/** Contenedor común de las páginas del dashboard: mismo ancho máximo y márgenes. */
export function PageContainer({ size = 'xl', className, ...props }: PageContainerProps) {
  return (
    <div
      className={cn('mx-auto w-full px-3 py-5 sm:px-6 sm:py-8', widths[size], className)}
      {...props}
    />
  );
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
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:gap-3">{actions}</div>}
    </div>
  );
}

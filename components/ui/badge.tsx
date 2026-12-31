import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Pastillas de estado. Todas usan texto oscuro sobre un fondo tintado del mismo
 * tono (≥ 4.5:1), sin depender solo del color: llevan siempre una etiqueta.
 */
export const badgeVariantClasses = {
  neutral: 'bg-muted text-muted-foreground',
  brand: 'bg-brand/10 text-brand',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/12 text-warning-strong',
  destructive: 'bg-destructive/10 text-destructive',
  violet: 'bg-violet/10 text-violet',
} as const;

export type BadgeVariant = keyof typeof badgeVariantClasses;

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        badgeVariantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}

/** Variante de badge según el color semántico de un tipo de archivo. */
export const fileTypeVariant = {
  factura: 'brand',
  xml: 'success',
  guia: 'violet',
  ordenCompra: 'warning',
} as const satisfies Record<string, BadgeVariant>;

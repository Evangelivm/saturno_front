import { Badge, fileTypeVariant } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { EstadoInfo, FileTipo } from './types';

export function EstadoBadge({ estado, className }: { estado: EstadoInfo; className?: string }) {
  return (
    <Badge variant={estado.variant} className={className}>
      {estado.label}
    </Badge>
  );
}

export function PagoBadge({ pagado, className }: { pagado: boolean; className?: string }) {
  return (
    <Badge variant={pagado ? 'success' : 'warning'} className={className}>
      {pagado ? 'Pagado' : 'Pago pendiente'}
    </Badge>
  );
}

/** Pastilla del tipo de archivo (Factura, XML, Guía, Orden de Compra). */
export function FileTypeBadge({ tipo, children, className }: { tipo: FileTipo; children: React.ReactNode; className?: string }) {
  return (
    <Badge variant={fileTypeVariant[tipo]} className={cn('rounded px-1.5', className)}>
      {children}
    </Badge>
  );
}

import { cn } from '@/lib/utils';
import { resumenPasos, type Paso, type Tono } from './pasos';

const BARRA: Record<Tono, string> = {
  ok: 'bg-success',
  falta: 'bg-warning',
  error: 'bg-destructive',
  na: 'border border-dashed border-muted-foreground/50 bg-transparent',
};

/**
 * Cinco barras, una por paso (SUNAT, factura, XML, guía y orden de compra), y debajo
 * «N de 5 listos». El color siempre va acompañado de texto para lectores de pantalla.
 */
export function PasosBarras({ pasos, className }: { pasos: Paso[]; className?: string }) {
  const { listos, total } = resumenPasos(pasos);
  const descripcion = `${listos} de ${total} pasos listos. ${pasos.map((p) => `${p.label}: ${p.palabra.toLowerCase()}`).join('. ')}.`;
  return (
    <div className={className} role="img" aria-label={descripcion}>
      <div className="flex gap-[3px]" aria-hidden>
        {pasos.map((p) => (
          <span key={p.key} title={`${p.label}: ${p.palabra}`} className={cn('h-[7px] w-[18px] rounded-full', BARRA[p.tono])} />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground" aria-hidden>
        {listos} de {total} listos
      </p>
    </div>
  );
}

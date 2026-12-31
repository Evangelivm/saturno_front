import { Check, Circle, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ArchivosProgreso {
  factura: boolean;
  xml: boolean;
  guia: boolean;
  ordenCompra: boolean;
  requiereGuia: boolean;
}

interface Props {
  /** Etiquetas de los datos del formulario que aún faltan o no son válidos. */
  datosFaltan: string[];
  /** true cuando ya se pasó la validación con SUNAT y se muestran los archivos. */
  validado: boolean;
  archivos: ArchivosProgreso | null;
}

type Estado = 'listo' | 'pendiente' | 'na';

interface Item {
  key: string;
  label: string;
  estado: Estado;
  detalle?: string;
}

/** Lista «Qué falta para enviar» con barra de avance. Resume las dos partes del registro. */
export function ComprobanteChecklist({ datosFaltan, validado, archivos }: Props) {
  const a = archivos;
  const items: Item[] = [
    {
      key: 'datos',
      label: 'Datos del comprobante',
      estado: datosFaltan.length === 0 ? 'listo' : 'pendiente',
      detalle: datosFaltan.length === 0 ? undefined : `Falta: ${datosFaltan.join(', ')}`,
    },
    { key: 'sunat', label: 'Validación con SUNAT', estado: validado ? 'listo' : 'pendiente' },
    { key: 'factura', label: 'Factura (PDF)', estado: a?.factura ? 'listo' : 'pendiente' },
    { key: 'xml', label: 'XML', estado: a?.xml ? 'listo' : 'pendiente' },
    a && !a.requiereGuia
      ? { key: 'guia', label: 'Guía de remisión', estado: 'na', detalle: 'No aplica para «Servicio (sin guía)»' }
      : { key: 'guia', label: 'Guía de remisión', estado: a?.guia ? 'listo' : 'pendiente' },
    { key: 'oc', label: 'Orden de compra', estado: a?.ordenCompra ? 'listo' : 'pendiente' },
  ];

  const aplican = items.filter((i) => i.estado !== 'na');
  const listos = aplican.filter((i) => i.estado === 'listo').length;
  const pct = Math.round((listos / aplican.length) * 100);

  return (
    <section id="tour-checklist" aria-label="Qué falta para enviar" className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <h2 className="text-base font-semibold">Qué falta para enviar</h2>
      <p className="mt-1 text-sm text-muted-foreground" role="status">
        {listos === aplican.length ? 'Todo listo para registrar.' : `${listos} de ${aplican.length} pasos listos.`}
      </p>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full rounded-full bg-brand transition-[width] duration-300 ease-[var(--ease-smooth)]" style={{ width: `${pct}%` }} />
      </div>
      <ul className="mt-4 space-y-3">
        {items.map((i) => (
          <li key={i.key} className="flex items-start gap-3">
            <span
              className={cn(
                'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
                i.estado === 'listo' && 'bg-success/10 text-success',
                i.estado === 'pendiente' && 'bg-muted text-muted-foreground',
                i.estado === 'na' && 'bg-muted text-muted-foreground',
              )}
              aria-hidden
            >
              {i.estado === 'listo' ? <Check className="h-3 w-3" /> : i.estado === 'na' ? <Minus className="h-3 w-3" /> : <Circle className="h-2 w-2 fill-current" />}
            </span>
            <div className="min-w-0">
              <p className={cn('text-sm font-medium', i.estado !== 'listo' && 'text-muted-foreground')}>
                {i.label}
                <span className="sr-only"> — {i.estado === 'listo' ? 'listo' : i.estado === 'na' ? 'no aplica' : 'pendiente'}</span>
              </p>
              {i.detalle && <p className="mt-0.5 text-xs text-muted-foreground">{i.detalle}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

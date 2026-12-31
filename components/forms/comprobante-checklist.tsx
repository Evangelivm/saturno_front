import { Check, Minus, TriangleAlert } from 'lucide-react';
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
  /** true cuando ya se pasó la validación con SUNAT y se habilitan los archivos. */
  validado: boolean;
  archivos: ArchivosProgreso;
  enviando: boolean;
  onEnviar: () => void;
}

type Estado = 'listo' | 'falta' | 'na';
const PALABRA: Record<Estado, string> = { listo: 'Listo', falta: 'Falta', na: 'No aplica' };

/** «Para enviar necesitas»: resume las tres partes del registro y activa el envío cuando todo está listo. */
export function ComprobanteChecklist({ datosFaltan, validado, archivos, enviando, onEnviar }: Props) {
  const items: { key: string; label: string; estado: Estado; detalle?: string }[] = [
    { key: 'datos', label: 'Datos del comprobante', estado: datosFaltan.length === 0 ? 'listo' : 'falta', detalle: datosFaltan.length ? `Falta: ${datosFaltan.join(', ')}` : undefined },
    { key: 'sunat', label: 'Validado por SUNAT', estado: validado ? 'listo' : 'falta' },
    { key: 'factura', label: 'Factura (PDF)', estado: archivos.factura ? 'listo' : 'falta' },
    { key: 'xml', label: 'Factura (XML)', estado: archivos.xml ? 'listo' : 'falta' },
    { key: 'guia', label: 'Guía de remisión', estado: !archivos.requiereGuia ? 'na' : archivos.guia ? 'listo' : 'falta' },
    { key: 'oc', label: 'Orden de compra', estado: archivos.ordenCompra ? 'listo' : 'falta' },
  ];
  const aplican = items.filter((i) => i.estado !== 'na');
  const listos = aplican.filter((i) => i.estado === 'listo').length;
  const completo = listos === aplican.length;
  const pct = Math.round((listos / aplican.length) * 100);

  return (
    <aside id="tour-checklist" aria-label="Para enviar necesitas" className="rounded-xl border border-border bg-card px-5 py-5 sm:px-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">Para enviar necesitas</h2>
        <p className="font-mono text-sm text-muted-foreground" role="status">{listos} de {aplican.length}</p>
      </div>
      <div className="my-3 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full rounded-full bg-success transition-[width] duration-300 ease-[var(--ease-smooth)]" style={{ width: `${pct}%` }} />
      </div>
      <ul>
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-3 border-t border-border py-2.5">
            <span
              aria-hidden
              className={cn(
                'flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full',
                i.estado === 'listo' && 'bg-success/10 text-success',
                i.estado === 'falta' && 'bg-warning/10 text-warning-strong',
                i.estado === 'na' && 'bg-muted text-muted-foreground',
              )}
            >
              {i.estado === 'listo' ? <Check className="h-3 w-3" /> : i.estado === 'na' ? <Minus className="h-3 w-3" /> : <TriangleAlert className="h-3 w-3" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('text-sm', i.estado === 'na' && 'text-muted-foreground')}>{i.label}</p>
              {i.detalle && <p className="mt-0.5 text-xs text-muted-foreground">{i.detalle}</p>}
            </div>
            <span className={cn('text-xs font-semibold', i.estado === 'listo' ? 'text-success' : i.estado === 'falta' ? 'text-warning-strong' : 'text-muted-foreground')}>
              {PALABRA[i.estado]}
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onEnviar}
        disabled={!completo || enviando}
        className={cn(
          'mt-4 h-11 w-full cursor-pointer rounded-lg text-[15px] font-semibold transition-colors disabled:cursor-not-allowed',
          completo && !enviando ? 'bg-[#B8430B] text-white hover:bg-[#9d3a09]' : 'bg-muted text-muted-foreground',
        )}
      >
        {enviando ? 'Enviando…' : 'Enviar comprobante'}
      </button>
      <p className="mt-2.5 text-center text-sm text-muted-foreground">
        {completo ? 'Todo listo. Al enviar, Saturno revisa y programa el pago.' : 'Se activa cuando todo lo de la lista esté listo.'}
      </p>
    </aside>
  );
}

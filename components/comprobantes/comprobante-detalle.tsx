'use client';

import { useState } from 'react';
import { CheckCircle2, Check, Download, Eye, Minus, RotateCcw, Trash2, Upload, X, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { formatDateOnly, formatInstant } from '@/lib/dates';
import { PagoBadge } from './status-badges';
import { PasosBarras } from './pasos-barras';
import { getPasos, getSiguiente, TIPO_COMPROBANTE, type Tono } from './pasos';
import {
  MEDIOS_PAGO,
  emptyPagoForm,
  formatCurrency,
  isPagado,
  type Comprobante,
  type FileTipo,
} from './types';

export interface PagoFormValues {
  medioPago: string;
  fechaPago: string;
  numeroOperacion: string;
  importe: string;
}

interface Props {
  c: Comprobante;
  isAdmin: boolean;
  empresaNombre?: string;
  /** Claves en curso, con el formato `${id}-${tipo}` / `${id}-all`. */
  uploadingKey: string | null;
  downloadingKey: string | null;
  revalidating: boolean;
  deleting: boolean;
  togglingContabilidad: boolean;
  onClose: () => void;
  onRevalidate: () => void;
  onDelete: () => void;
  onUpload: (tipo: FileTipo) => void;
  onPreview: (tipo: FileTipo) => void;
  onDownload: (tipo: FileTipo, fileName: string) => void;
  onDownloadAll: () => void;
  /** Devuelve true si se guardó (para cerrar el formulario). */
  onSavePago: (values: PagoFormValues) => Promise<boolean>;
  onToggleContabilidad: () => void;
}

const CALLOUT: Record<'ok' | 'falta' | 'error' | 'neutral', string> = {
  ok: 'bg-success/10 text-success',
  falta: 'bg-warning/12 text-warning-strong',
  error: 'bg-destructive/10 text-destructive',
  neutral: 'bg-muted text-foreground',
};

const ICONO_PASO: Record<Tono, { wrap: string; Icon: typeof Check }> = {
  ok: { wrap: 'bg-success/10 text-success', Icon: Check },
  falta: { wrap: 'bg-warning/12 text-warning-strong', Icon: AlertTriangle },
  error: { wrap: 'bg-destructive/10 text-destructive', Icon: X },
  na: { wrap: 'bg-muted text-muted-foreground', Icon: Minus },
};

const COLOR_PALABRA: Record<Tono, string> = {
  ok: 'text-success',
  falta: 'text-warning-strong',
  error: 'text-destructive',
  na: 'text-muted-foreground',
};

const spinner = <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />;

/** Contenido del panel de detalle de un comprobante (panel lateral o ventana en pantallas chicas). */
export function ComprobanteDetalle(p: Props) {
  const { c } = p;
  const pasos = getPasos(c);
  const siguiente = getSiguiente(c);

  const [editandoPago, setEditandoPago] = useState(false);
  const [form, setForm] = useState<PagoFormValues>(emptyPagoForm);
  const [guardando, setGuardando] = useState(false);

  const abrirPago = () => {
    setForm({
      medioPago: c.pagoMedio ?? '',
      fechaPago: c.pagoFecha ? c.pagoFecha.slice(0, 10) : '',
      numeroOperacion: c.pagoNumeroOperacion ?? '',
      importe: c.pagoImporte != null ? String(c.pagoImporte) : c.monto != null ? String(c.monto) : '',
    });
    setEditandoPago(true);
  };

  const guardarPago = async () => {
    setGuardando(true);
    const ok = await p.onSavePago(form);
    setGuardando(false);
    if (ok) setEditandoPago(false);
  };

  const hayArchivos = pasos.some((x) => x.tipo && x.fileName);
  const subiendo = (tipo: FileTipo) => p.uploadingKey === `${c.id}-${tipo}`;
  const bajando = (tipo: FileTipo) => p.downloadingKey === `${c.id}-${tipo}`;

  const accionSiguiente = () => {
    if (!siguiente.accion) return;
    if (siguiente.accion.kind === 'revalidar') p.onRevalidate();
    else p.onUpload(siguiente.accion.tipo);
  };

  const icoBtn =
    'flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:w-8';

  return (
    <div className="flex flex-col gap-5">
      {/* Cabecera */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-mono text-xl font-medium">
            {c.numeroSerie}-{c.numero}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDateOnly(c.fechaEmision, '—')} · {TIPO_COMPROBANTE(c)}
            {p.empresaNombre && p.empresaNombre !== '—' ? ` · ${p.empresaNombre}` : ''}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">Código: {c.codigoAlfanumerico}</p>
        </div>
        <button type="button" onClick={p.onClose} aria-label="Cerrar el detalle" className={cn(icoBtn, '-mr-1 shrink-0')}>
          <X className="h-[18px] w-[18px]" aria-hidden />
        </button>
      </div>

      {/* Qué toca hacer */}
      <div className={cn('rounded-xl px-4 py-3.5', CALLOUT[siguiente.tono])}>
        <p className="font-semibold">{siguiente.titulo}</p>
        <p className="mt-1 text-sm">{siguiente.texto}</p>
        {siguiente.accion && (
          <Button
            size="sm"
            className="mt-3 h-9"
            onClick={accionSiguiente}
            disabled={siguiente.accion.kind === 'revalidar' ? p.revalidating : subiendo(siguiente.accion.tipo)}
          >
            {siguiente.accion.kind === 'revalidar' ? (
              <RotateCcw className={cn('h-4 w-4', p.revalidating && 'animate-spin')} aria-hidden />
            ) : (
              <Upload className="h-4 w-4" aria-hidden />
            )}
            {siguiente.accionLabel}
          </Button>
        )}
      </div>

      {/* Recorrido */}
      <section aria-label="Recorrido del comprobante">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h3 className="text-xs font-semibold text-muted-foreground">Recorrido del comprobante</h3>
          {hayArchivos && (
            <button
              type="button"
              onClick={p.onDownloadAll}
              disabled={p.downloadingKey === `${c.id}-all`}
              className="flex cursor-pointer items-center gap-1 rounded-md border border-brand/30 px-2.5 py-1 text-xs font-medium text-brand transition-colors hover:bg-brand/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {p.downloadingKey === `${c.id}-all` ? spinner : <Download className="h-3.5 w-3.5" aria-hidden />}
              {p.downloadingKey === `${c.id}-all` ? 'Descargando...' : 'Descargar todos (.zip)'}
            </button>
          )}
        </div>
        <PasosBarras pasos={pasos} className="mb-2" />
        <ol className="flex flex-col">
          {pasos.map((s) => {
            const { wrap, Icon } = ICONO_PASO[s.tono];
            return (
              <li key={s.key} className="flex items-start gap-3 border-t border-border py-2.5">
                <span className={cn('mt-0.5 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full', wrap)}>
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {s.label} <span className={cn('text-xs font-semibold', COLOR_PALABRA[s.tono])}>· {s.palabra}</span>
                  </p>
                  <p className="mt-0.5 break-words text-[13px] text-muted-foreground">{s.detalle}</p>
                </div>
                {s.tipo && s.fileName && (
                  <div className="flex shrink-0 gap-0.5">
                    <button type="button" onClick={() => p.onPreview(s.tipo!)} aria-label={`Ver ${s.label}`} title="Vista previa" className={icoBtn}>
                      <Eye className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => p.onDownload(s.tipo!, s.fileName!)}
                      disabled={bajando(s.tipo)}
                      aria-label={`Descargar ${s.label}`}
                      title="Descargar"
                      className={icoBtn}
                    >
                      {bajando(s.tipo) ? spinner : <Download className="h-4 w-4" aria-hidden />}
                    </button>
                    <button
                      type="button"
                      onClick={() => p.onUpload(s.tipo!)}
                      disabled={subiendo(s.tipo)}
                      aria-label={`Reemplazar ${s.label}`}
                      title="Reemplazar archivo"
                      className={icoBtn}
                    >
                      {subiendo(s.tipo) ? spinner : <Upload className="h-4 w-4" aria-hidden />}
                    </button>
                  </div>
                )}
                {s.tipo && !s.fileName && (
                  <Button variant="outline" size="sm" className="h-8 shrink-0" onClick={() => p.onUpload(s.tipo!)} disabled={subiendo(s.tipo)}>
                    {subiendo(s.tipo) ? 'Cargando...' : 'Subir'}
                  </Button>
                )}
                {s.key === 'sunat' && (
                  <button
                    type="button"
                    onClick={p.onRevalidate}
                    disabled={p.revalidating}
                    aria-label="Revalidar con SUNAT"
                    title="Revalidar con SUNAT"
                    className={icoBtn}
                  >
                    <RotateCcw className={cn('h-4 w-4', p.revalidating && 'animate-spin')} aria-hidden />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Datos */}
      <section aria-label="Datos del comprobante" className="border-t border-border pt-4">
        <h3 className="mb-2 text-xs font-semibold text-muted-foreground">Datos</h3>
        <dl className="space-y-1.5 text-sm">
          {[
            ['RUC del cliente', c.numRuc],
            ['Tipo', TIPO_COMPROBANTE(c)],
            ['Fecha de emisión', formatDateOnly(c.fechaEmision, '—')],
            ['Monto', formatCurrency(c.monto)],
            ['Registrado', formatInstant(c.createdAt, 'date', '—')],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        {p.isAdmin && (
          <button
            type="button"
            onClick={p.onDelete}
            disabled={p.deleting}
            className="mt-3 flex cursor-pointer items-center gap-1.5 rounded-md border border-destructive/40 px-2.5 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/8 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
            {p.deleting ? 'Eliminando...' : 'Eliminar comprobante'}
          </button>
        )}
      </section>

      {/* Pago */}
      <section aria-label="Pago" className="border-t border-border pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground">Pago</h3>
            <PagoBadge pagado={isPagado(c)} />
          </div>
          {p.isAdmin && !editandoPago && (
            <button
              type="button"
              onClick={abrirPago}
              className="flex cursor-pointer items-center gap-1.5 rounded-md border border-success/30 px-2.5 py-1.5 text-xs font-medium text-success transition-colors hover:bg-success/10"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
              {isPagado(c) ? 'Editar pago' : 'Confirmar pago'}
            </button>
          )}
        </div>

        {p.isAdmin && editandoPago ? (
          <div className="grid grid-cols-1 gap-3 rounded-lg bg-muted p-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Medio de pago *</span>
              <Input
                list="medios-pago"
                value={form.medioPago}
                onChange={(e) => setForm((f) => ({ ...f, medioPago: e.target.value }))}
                maxLength={50}
                placeholder="Transferencia, Yape, Cheque..."
              />
              <datalist id="medios-pago">
                {MEDIOS_PAGO.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Fecha de pago *</span>
              <Input type="date" value={form.fechaPago} onChange={(e) => setForm((f) => ({ ...f, fechaPago: e.target.value }))} />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">N.º de operación (opcional)</span>
              <Input value={form.numeroOperacion} onChange={(e) => setForm((f) => ({ ...f, numeroOperacion: e.target.value }))} maxLength={50} />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Importe *</span>
              <Input type="number" min="0" step="0.01" value={form.importe} onChange={(e) => setForm((f) => ({ ...f, importe: e.target.value }))} />
            </label>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button variant="outline" size="sm" onClick={() => setEditandoPago(false)} disabled={guardando}>
                Cancelar
              </Button>
              <Button size="sm" onClick={guardarPago} disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar pago'}
              </Button>
            </div>
          </div>
        ) : isPagado(c) ? (
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Medio de pago</dt>
              <dd className="font-medium">{c.pagoMedio ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Fecha de pago</dt>
              <dd className="font-medium">{formatDateOnly(c.pagoFecha, '—')}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Importe</dt>
              <dd className="font-medium">{formatCurrency(c.pagoImporte != null ? Number(c.pagoImporte) : null)}</dd>
            </div>
            {p.isAdmin && c.pagoNumeroOperacion && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">N.º de operación</dt>
                <dd className="font-medium">{c.pagoNumeroOperacion}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Aún no se ha registrado el pago de este comprobante.</p>
        )}
      </section>

      {/* Contabilidad */}
      <section aria-label="Contabilidad" className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div className="flex items-center gap-2">
          {c.contabilidadValidado ? (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden />
              <span className="text-sm font-medium text-success">
                Validado por Contabilidad
                {c.contabilidadValidadoAt && (
                  <span className="font-normal text-muted-foreground"> · {formatInstant(c.contabilidadValidadoAt, 'date')}</span>
                )}
              </span>
            </>
          ) : (
            <span className="text-sm text-muted-foreground">Pendiente de validación por Contabilidad</span>
          )}
        </div>
        {(
          <button
            type="button"
            onClick={p.onToggleContabilidad}
            disabled={p.togglingContabilidad}
            className={cn(
              'flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              c.contabilidadValidado
                ? 'border border-border text-muted-foreground hover:bg-muted'
                : 'border border-success/30 text-success hover:bg-success/10',
            )}
          >
            {p.togglingContabilidad ? spinner : <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
            {p.togglingContabilidad ? 'Guardando...' : c.contabilidadValidado ? 'Desmarcar validación' : 'Marcar validado por Contabilidad'}
          </button>
        )}
      </section>
    </div>
  );
}

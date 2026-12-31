'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Download, Loader2, XCircle, X, Ban } from 'lucide-react';
import {
  useBatchDownloadStore,
  type BatchDownloadKind,
  type DownloadState,
} from '@/lib/batch-download-store';
import { useSidebarCollapsed } from '@/components/layout/app-sidebar';
import { cn } from '@/lib/utils';

const KINDS: { kind: BatchDownloadKind; running: string; done: string; tone: 'brand' | 'warning' | 'violet' }[] = [
  { kind: 'range', running: 'Descargando comprobantes…', done: 'Descarga de comprobantes', tone: 'brand' },
  { kind: 'legacyBatch', running: 'Descargando historial anterior…', done: 'Descarga del historial anterior', tone: 'warning' },
  { kind: 'legacyBatchAvanzado', running: 'Descargando y leyendo con OCR…', done: 'Descarga avanzada con OCR', tone: 'violet' },
];

const TONE = {
  brand: { bar: 'bg-brand', track: 'bg-brand/15', shimmer: 'hsl(var(--brand)' },
  warning: { bar: 'bg-warning', track: 'bg-warning/15', shimmer: 'hsl(var(--warning)' },
  violet: { bar: 'bg-violet', track: 'bg-violet/15', shimmer: 'hsl(var(--violet)' },
} as const;

const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

function Row({ kind, running, done, tone }: (typeof KINDS)[number]) {
  const state: DownloadState = useBatchDownloadStore((s) => s[kind]);
  const dismiss = useBatchDownloadStore((s) => s.dismiss);
  const t = TONE[tone];

  const active = state.downloading;
  if (!active && !state.outcome) return null;

  // Para el historial el total es un estimado (suma de tamaños antes de comprimir): no pasa de 100 %.
  const percent =
    state.totalBytes > 0 ? Math.min(100, Math.round((state.bytes / state.totalBytes) * 100)) : null;
  const calculating = kind === 'legacyBatch' && active && state.totalBytes === 0 && state.bytes === 0;

  let title = running;
  let detail = `${mb(state.bytes)} MB`;
  if (calculating) {
    title = 'Calculando tamaño…';
    detail = 'Un momento';
  } else if (active && percent !== null) {
    title = `${running.replace('…', '')} ${percent} %`;
    detail = `${mb(state.bytes)} MB de ~${mb(state.totalBytes)} MB`;
  } else if (state.outcome === 'done') {
    title = `${done} completa`;
    detail = state.bytes > 0 ? `${mb(state.bytes)} MB` : '';
  } else if (state.outcome === 'cancelled') {
    title = `${done} cancelada`;
    detail = '';
  } else if (state.outcome === 'error') {
    title = state.message ?? 'No se pudo completar la descarga';
    detail = '';
  }

  return (
    <li className="rounded-lg border border-border bg-card p-3" role="status">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0" aria-hidden>
          {active && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          {state.outcome === 'done' && <CheckCircle2 className="h-4 w-4 text-success" />}
          {state.outcome === 'cancelled' && <Ban className="h-4 w-4 text-muted-foreground" />}
          {state.outcome === 'error' && <XCircle className="h-4 w-4 text-destructive" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn('text-sm font-medium', state.outcome === 'error' && 'text-destructive')}>{title}</p>
          {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
        </div>
        {active ? (
          <button
            type="button"
            onClick={() => state.controller?.abort()}
            className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-destructive"
          >
            Cancelar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => dismiss(kind)}
            aria-label="Quitar de la lista"
            className="shrink-0 cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {active && (
        <div className={cn('mt-2.5 h-1.5 w-full overflow-hidden rounded-full', t.track)} aria-hidden>
          {percent === null ? (
            <div
              className={cn('h-full w-full rounded-full', t.bar)}
              style={{
                backgroundImage: `linear-gradient(90deg, ${t.shimmer}/0.3) 0%, ${t.shimmer}/1) 50%, ${t.shimmer}/0.3) 100%)`,
                backgroundSize: '200% 100%',
                animation: 'shimmer 1.5s ease-in-out infinite',
              }}
            />
          ) : (
            <div className={cn('h-full rounded-full transition-all duration-300', t.bar)} style={{ width: `${percent}%` }} />
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Bandeja global de descargas de lote (.zip). Vive en el layout del panel, así que
 * sigue visible al cambiar de página. El archivo se arma en el navegador mientras
 * llega: recargar o cerrar la pestaña cancela la descarga, por eso se avisa.
 */
export function DownloadsTray() {
  const range = useBatchDownloadStore((s) => s.range);
  const legacy = useBatchDownloadStore((s) => s.legacyBatch);
  const avanzado = useBatchDownloadStore((s) => s.legacyBatchAvanzado);
  const clearFinished = useBatchDownloadStore((s) => s.clearFinished);
  const collapsed = useSidebarCollapsed();
  const [minimized, setMinimized] = useState(false);

  const all = [range, legacy, avanzado];
  const running = all.filter((d) => d.downloading).length;
  const finished = all.filter((d) => !d.downloading && d.outcome).length;
  const total = running + finished;

  // Mientras algo se descarga, el navegador pregunta antes de cerrar o recargar.
  useEffect(() => {
    if (running === 0) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [running]);

  if (total === 0) return null;

  const summary =
    running > 0
      ? `${running} ${running === 1 ? 'descarga en curso' : 'descargas en curso'}`
      : `${finished} ${finished === 1 ? 'descarga terminada' : 'descargas terminadas'}`;

  return (
    <section
      aria-label="Descargas"
      className={cn(
        'fixed bottom-4 left-4 z-40 w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-border bg-popover text-popover-foreground shadow-lg sm:bottom-6',
        collapsed ? 'md:left-[calc(72px+1.5rem)]' : 'md:left-[calc(244px+1.5rem)]',
      )}
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <Download className="h-4 w-4 text-muted-foreground" aria-hidden />
        <p className="flex-1 text-sm font-medium">{summary}</p>
        {finished > 0 && (
          <button
            type="button"
            onClick={clearFinished}
            className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            Limpiar terminadas
          </button>
        )}
        <button
          type="button"
          onClick={() => setMinimized((m) => !m)}
          aria-label={minimized ? 'Mostrar descargas' : 'Ocultar descargas'}
          aria-expanded={!minimized}
          className="cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {minimized ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
        </button>
      </div>
      <ul className={cn('space-y-2 px-3 pb-3', minimized && 'hidden')}>
        {KINDS.map((k) => (
          <Row key={k.kind} {...k} />
        ))}
      </ul>
      {running > 0 && !minimized && (
        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          No cierres ni recargues esta pestaña hasta que termine.
        </p>
      )}
    </section>
  );
}

import { create } from 'zustand';

export type BatchDownloadKind = 'range' | 'legacyBatch' | 'legacyBatchAvanzado';
export type DownloadOutcome = 'done' | 'cancelled' | 'error';

export interface DownloadState {
  /** true mientras la descarga está en curso (la usan los botones para deshabilitarse). */
  downloading: boolean;
  /** Cómo terminó la última descarga de este tipo; null si está en curso o nunca corrió. */
  outcome: DownloadOutcome | null;
  /** Texto de la bandeja al terminar (p. ej. «No hay archivos en ese rango de fechas»). */
  message: string | null;
  bytes: number;
  totalBytes: number;
  controller: AbortController | null;
}

const emptyState = (): DownloadState => ({
  downloading: false,
  outcome: null,
  message: null,
  bytes: 0,
  totalBytes: 0,
  controller: null,
});

interface BatchDownloadStore {
  range: DownloadState;
  legacyBatch: DownloadState;
  legacyBatchAvanzado: DownloadState;
  start: (kind: BatchDownloadKind, controller: AbortController) => void;
  setBytes: (kind: BatchDownloadKind, bytes: number) => void;
  setTotalBytes: (kind: BatchDownloadKind, totalBytes: number) => void;
  /** Cierra la descarga dejando su resultado visible en la bandeja. */
  finish: (kind: BatchDownloadKind, outcome: DownloadOutcome, message?: string) => void;
  /** Quita una entrada terminada de la bandeja. */
  dismiss: (kind: BatchDownloadKind) => void;
  /** Quita todas las entradas terminadas; las que siguen en curso se conservan. */
  clearFinished: () => void;
}

const KINDS: BatchDownloadKind[] = ['range', 'legacyBatch', 'legacyBatchAvanzado'];

/**
 * Estado global (no atado al ciclo de vida de ningún componente) para las
 * descargas de lote. Antes vivía en useState/useRef de ComprobantesPage: si el
 * usuario navegaba a otra página y volvía, el componente se remontaba con
 * estado reseteado aunque el fetch siguiera corriendo en segundo plano — el
 * diálogo no mostraba el progreso real y el botón dejaba de estar deshabilitado,
 * permitiendo disparar una segunda descarga encima de la que ya corría.
 * Ahora la bandeja global (DownloadsTray) lee este estado en todas las páginas.
 */
export const useBatchDownloadStore = create<BatchDownloadStore>((set) => ({
  range: emptyState(),
  legacyBatch: emptyState(),
  legacyBatchAvanzado: emptyState(),
  start: (kind, controller) => set({ [kind]: { ...emptyState(), downloading: true, controller } }),
  setBytes: (kind, bytes) => set((s) => ({ [kind]: { ...s[kind], bytes } })),
  setTotalBytes: (kind, totalBytes) => set((s) => ({ [kind]: { ...s[kind], totalBytes } })),
  finish: (kind, outcome, message) =>
    set((s) => ({
      [kind]: { ...s[kind], downloading: false, controller: null, outcome, message: message ?? null },
    })),
  dismiss: (kind) => set({ [kind]: emptyState() }),
  clearFinished: () =>
    set((s) => {
      const next: Partial<Record<BatchDownloadKind, DownloadState>> = {};
      for (const k of KINDS) if (!s[k].downloading) next[k] = emptyState();
      return next;
    }),
}));

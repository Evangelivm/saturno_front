'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { Download } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { useAuth } from '@/hooks/use-auth';
import { useBatchDownloadStore } from '@/lib/batch-download-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { badgeVariantClasses, fileTypeVariant } from '@/components/ui/badge';
import { EmpresaCombobox } from '@/components/ui/empresa-combobox';
import { ALL_FILE_TYPES } from '@/components/comprobantes/types';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface UsuarioLite {
  ruc: string;
  nombreEmpresa?: string | null;
}

/**
 * El historial anterior (2024 y 2025) se habilita cuando esos registros estén revisados.
 * Mientras tanto solo hay documentos de 2026. Para activarlo: poner esta constante en true.
 */
const HISTORIAL_ANTERIOR_DISPONIBLE = false;

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Descarga de archivos por rango de fechas (.zip). El progreso no se muestra aquí:
 * lo muestra la bandeja global de descargas (DownloadsTray), que sigue visible al
 * cambiar de página.
 */
export function BatchDownloadPanel() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const rangeDownload = useBatchDownloadStore((s) => s.range);
  const legacyBatchDownload = useBatchDownloadStore((s) => s.legacyBatch);
  const legacyBatchAvanzadoDownload = useBatchDownloadStore((s) => s.legacyBatchAvanzado);
  const startBatchDownload = useBatchDownloadStore((s) => s.start);
  const setBatchDownloadBytes = useBatchDownloadStore((s) => s.setBytes);
  const setBatchDownloadTotalBytes = useBatchDownloadStore((s) => s.setTotalBytes);
  const finishBatchDownload = useBatchDownloadStore((s) => s.finish);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<string[]>(ALL_FILE_TYPES.map((t) => t.tipo));
  const [selectedRuc, setSelectedRuc] = useState('');
  const [selectedNombre, setSelectedNombre] = useState('');
  const [includeLegacy, setIncludeLegacy] = useState(false);
  const [usuarios, setUsuarios] = useState<UsuarioLite[]>([]);
  const [advancedBatchAvailable, setAdvancedBatchAvailable] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    apiClient.get('/api/auth/users').then((res) => setUsuarios(res.data)).catch(() => {});
    // La descarga avanzada (rescate por OCR) solo existe cuando el backend local la tiene
    // habilitada (ENABLE_ADVANCED_BATCH) — no en producción.
    apiClient
      .get('/api/reportes/legacy-batch-avanzado-disponible')
      .then(({ data }) => setAdvancedBatchAvailable(!!data.disponible))
      .catch(() => setAdvancedBatchAvailable(false));
  }, [isAdmin]);

  const rangeInvalid = !!dateFrom && !!dateTo && dateFrom > dateTo;
  const canDownload = !!dateFrom && !!dateTo && !rangeInvalid && selectedTypes.length > 0;
  const allSelected = selectedTypes.length === ALL_FILE_TYPES.length;

  const toggleType = (tipo: string) =>
    setSelectedTypes((prev) => (prev.includes(tipo) ? prev.filter((t) => t !== tipo) : [...prev, tipo]));

  const handleDownloadRange = async () => {
    const controller = new AbortController();
    startBatchDownload('range', controller);
    try {
      const response = await apiClient.get('/api/comprobantes/download-range', {
        params: { from: dateFrom, to: dateTo, tipos: selectedTypes.join(','), ...(isAdmin && selectedRuc ? { ruc: selectedRuc } : {}) },
        responseType: 'blob',
        signal: controller.signal,
        onDownloadProgress: (e) => setBatchDownloadBytes('range', e.loaded),
      });
      triggerDownload(response.data, `comprobantes-${dateFrom}-a-${dateTo}.zip`);
      finishBatchDownload('range', 'done');
    } catch (err) {
      if (axios.isCancel(err)) finishBatchDownload('range', 'cancelled');
      else finishBatchDownload('range', 'error', 'No hay archivos en ese rango de fechas');
    }
  };

  const legacyParams = () => {
    const tiposLegacy = selectedTypes.map((t) => (t === 'ordenCompra' ? 'pedido' : t)).join(',');
    return { desde: dateFrom, hasta: dateTo, tipos: tiposLegacy, ...(selectedRuc ? { ruc: selectedRuc } : {}) };
  };

  const handleDownloadLegacyBatch = async () => {
    const controller = new AbortController();
    startBatchDownload('legacyBatch', controller);
    try {
      const params = legacyParams();

      // Estimado rápido (solo lookups en memoria, sin tocar R2/Drive) para poder
      // mostrar % real. Es aproximado: el zip comprime, así que el peso real bajará algo.
      let totalBytesEstimado = 0;
      try {
        const { data: estimate } = await apiClient.get('/api/reportes/legacy-batch-size', { params, signal: controller.signal });
        totalBytesEstimado = estimate.totalBytes ?? 0;
        setBatchDownloadTotalBytes('legacyBatch', totalBytesEstimado);
      } catch (err) {
        if (axios.isCancel(err)) throw err;
        // si falla el estimado seguimos igual, solo sin %
      }

      const response = await apiClient.get('/api/reportes/legacy-batch', {
        params,
        responseType: 'blob',
        signal: controller.signal,
        onDownloadProgress: (e) => setBatchDownloadBytes('legacyBatch', e.loaded),
      });
      // El zip comprime: sin esto la barra quedaría cerca del 90 % aunque ya terminó.
      if (totalBytesEstimado > 0) setBatchDownloadBytes('legacyBatch', totalBytesEstimado);
      triggerDownload(response.data, `historial-${dateFrom}-a-${dateTo}.zip`);
      finishBatchDownload('legacyBatch', 'done');
    } catch (err) {
      if (axios.isCancel(err)) finishBatchDownload('legacyBatch', 'cancelled');
      else finishBatchDownload('legacyBatch', 'error', 'No hay archivos del historial anterior en ese rango de fechas');
    }
  };

  /**
   * Igual que el historial anterior, pero contra /legacy-batch-avanzado: los pedidos/guías
   * "ambiguos" (varias copias en Drive con el mismo nombre) se rescatan leyendo su
   * contenido con OCR. Mucho más lento — solo disponible localmente.
   */
  const handleDownloadLegacyBatchAvanzado = async () => {
    const controller = new AbortController();
    startBatchDownload('legacyBatchAvanzado', controller);
    try {
      const response = await apiClient.get('/api/reportes/legacy-batch-avanzado', {
        params: legacyParams(),
        responseType: 'blob',
        signal: controller.signal,
        onDownloadProgress: (e) => setBatchDownloadBytes('legacyBatchAvanzado', e.loaded),
      });
      triggerDownload(response.data, `historial-avanzado-${dateFrom}-a-${dateTo}.zip`);
      toast.success('Descarga avanzada completa — revisa _rescatados_por_ocr.txt y _errores.txt dentro del zip', { duration: 8000 });
      finishBatchDownload('legacyBatchAvanzado', 'done');
    } catch (err) {
      if (axios.isCancel(err)) finishBatchDownload('legacyBatchAvanzado', 'cancelled');
      else finishBatchDownload('legacyBatchAvanzado', 'error', 'No se pudo completar la descarga avanzada');
    }
  };

  const spinner = <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />;

  return (
    <div className="space-y-4">
      {isAdmin && (
        <div className="space-y-1.5">
          <Label htmlFor="batch-empresa">Empresa</Label>
          <EmpresaCombobox
            id="batch-empresa"
            usuarios={usuarios}
            value={selectedRuc ? { ruc: selectedRuc, nombre: selectedNombre || selectedRuc } : null}
            onChange={(e) => {
              setSelectedRuc(e?.ruc ?? '');
              setSelectedNombre(e?.nombre ?? '');
            }}
            placeholder="Buscar por nombre o RUC (vacío = todas)"
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="batch-desde">Fecha desde</Label>
          <Input id="batch-desde" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="batch-hasta">Fecha hasta</Label>
          <Input id="batch-hasta" type="date" value={dateTo} error={rangeInvalid} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </div>
      {rangeInvalid && (
        <p role="alert" className="text-sm text-destructive">
          La fecha «desde» no puede ser posterior a «hasta».
        </p>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Qué archivos incluir</legend>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={allSelected}
            onClick={() => setSelectedTypes(allSelected ? [] : ALL_FILE_TYPES.map((t) => t.tipo))}
            className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              allSelected ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border bg-muted text-muted-foreground hover:bg-accent'
            }`}
          >
            Todos
          </button>
          {ALL_FILE_TYPES.map(({ tipo, label }) => {
            const isSelected = selectedTypes.includes(tipo);
            return (
              <button
                key={tipo}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleType(tipo)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? `${badgeVariantClasses[fileTypeVariant[tipo]]} border-transparent`
                    : 'border-border bg-muted text-muted-foreground hover:bg-accent'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label
        htmlFor="includeLegacy"
        className={cn(
          'flex items-start gap-3 rounded-xl border border-warning/25 bg-warning/10 p-3.5',
          HISTORIAL_ANTERIOR_DISPONIBLE ? 'cursor-pointer' : 'cursor-not-allowed opacity-60',
        )}
      >
        <input
          type="checkbox"
          id="includeLegacy"
          checked={HISTORIAL_ANTERIOR_DISPONIBLE && includeLegacy}
          disabled={!HISTORIAL_ANTERIOR_DISPONIBLE}
          onChange={(e) => setIncludeLegacy(e.target.checked)}
          className="mt-0.5 h-4 w-4 cursor-pointer accent-warning disabled:cursor-not-allowed"
        />
        <span>
          <span className="block text-sm font-semibold text-warning-strong">Incluir el historial anterior (2024 y 2025)</span>
          <span className="block text-xs text-warning-strong/90">
            {HISTORIAL_ANTERIOR_DISPONIBLE
              ? 'Tarda más: esos archivos se buscan uno por uno en el sistema antiguo.'
              : 'No disponible por ahora: se habilita cuando esos registros estén revisados. Por el momento solo hay documentos de 2026.'}
          </span>
        </span>
      </label>

      <p className="text-sm text-muted-foreground" role="status">
        {!dateFrom || !dateTo
          ? 'Elige las dos fechas para poder descargar.'
          : rangeInvalid
            ? 'Corrige el rango de fechas para poder descargar.'
            : selectedTypes.length === 0
              ? 'Elige al menos un tipo de archivo.'
              : 'Se descarga un solo .zip, organizado por carpetas. El avance se ve en la bandeja de descargas, abajo a la izquierda.'}
      </p>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        {includeLegacy && advancedBatchAvailable && (
          <Button
            variant="outline"
            disabled={!canDownload || legacyBatchAvanzadoDownload.downloading}
            onClick={handleDownloadLegacyBatchAvanzado}
            className="border-violet/60 text-violet hover:bg-violet/8"
            title="Rescata por OCR los pedidos/guías ambiguos (varias copias con el mismo nombre). Solo local, mucho más lento."
          >
            {legacyBatchAvanzadoDownload.downloading ? spinner : <Download className="h-4 w-4" />}
            {legacyBatchAvanzadoDownload.downloading ? 'Descargando...' : 'Descarga de lote avanzado (.zip)'}
          </Button>
        )}
        {includeLegacy && (
          <Button variant="warning" disabled={!canDownload || legacyBatchDownload.downloading} onClick={handleDownloadLegacyBatch}>
            {legacyBatchDownload.downloading ? spinner : <Download className="h-4 w-4" />}
            {legacyBatchDownload.downloading ? 'Descargando...' : 'Historial anterior (.zip)'}
          </Button>
        )}
        <Button onClick={handleDownloadRange} disabled={!canDownload || rangeDownload.downloading}>
          {rangeDownload.downloading ? spinner : <Download className="h-4 w-4" />}
          {rangeDownload.downloading ? 'Descargando...' : 'Descargar .zip'}
        </Button>
      </div>
    </div>
  );
}

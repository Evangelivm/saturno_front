'use client';

import { useState, useRef, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/api-client';
import { generateComprobanteFileName } from '@/lib/generate-comprobante-filename';
import { cn } from '@/lib/utils';
import { formatDateOnly } from '@/lib/dates';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Sheet } from '@/components/ui/sheet';
import { Skeleton, SkeletonRows } from '@/components/ui/skeleton';
import { PageContainer, PageHeader } from '@/components/layout/page';
import { AlertTriangle, Plus, FileText, ChevronRight, Download, RotateCcw, Search, ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { useComprobantesTour } from '@/hooks/use-comprobantes-tour';
import { useRegisterTour } from '@/hooks/use-register-tour';
import { useComprobantes } from '@/hooks/use-comprobantes';
import { useMediaQuery } from '@/hooks/use-media-query';
import { LegacyRow } from '@/components/comprobantes/legacy-row';
import { ComprobanteDetalle, type PagoFormValues } from '@/components/comprobantes/comprobante-detalle';
import { PasosBarras } from '@/components/comprobantes/pasos-barras';
import { getPasos, getSiguiente, TIPO_COMPROBANTE } from '@/components/comprobantes/pasos';
import { Badge } from '@/components/ui/badge';
import { PAGO_FILTERS, formatCurrency, type Comprobante, type FileTipo } from '@/components/comprobantes/types';

// ─────────────────────────────────────────────────────────────────────────────
// Page component
// ─────────────────────────────────────────────────────────────────────────────
export default function ComprobantesPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const router = useRouter();
  // El detalle se acopla a la derecha solo si sobra ancho; si no, se abre como ventana lateral.
  const docked = useMediaQuery('(min-width: 1536px)');
  const { startTour } = useComprobantesTour();
  useRegisterTour(startTour);

  // datos del listado (sistema actual + historial anterior), filtros y orden
  const {
    comprobantes, setComprobantes, loading, loadError, page, setPage, totalPages, stats,
    legacyRecords, loadingLegacy, legacyPage, setLegacyPage, legacyTotalPages,
    searchTerm, setSearchTerm, debouncedSearch, sortBy, setSortBy, sortOrder, setSortOrder, handleSort,
    pagoFilter, setPagoFilter,
    usuarios,
    initialLoadDone, refetch,
  } = useComprobantes(isAdmin);

  // UI
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedLegacyId, setExpandedLegacyId] = useState<number | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [revalidatingId, setRevalidatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [validatingContabilidadId, setValidatingContabilidadId] = useState<string | null>(null);
  // confirmación de borrado: `deleteTarget` se conserva mientras el diálogo
  // anima su salida, para que el texto no parpadee.
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; codigo: string } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Atajo Ctrl K (⌘ K en Mac): lleva el cursor al buscador desde cualquier punto de la página.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const pendingUploadRef = useRef<{ comprobanteId: string; tipo: string } | null>(null);

  // ruc → empresa name lookup (admin)
  const usuariosMap = useMemo(
    () => Object.fromEntries(usuarios.map(u => [u.ruc, u.nombreEmpresa ?? u.ruc])),
    [usuarios],
  );

  // Columnas de la lista (sistema actual) y de la tabla del historial anterior
  const listCols = isAdmin
    ? 'md:grid-cols-[minmax(160px,1.3fr)_minmax(110px,1fr)_100px_minmax(120px,0.9fr)_minmax(150px,1.2fr)_16px]'
    : 'md:grid-cols-[minmax(170px,1.3fr)_100px_minmax(130px,0.9fr)_minmax(170px,1.3fr)_16px]';
  const gridCols = isAdmin
    ? 'md:grid-cols-[2fr_1.5fr_1fr_1fr_1fr_1fr_auto]'
    : 'md:grid-cols-[2.5fr_1fr_1fr_1fr_1fr_auto]';

  const SortHeader = ({ column, label }: { column: string; label: string }) => {
    const active = sortBy === column;
    const Icon = active ? (sortOrder === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
    return (
      <button
        type="button"
        onClick={() => handleSort(column)}
        className={`flex items-center gap-1 text-xs font-semibold uppercase tracking-wide transition-colors cursor-pointer ${active ? 'text-brand' : 'text-muted-foreground hover:text-foreground'}`}
      >
        {label}
        <Icon className={`h-3 w-3 ${active ? '' : 'opacity-40'}`} />
      </button>
    );
  };

  // ── Upload / download handlers ─────────────────────────────────────────────
  const triggerUpload = (comprobanteId: string, tipo: string) => {
    pendingUploadRef.current = { comprobanteId, tipo };
    fileInputRef.current?.click();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const pending = pendingUploadRef.current;
    if (!file || !pending) return;

    const comprobante = comprobantes.find((c) => c.id === pending.comprobanteId);
    if (!comprobante) return;

    setUploadingKey(`${pending.comprobanteId}-${pending.tipo}`);

    const newFileName = generateComprobanteFileName({
      ruc: comprobante.numRuc,
      serie: comprobante.numeroSerie,
      numero: comprobante.numero,
      fechaEmision: formatDateOnly(comprobante.fechaEmision),
      codigoAlfanumerico: comprobante.codigoAlfanumerico,
      tipo: pending.tipo as 'factura' | 'xml' | 'guia' | 'ordenCompra',
      originalName: file.name,
    });
    const renamedFile = new File([file], newFileName, { type: file.type });

    const formData = new FormData();
    formData.append('file', renamedFile);
    formData.append('tipoArchivo', pending.tipo);

    try {
      // axios (empaquetado por Next.js/Webpack en este proyecto) termina serializando
      // el FormData como JSON en vez de mandarlo como multipart. fetch() nativo nunca
      // pasa por esa lógica: maneja el FormData directo, con el boundary correcto.
      const res = await fetch(`${apiClient.defaults.baseURL}/api/comprobantes/${pending.comprobanteId}/upload`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || `Error ${res.status}`);

      const { fileId, fileName } = body.data;

      setComprobantes(prev => prev.map(c => {
        if (c.id !== pending.comprobanteId) return c;
        const updated = { ...c };
        if (pending.tipo === 'factura')     { updated.facturaFileId = fileId;     updated.facturaFileName = fileName; }
        else if (pending.tipo === 'xml')    { updated.xmlFileId = fileId;         updated.xmlFileName = fileName; }
        else if (pending.tipo === 'guia')   { updated.guiaFileId = fileId;        updated.guiaFileName = fileName; }
        else                               { updated.ordenCompraFileId = fileId;  updated.ordenCompraFileName = fileName; }
        return updated;
      }));

      toast.success('Archivo cargado correctamente');
    } catch (error: any) {
      toast.error(error.message || 'Error al subir archivo');
    } finally {
      setUploadingKey(null);
      pendingUploadRef.current = null;
      e.target.value = '';
    }
  };

  const handleRevalidate = async (comprobanteId: string) => {
    setRevalidatingId(comprobanteId);
    try {
      const response = await apiClient.put(`/api/comprobantes/${comprobanteId}/revalidar`);
      const { success, message, data } = response.data;

      setComprobantes(prev => prev.map(c => {
        if (c.id !== comprobanteId) return c;
        return { ...c, sunatSuccess: success, sunatMessage: message, sunatEstadoCp: data?.estadoCp ? parseInt(data.estadoCp, 10) : null };
      }));

      toast.success(success ? 'Revalidación exitosa' : 'Revalidación completada con observaciones');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al revalidar comprobante');
    } finally {
      setRevalidatingId(null);
    }
  };

  const requestDelete = (id: string, codigo: string) => {
    setDeleteTarget({ id, codigo });
    setDeleteOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await apiClient.delete(`/api/comprobantes/${deleteTarget.id}`);
      toast.success('Comprobante eliminado');
      setDeleteOpen(false);
      setSelectedId(null);
      refetch();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al eliminar comprobante');
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleContabilidad = async (comprobanteId: string) => {
    setValidatingContabilidadId(comprobanteId);
    try {
      const response = await apiClient.put(`/api/comprobantes/${comprobanteId}/contabilidad`);
      const { contabilidadValidado, contabilidadValidadoAt } = response.data;

      setComprobantes(prev => prev.map(c =>
        c.id === comprobanteId ? { ...c, contabilidadValidado, contabilidadValidadoAt } : c
      ));

      toast.success(contabilidadValidado ? 'Marcado como validado por Contabilidad' : 'Validación de Contabilidad removida');
    } catch {
      toast.error('Error al actualizar la validación de Contabilidad');
    } finally {
      setValidatingContabilidadId(null);
    }
  };

  /** Guarda el pago de un comprobante. Devuelve true si se guardó (el panel cierra su formulario). */
  const handleSavePago = async (comprobanteId: string, values: PagoFormValues): Promise<boolean> => {
    const importe = parseFloat(values.importe);
    if (!values.medioPago.trim()) { toast.error('Indica el medio de pago'); return false; }
    if (!values.fechaPago) { toast.error('Indica la fecha de pago'); return false; }
    if (!(importe > 0)) { toast.error('El importe debe ser mayor a 0'); return false; }

    try {
      const { data } = await apiClient.put(`/api/comprobantes/${comprobanteId}/pago`, {
        medioPago: values.medioPago.trim(),
        fechaPago: values.fechaPago,
        numeroOperacion: values.numeroOperacion.trim() || null,
        importe,
      });
      setComprobantes(prev => prev.map(c => c.id === comprobanteId ? { ...c, ...data } : c));
      toast.success('Pago confirmado');
      // Si hay filtro pagado/pendiente, el registro puede haber cambiado de grupo
      if (pagoFilter) refetch();
      return true;
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al confirmar el pago');
      return false;
    }
  };

  const triggerDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const handleDownloadFile = async (comprobanteId: string, tipo: string, fileName: string) => {
    setDownloadingKey(`${comprobanteId}-${tipo}`);
    try {
      const response = await apiClient.get(`/api/comprobantes/${comprobanteId}/download/${tipo}`, { responseType: 'blob' });
      triggerDownload(response.data, fileName);
    } catch { toast.error('Error al descargar archivo'); }
    finally { setDownloadingKey(null); }
  };

  const handlePreviewFile = (comprobanteId: string, tipo: string) => {
    window.open(`${apiClient.defaults.baseURL}/api/comprobantes/${comprobanteId}/download/${tipo}?inline=true`, '_blank');
  };

  const handleDownloadAll = async (comprobanteId: string, codigoAlfanumerico: string) => {
    setDownloadingKey(`${comprobanteId}-all`);
    try {
      const response = await apiClient.get(`/api/comprobantes/${comprobanteId}/download-all`, { responseType: 'blob' });
      triggerDownload(response.data, `comprobante-${codigoAlfanumerico}.zip`);
    } catch { toast.error('Error al descargar archivos'); }
    finally { setDownloadingKey(null); }
  };

  // ── Initial loading state (solo la primera vez) ────────────────────────────
  if (loading && !initialLoadDone.current) {
    return (
      <PageContainer size="xl" className="space-y-4 sm:space-y-6" aria-busy="true">
        <PageHeader title="Comprobantes" description="Cargando comprobantes…" />
        <Skeleton className="h-11 w-full max-w-md" />
        <Card><SkeletonRows rows={7} /></Card>
      </PageContainer>
    );
  }

  const hasContent = comprobantes.length > 0 || !!debouncedSearch || legacyRecords.length > 0 || loadingLegacy || !!pagoFilter;
  const selected = comprobantes.find((c) => c.id === selectedId) ?? null;
  const empresaDe = (c: Comprobante) => (c.user?.ruc ? (usuariosMap[c.user.ruc] ?? c.user.ruc) : '—');

  const RAIL = { error: 'border-l-destructive', falta: 'border-l-warning', ok: 'border-l-success', neutral: 'border-l-transparent' } as const;
  const TEXTO = { error: 'text-destructive', falta: 'text-warning-strong', ok: 'text-success', neutral: 'text-muted-foreground' } as const;

  const detalle = selected && (
    <ComprobanteDetalle
      key={selected.id}
      c={selected}
      isAdmin={isAdmin}
      empresaNombre={isAdmin ? empresaDe(selected) : undefined}
      uploadingKey={uploadingKey}
      downloadingKey={downloadingKey}
      revalidating={revalidatingId === selected.id}
      deleting={deletingId === selected.id}
      togglingContabilidad={validatingContabilidadId === selected.id}
      onClose={() => setSelectedId(null)}
      onRevalidate={() => handleRevalidate(selected.id)}
      onDelete={() => requestDelete(selected.id, selected.codigoAlfanumerico)}
      onUpload={(tipo: FileTipo) => triggerUpload(selected.id, tipo)}
      onPreview={(tipo: FileTipo) => handlePreviewFile(selected.id, tipo)}
      onDownload={(tipo: FileTipo, name: string) => handleDownloadFile(selected.id, tipo, name)}
      onDownloadAll={() => handleDownloadAll(selected.id, selected.codigoAlfanumerico)}
      onSavePago={(values) => handleSavePago(selected.id, values)}
      onToggleContabilidad={() => handleToggleContabilidad(selected.id)}
    />
  );

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className={docked && selected ? 'flex items-start' : undefined}>
      <div className="min-w-0 flex-1">
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleUpload} />
        <PageContainer size="xl" className="space-y-4 sm:space-y-5 pb-24 sm:pb-8">

          {/* ── Encabezado ── */}
          <PageHeader
            id="tour-header"
            title="Comprobantes"
            description={
              <span id="tour-stats">
                <span className="font-medium text-foreground">{stats.total}</span> comprobantes ·{' '}
                <span className="text-success">{stats.validados} validados por SUNAT</span>
                {stats.rechazados > 0 && <> · <span className="font-medium text-destructive">{stats.rechazados} rechazados</span></>}
                {stats.pendientes > 0 && <> · <span className="text-warning-strong">{stats.pendientes} sin validar</span></>}
              </span>
            }
            actions={
              <>
                <Button id="tour-btn-lote" onClick={() => router.push('/reportes')} variant="outline" size="sm" className="text-xs sm:text-sm">
                  <Download className="h-4 w-4" />
                  <span>Reportes y descargas</span>
                </Button>
                <Button id="tour-btn-nuevo" onClick={() => router.push('/comprobantes/nuevo')} size="sm" className="text-xs sm:text-sm">
                  <Plus className="h-4 w-4" />
                  <span>Nuevo comprobante</span>
                </Button>
              </>
            }
          />

          {/* ── Pestañas (pago) ── */}
          <div className="flex flex-wrap items-center gap-x-1 border-b border-border">
            <div role="tablist" aria-label="Filtrar por pago" className="flex flex-wrap gap-1">
              {PAGO_FILTERS.map((f) => {
                const on = pagoFilter === f.value;
                return (
                  <button
                    key={f.value || 'todos'}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => { setPagoFilter(f.value); setPage(1); }}
                    className={cn(
                      '-mb-px h-11 cursor-pointer border-b-2 px-3.5 text-sm transition-colors',
                      on ? 'border-primary font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
            {legacyRecords.length > 0 && (
              <a
                href="#historial-anterior"
                className="ml-auto rounded text-xs font-medium text-warning-strong underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Ver historial anterior ↓
              </a>
            )}
          </div>

          {/* ── Búsqueda y orden ── */}
          <div id="tour-search" className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[240px] flex-1 sm:max-w-md">
              {loading && initialLoadDone.current ? (
                <div className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 border-2 border-brand border-t-transparent rounded-full animate-spin pointer-events-none" />
              ) : (
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              )}
              <Input
                ref={searchRef}
                type="search"
                aria-label="Buscar comprobantes"
                aria-keyshortcuts="Control+K"
                placeholder="Buscar por serie, RUC, código o estado..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-16"
              />
              {!searchTerm && (
                <kbd
                  aria-hidden
                  className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground sm:block"
                >
                  Ctrl K
                </kbd>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="sort-by" className="text-xs font-medium text-muted-foreground">Ordenar</label>
              <Select
                id="sort-by"
                value={sortBy ?? ''}
                onChange={(e) => { setSortBy(e.target.value || null); setSortOrder('asc'); setPage(1); setLegacyPage(1); }}
                className="h-10 w-44"
              >
                <option value="">Por defecto</option>
                <option value="fecha">Fecha</option>
                <option value="numero">Comprobante</option>
                {isAdmin && <option value="empresa">Empresa</option>}
                <option value="estado">Estado</option>
                <option value="monto">Monto</option>
              </Select>
              <Button
                variant="outline"
                size="icon"
                disabled={!sortBy}
                onClick={() => { setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc')); setPage(1); setLegacyPage(1); }}
                aria-label={sortOrder === 'asc' ? 'Orden ascendente, cambiar a descendente' : 'Orden descendente, cambiar a ascendente'}
              >
                {sortOrder === 'asc' ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          {/* ── Lista ── */}
          {loadError && comprobantes.length === 0 ? (
            <Card role="alert">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <AlertTriangle className="h-12 w-12 text-destructive mb-4" />
                <h3 className="text-lg font-semibold mb-2">No se pudieron cargar los comprobantes</h3>
                <p className="text-muted-foreground mb-4">Revisa tu conexión e inténtalo de nuevo.</p>
                <Button onClick={() => refetch()} disabled={loading}>
                  <RotateCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                  {loading ? 'Reintentando...' : 'Reintentar'}
                </Button>
              </CardContent>
            </Card>
          ) : !hasContent ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FileText className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No hay comprobantes registrados</h3>
                <p className="text-muted-foreground mb-4">Comienza validando tu primer comprobante con SUNAT</p>
                <Button onClick={() => router.push('/comprobantes/nuevo')}>
                  <Plus className="h-4 w-4 mr-2" />
                  Crear comprobante
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card id="tour-table" className="overflow-hidden">
              {/* Cabecera (escritorio) */}
              <div className={`hidden md:grid ${listCols} items-center gap-3 border-b bg-muted/40 py-3 pl-[19px] pr-4 text-xs font-semibold text-muted-foreground`}>
                <span>Comprobante</span>
                {isAdmin && <span>Empresa</span>}
                <span className="text-right">Monto</span>
                <span>Documentos</span>
                <span>Qué toca hacer</span>
                <span />
              </div>

              {comprobantes.length === 0 ? (
                (!loadingLegacy && legacyRecords.length === 0) ? (
                  <div className="flex flex-col items-center justify-center py-10">
                    <Search className="h-8 w-8 text-muted-foreground mb-2 opacity-40" />
                    <p className="text-sm text-muted-foreground">
                      {debouncedSearch ? 'No se encontraron resultados' : 'No hay comprobantes en esta pestaña'}
                    </p>
                    {debouncedSearch && <p className="text-xs text-muted-foreground">Prueba con otros términos de búsqueda</p>}
                  </div>
                ) : null
              ) : (
                comprobantes.map((c) => {
                  const pasos = getPasos(c);
                  const sig = getSiguiente(c);
                  const isSel = selectedId === c.id;
                  const serie = `${c.numeroSerie}-${c.numero}`;
                  const empresa = empresaDe(c);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(isSel ? null : c.id)}
                      aria-pressed={isSel}
                      aria-label={`Ver detalle de ${serie}`}
                      className={cn(
                        'block w-full border-b border-l-[3px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                        RAIL[sig.tono],
                        isSel ? 'bg-secondary/60' : 'hover:bg-muted/40',
                      )}
                    >
                      {/* Escritorio */}
                      <div className={`hidden md:grid ${listCols} items-center gap-3 py-3 pl-4 pr-4`}>
                        <div className="min-w-0">
                          <p className="truncate font-mono text-sm font-medium">{serie}</p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">{formatDateOnly(c.fechaEmision, '—')} · {TIPO_COMPROBANTE(c)}</p>
                        </div>
                        {isAdmin && <span className="truncate text-sm text-muted-foreground" title={empresa}>{empresa}</span>}
                        <span className="text-right font-mono text-[13px] tabular-nums">{formatCurrency(c.monto)}</span>
                        <PasosBarras pasos={pasos} />
                        <span className={cn('text-sm font-medium', TEXTO[sig.tono])}>{sig.corto}</span>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                      </div>
                      {/* Móvil */}
                      <div className="space-y-2 py-3 pl-4 pr-4 md:hidden">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-mono text-sm font-medium">{serie}</p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {formatDateOnly(c.fechaEmision, '—')} · {TIPO_COMPROBANTE(c)}{isAdmin && empresa !== '—' ? ` · ${empresa}` : ''}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-[13px] tabular-nums">{formatCurrency(c.monto)}</span>
                        </div>
                        <div className="flex items-end justify-between gap-3">
                          <PasosBarras pasos={pasos} />
                          <span className={cn('text-right text-sm font-medium', TEXTO[sig.tono])}>{sig.corto}</span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}

              {/* Paginación – sistema actual */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-2.5 border-t bg-muted/20">
                  <span className="text-xs text-muted-foreground">Página {page} de {totalPages} · {stats.total} registros</span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(p => p - 1)} disabled={page <= 1 || loading}>Anterior</Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages || loading}>Siguiente</Button>
                  </div>
                </div>
              )}

              {/* ── Historial del sistema anterior ── */}
              {(loadingLegacy || legacyRecords.length > 0) && (
                <div id="historial-anterior" className="scroll-mt-20 px-4 py-2.5 bg-warning/8 border-t border-warning/25 flex items-center gap-2">
                  <span className="text-xs font-bold text-warning-strong uppercase tracking-wide">Historial Sistema Anterior</span>
                  <Badge variant="warning" className="rounded px-1.5 font-bold">Solo lectura</Badge>
                </div>
              )}

              {!loadingLegacy && legacyRecords.length > 0 && (
                <div className={`hidden md:grid ${gridCols} items-center gap-3 px-4 py-3 border-b bg-muted/40`}>
                  <SortHeader column="numero" label="Comprobante" />
                  {isAdmin && <SortHeader column="empresa" label="Empresa" />}
                  <SortHeader column="estado" label="Estado" />
                  <SortHeader column="monto" label="Monto" />
                  <SortHeader column="fecha" label="Fecha" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Archivos</span>
                  <span className="w-5" />
                </div>
              )}

              {loadingLegacy && (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-warning" />
                </div>
              )}

              {!loadingLegacy && legacyRecords.map((rec) => (
                <LegacyRow
                  key={rec.id}
                  rec={rec}
                  expanded={expandedLegacyId === rec.id}
                  onToggle={() => setExpandedLegacyId(expandedLegacyId === rec.id ? null : rec.id)}
                  isAdmin={isAdmin}
                  gridCols={gridCols}
                />
              ))}

              {/* Paginación – historial */}
              {legacyTotalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-2.5 border-t bg-warning/8">
                  <span className="text-xs text-warning-strong">Historial · Página {legacyPage} de {legacyTotalPages}</span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setLegacyPage(p => p - 1)} disabled={legacyPage <= 1 || loadingLegacy}>Anterior</Button>
                    <Button variant="outline" size="sm" onClick={() => setLegacyPage(p => p + 1)} disabled={legacyPage >= legacyTotalPages || loadingLegacy}>Siguiente</Button>
                  </div>
                </div>
              )}
            </Card>
          )}

          {hasContent && comprobantes.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Las barras son los 5 pasos de cada comprobante: SUNAT, factura, XML, guía y orden de compra. Verde: listo. Ámbar: falta. Rojo: rechazado.
            </p>
          )}
        </PageContainer>
      </div>

      {/* Detalle: acoplado a la derecha en pantallas muy anchas, ventana lateral en el resto */}
      {docked && selected && (
        <aside aria-label="Detalle del comprobante" className="sticky top-0 h-screen w-[420px] shrink-0 overflow-y-auto border-l border-border bg-card p-6 pb-24">
          {detalle}
        </aside>
      )}
      {!docked && (
        <Sheet open={!!selected} onClose={() => setSelectedId(null)} title="Detalle del comprobante" bare>
          {detalle}
        </Sheet>
      )}

      <ConfirmDialog
        open={deleteOpen}
        destructive
        loading={deletingId !== null}
        title="¿Eliminar comprobante?"
        description={`Se eliminará el comprobante ${deleteTarget?.codigo ?? ''}. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import apiClient from '@/lib/api-client';
import type { Comprobante, LegacyRecord, PagoFilter } from '@/components/comprobantes/types';

const PAGE_SIZE = '30';
const isCanceled = (e: unknown) => axios.isCancel(e);

export interface Usuario {
  ruc: string;
  nombreEmpresa?: string | null;
}

/**
 * Datos del listado de comprobantes: página actual + historial del sistema anterior,
 * con búsqueda (debounce), orden, filtro de pago y paginación. Cancela la petición
 * anterior al lanzar una nueva.
 */
export function useComprobantes(isAdmin: boolean) {
  const initialLoadDone = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const abortLegacyRef = useRef<AbortController | null>(null);

  // sistema actual
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({ total: 0, validados: 0, rechazados: 0, pendientes: 0 });

  // historial anterior
  const [legacyRecords, setLegacyRecords] = useState<LegacyRecord[]>([]);
  const [loadingLegacy, setLoadingLegacy] = useState(true);
  const [legacyPage, setLegacyPage] = useState(1);
  const [legacyTotalPages, setLegacyTotalPages] = useState(1);

  // filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [pagoFilter, setPagoFilter] = useState<PagoFilter>('');

  // auxiliares
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);

  const fetchComprobantes = useCallback(async (pageNum: number, search: string) => {
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setLoading(true);
    setLoadError(false);
    try {
      const params: Record<string, string> = { page: String(pageNum), limit: PAGE_SIZE };
      if (search) params.search = search;
      if (pagoFilter) params.pago = pagoFilter;
      if (sortBy) { params.sortBy = sortBy; params.sortOrder = sortOrder; }
      const response = await apiClient.get('/api/comprobantes', { params, signal: abortRef.current.signal });
      const { data, totalPages: tp, stats: s } = response.data;
      setComprobantes(data);
      setTotalPages(tp);
      setStats(s);
      initialLoadDone.current = true;
    } catch (error) {
      if (isCanceled(error)) return;
      setLoadError(true);
      toast.error('Error al cargar comprobantes');
      console.error('Error fetching comprobantes:', error);
    } finally {
      setLoading(false);
    }
  }, [pagoFilter, sortBy, sortOrder]);

  const fetchLegacyRecords = useCallback(async (pageNum: number, search?: string) => {
    abortLegacyRef.current?.abort();
    abortLegacyRef.current = new AbortController();
    setLoadingLegacy(true);
    try {
      const params: Record<string, string> = { page: String(pageNum), limit: PAGE_SIZE };
      if (search) params.search = search;
      if (sortBy) { params.sortBy = sortBy; params.sortOrder = sortOrder; }
      const response = await apiClient.get('/api/historial-legacy', { params, signal: abortLegacyRef.current.signal });
      const { data, totalPages: tp } = response.data;
      setLegacyRecords(data);
      setLegacyTotalPages(tp);
    } catch (error) {
      if (isCanceled(error)) return;
      // silencioso: si la segunda BD no está disponible no interrumpe la página
    } finally {
      setLoadingLegacy(false);
    }
  }, [sortBy, sortOrder]);

  /** Ciclo de orden por columna: asc → desc → sin orden. */
  const handleSort = (column: string) => {
    if (sortBy !== column) {
      setSortBy(column);
      setSortOrder('asc');
    } else if (sortOrder === 'asc') {
      setSortOrder('desc');
    } else {
      setSortBy(null);
      setSortOrder('desc');
    }
    setPage(1);
    setLegacyPage(1);
  };

  useEffect(() => { fetchLegacyRecords(legacyPage, debouncedSearch); }, [fetchLegacyRecords, legacyPage, debouncedSearch]);

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(searchTerm); setPage(1); setLegacyPage(1); }, 200);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => { fetchComprobantes(page, debouncedSearch); }, [fetchComprobantes, page, debouncedSearch]);

  useEffect(() => {
    if (!isAdmin) return;
    apiClient.get('/api/auth/users').then((res) => setUsuarios(res.data)).catch(() => {});
  }, [isAdmin]);

  return {
    // sistema actual
    comprobantes, setComprobantes, loading, loadError, page, setPage, totalPages, stats,
    // historial anterior
    legacyRecords, loadingLegacy, legacyPage, setLegacyPage, legacyTotalPages,
    // filtros
    searchTerm, setSearchTerm, debouncedSearch, sortBy, setSortBy, sortOrder, setSortOrder, handleSort,
    pagoFilter, setPagoFilter,
    // auxiliares
    usuarios,
    initialLoadDone,
    /** Vuelve a pedir la página actual con los filtros vigentes. */
    refetch: () => fetchComprobantes(page, debouncedSearch),
  };
}

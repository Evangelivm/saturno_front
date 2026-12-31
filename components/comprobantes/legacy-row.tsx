'use client';

import { ChevronDown, Download, FileText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Collapsible } from '@/components/ui/collapsible';
import { EstadoBadge } from './status-badges';
import { COD_COMP_MAP, formatLegacyMonto, getLegacyEstado, type LegacyRecord } from './types';

interface LegacyRowProps {
  rec: LegacyRecord;
  expanded: boolean;
  onToggle: () => void;
  isAdmin: boolean;
  /** Clases de columnas del grid compartido con la tabla principal. */
  gridCols: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/** Fila (solo lectura) de un registro del sistema anterior. */
export function LegacyRow({ rec, expanded, onToggle, isAdmin, gridCols }: LegacyRowProps) {
  const estado = getLegacyEstado(rec.estadoCp);
  const monto = formatLegacyMonto(rec.monto, rec.moneda);
  const archivos = [
    rec.factdoc && { label: 'Factura', nombre: rec.factdoc, tipo: 'factura' },
    rec.xmldoc && { label: 'XML', nombre: rec.xmldoc, tipo: 'xml' },
    rec.guiadoc && { label: 'Guía', nombre: rec.guiadoc, tipo: 'guia' },
    rec.pedidodoc && { label: 'Orden de Compra', nombre: rec.pedidodoc, tipo: 'pedido' },
  ].filter(Boolean) as { label: string; nombre: string; tipo: string }[];

  const detailsId = `detalle-legacy-${rec.id}`;
  const details: { label: string; value: string | null }[] = [
    { label: 'RUC', value: rec.numRuc },
    { label: 'Empresa', value: rec.nombre_empresa },
    { label: 'Tipo Comp.', value: rec.codComp ? (COD_COMP_MAP[rec.codComp] ?? rec.codComp) : null },
    { label: 'Fecha Emisión', value: rec.fechaEmision },
    { label: 'Fecha Vencimiento', value: rec.fecha_vencimiento },
    { label: 'Monto', value: monto !== '—' ? monto : null },
    { label: 'Estado CP', value: estado?.label ?? null },
    { label: 'Estado Contabilidad', value: rec.estado_contabilidad },
    { label: 'Estado Tesorería', value: rec.estado_tesoreria },
    { label: 'Tipo Facturación', value: rec.tipo_facturacion },
    { label: 'N° Orden de Compra', value: rec.numero_orden_compra },
    { label: 'Fecha Pago Tesorería', value: rec.fecha_pago_tesoreria },
    { label: 'Ingreso al Sistema', value: rec.fecha_ingreso_sistema },
  ];

  const anterior = <Badge variant="warning" className="shrink-0 rounded px-1.5 font-bold">Anterior</Badge>;
  const chevron = (extra = '') => (
    <ChevronDown className={`h-4 w-4 text-warning transition-transform duration-200 ${extra} ${expanded ? 'rotate-180' : ''}`} />
  );

  return (
    <div className="border-b">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={detailsId}
        className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {/* Desktop */}
        <div className={`hidden md:grid ${gridCols} items-center gap-3 px-4 py-3.5 hover:bg-warning/8 transition-colors`}>
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-4 w-4 text-warning shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-medium text-sm truncate">{rec.numeroSerie}-{rec.numero}</p>
                {anterior}
              </div>
              <p className="text-xs text-muted-foreground">RUC: {rec.numRuc}</p>
            </div>
          </div>
          {isAdmin && (
            <span className="text-sm text-muted-foreground truncate" title={rec.nombre_empresa ?? ''}>
              {rec.nombre_empresa ?? '—'}
            </span>
          )}
          {estado ? <EstadoBadge estado={estado} /> : <span className="text-sm text-muted-foreground">—</span>}
          <span className="text-sm font-medium">{monto}</span>
          <span className="text-sm text-muted-foreground">{rec.fechaEmision ?? '—'}</span>
          <div className="flex gap-1 flex-wrap">
            {archivos.map((a) => (
              <Badge key={a.label} variant="warning" className="rounded px-1.5">{a.label}</Badge>
            ))}
            {archivos.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
          </div>
          {chevron()}
        </div>
        {/* Mobile */}
        <div className="flex md:hidden items-center justify-between px-4 py-3.5 hover:bg-warning/8 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="h-4 w-4 text-warning shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-medium text-sm truncate">{rec.numeroSerie}-{rec.numero}</p>
                {anterior}
              </div>
              <p className="text-xs text-muted-foreground">{rec.fechaEmision ?? '—'}</p>
            </div>
          </div>
          {chevron('shrink-0')}
        </div>
      </button>

      <Collapsible open={expanded} id={detailsId}>
        <div className="border-t bg-warning/8 px-4 py-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-xs font-semibold text-warning-strong uppercase tracking-wide mb-3">Detalles</h4>
              <div className="space-y-2">
                {details.map(({ label, value }) =>
                  value ? (
                    <div key={label} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium text-right max-w-[60%] truncate">{value}</span>
                    </div>
                  ) : null,
                )}
              </div>
              {rec.observaciones_escritas && (
                <div className="mt-3 p-3 bg-warning/15 rounded-md border border-warning/25">
                  <p className="text-xs text-warning-strong">
                    <span className="font-semibold">Observaciones:</span> {rec.observaciones_escritas}
                  </p>
                </div>
              )}
            </div>
            <div>
              <h4 className="text-xs font-semibold text-warning-strong uppercase tracking-wide mb-3">Archivos registrados</h4>
              {archivos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin archivos registrados</p>
              ) : (
                <div className="space-y-2">
                  {archivos.map((a) => (
                    <a
                      key={a.label}
                      href={`${API_URL}/api/historial-legacy/${rec.id}/file/${a.tipo}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 bg-warning/15 hover:bg-warning/25 rounded-md px-3 py-2 border border-warning/25 hover:border-warning/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Badge variant="warning" className="rounded shrink-0">{a.label}</Badge>
                      <span className="text-xs text-muted-foreground truncate flex-1">{a.nombre}</span>
                      <Download className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </Collapsible>
    </div>
  );
}

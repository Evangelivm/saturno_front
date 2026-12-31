import type { BadgeVariant } from '@/components/ui/badge';

// ─────────────────────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────────────────────
export interface Comprobante {
  id: string;
  numRuc: string;
  codComp: string;
  numeroSerie: string;
  numero: number;
  fechaEmision: string;
  monto: number | null;
  codigoAlfanumerico: string;
  sunatSuccess: boolean | null;
  sunatMessage: string | null;
  sunatEstadoCp: number | null;
  createdAt: string;
  facturaFileId: string | null;
  facturaFileName: string | null;
  xmlFileId: string | null;
  xmlFileName: string | null;
  guiaFileId: string | null;
  guiaFileName: string | null;
  ordenCompraFileId: string | null;
  ordenCompraFileName: string | null;
  contabilidadValidado: boolean;
  contabilidadValidadoAt: string | null;
  pagoMedio?: string | null;
  pagoFecha?: string | null;
  pagoNumeroOperacion?: string | null;
  pagoImporte?: number | string | null;
  pagoConfirmadoAt?: string | null;
  user?: { ruc: string };
}

export interface LegacyRecord {
  id: number;
  numRuc: string | null;
  codComp: string | null;
  numeroSerie: string | null;
  numero: string | null;
  fechaEmision: string | null;
  monto: string | null;
  moneda: string | null;
  estadoCp: string | null;
  estadoRuc: string | null;
  condDomiRuc: string | null;
  factdoc: string | null;
  xmldoc: string | null;
  guiadoc: string | null;
  pedidodoc: string | null;
  fecha_ingreso_sistema: string | null;
  fecha_vencimiento: string | null;
  fecha_pago_tesoreria: string | null;
  estado_contabilidad: string | null;
  estado_tesoreria: string | null;
  tipo_facturacion: string | null;
  numero_orden_compra: string | null;
  nombre_empresa: string | null;
  observaciones_escritas: string | null;
  source: 'legacy';
}

export type PagoFilter = '' | 'pagado' | 'pendiente';
export type FileTipo = 'factura' | 'xml' | 'guia' | 'ordenCompra';

// ─────────────────────────────────────────────────────────────────────────────
// Constantes  (códigos SUNAT: Anexo del manual v2.0)
// ─────────────────────────────────────────────────────────────────────────────
export interface EstadoInfo {
  label: string;
  variant: BadgeVariant;
}

const ESTADO_CP: Record<number, EstadoInfo> = {
  0: { label: 'No existe', variant: 'neutral' },
  1: { label: 'Aceptado', variant: 'success' },
  2: { label: 'Anulado', variant: 'warning' },
  3: { label: 'Autorizado', variant: 'brand' },
  4: { label: 'No autorizado', variant: 'destructive' },
};

export const COD_COMP_MAP: Record<string, string> = {
  '01': 'Factura',
  '03': 'Boleta de Venta',
  '04': 'Liquidación de Compra',
  '07': 'Nota de Crédito',
  '08': 'Nota de Débito',
  'R1': 'Recibo por Honorarios',
  'R7': 'Nota de Créd. Recibos',
};

export const PAGO_FILTERS: { value: PagoFilter; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'pendiente', label: 'Por pagar' },
  { value: 'pagado', label: 'Pagados' },
];

export const MEDIOS_PAGO = ['Transferencia', 'Depósito', 'Cheque', 'Efectivo', 'Yape', 'Plin'];

export const emptyPagoForm = { medioPago: '', fechaPago: '', numeroOperacion: '', importe: '' };

export const ALL_FILE_TYPES: { tipo: FileTipo; label: string }[] = [
  { tipo: 'factura', label: 'Factura' },
  { tipo: 'xml', label: 'XML' },
  { tipo: 'guia', label: 'Guía' },
  { tipo: 'ordenCompra', label: 'Orden de Compra' },
];

// ─────────────────────────────────────────────────────────────────────────────
// Helpers puros
// ─────────────────────────────────────────────────────────────────────────────
export const formatCurrency = (amount: number | null) => {
  if (amount === null) return 'N/A';
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(amount);
};

export const formatLegacyMonto = (monto: string | null, moneda: string | null) => {
  if (!monto) return '—';
  const m = moneda?.toUpperCase() ?? '';
  const symbol = m === 'USD' || m.includes('DOL') ? '$' : 'S/';
  return `${symbol} ${monto}`;
};

export const isPagado = (c: Comprobante) => !!c.pagoConfirmadoAt;

/** Estado SUNAT de un comprobante del sistema actual. */
export const getEstado = (success: boolean | null, estadoCp: number | null): EstadoInfo => {
  if (success === null) return { label: 'Sin validar', variant: 'warning' };
  if (!success) return { label: 'Rechazado', variant: 'destructive' };
  return ESTADO_CP[estadoCp ?? -1] ?? { label: 'Desconocido', variant: 'neutral' };
};

/** Estado SUNAT de un registro del historial anterior (viene como texto). */
export const getLegacyEstado = (estadoCp: string | null): EstadoInfo | null => {
  if (!estadoCp) return null;
  return ESTADO_CP[Number(estadoCp)] ?? { label: `Estado ${estadoCp}`, variant: 'neutral' };
};

export const getFiles = (c: Comprobante) => {
  const files: { label: string; tipo: FileTipo; fileId: string; fileName: string }[] = [];
  if (c.facturaFileId && c.facturaFileName) files.push({ label: 'Factura', tipo: 'factura', fileId: c.facturaFileId, fileName: c.facturaFileName });
  if (c.xmlFileId && c.xmlFileName) files.push({ label: 'XML', tipo: 'xml', fileId: c.xmlFileId, fileName: c.xmlFileName });
  if (c.guiaFileId && c.guiaFileName) files.push({ label: 'Guía', tipo: 'guia', fileId: c.guiaFileId, fileName: c.guiaFileName });
  if (c.ordenCompraFileId && c.ordenCompraFileName) files.push({ label: 'Orden de Compra', tipo: 'ordenCompra', fileId: c.ordenCompraFileId, fileName: c.ordenCompraFileName });
  return files;
};

import { formatDateOnly } from '@/lib/dates';
import {
  ALL_FILE_TYPES,
  COD_COMP_MAP,
  getEstado,
  isPagado,
  type Comprobante,
  type FileTipo,
} from './types';

/** Tono de un paso: listo, falta, rechazado o no aplica. */
export type Tono = 'ok' | 'falta' | 'error' | 'na';

export interface Paso {
  key: 'sunat' | FileTipo;
  label: string;
  tono: Tono;
  /** Palabra corta que acompaña al color (el color nunca va solo). */
  palabra: string;
  detalle: string;
  tipo?: FileTipo;
  fileName?: string | null;
}

export const PALABRA: Record<Tono, string> = {
  ok: 'Listo',
  falta: 'Falta',
  error: 'Rechazado',
  na: 'No aplica',
};

const FILE_FIELDS: Record<FileTipo, { name: keyof Comprobante; label: string }> = {
  factura: { name: 'facturaFileName', label: 'Factura' },
  xml: { name: 'xmlFileName', label: 'XML' },
  guia: { name: 'guiaFileName', label: 'Guía de remisión' },
  ordenCompra: { name: 'ordenCompraFileName', label: 'Orden de compra' },
};

/** Los 5 pasos de un comprobante: SUNAT, factura, XML, guía y orden de compra. */
export function getPasos(c: Comprobante): Paso[] {
  const estado = getEstado(c.sunatSuccess, c.sunatEstadoCp);
  let sunat: Paso;
  if (c.sunatSuccess === null) {
    sunat = { key: 'sunat', label: 'SUNAT', tono: 'falta', palabra: 'Sin validar', detalle: 'Aún no se validó con SUNAT.' };
  } else if (c.sunatSuccess === false) {
    sunat = {
      key: 'sunat',
      label: 'SUNAT',
      tono: 'error',
      palabra: PALABRA.error,
      detalle: c.sunatMessage || 'SUNAT no aceptó el comprobante.',
    };
  } else if (estado.variant === 'success' || estado.variant === 'brand') {
    sunat = { key: 'sunat', label: 'SUNAT', tono: 'ok', palabra: PALABRA.ok, detalle: `${estado.label} por SUNAT.` };
  } else if (estado.variant === 'warning') {
    sunat = { key: 'sunat', label: 'SUNAT', tono: 'falta', palabra: estado.label, detalle: `SUNAT lo marca como ${estado.label.toLowerCase()}.` };
  } else {
    sunat = { key: 'sunat', label: 'SUNAT', tono: 'error', palabra: estado.label, detalle: `SUNAT lo marca como ${estado.label.toLowerCase()}.` };
  }

  const archivos: Paso[] = ALL_FILE_TYPES.map(({ tipo }) => {
    const { name, label } = FILE_FIELDS[tipo];
    const fileName = c[name] as string | null;
    return fileName
      ? { key: tipo, label, tono: 'ok', palabra: PALABRA.ok, detalle: fileName, tipo, fileName }
      : { key: tipo, label, tono: 'falta', palabra: PALABRA.falta, detalle: 'Aún no se sube.', tipo, fileName: null };
  });

  return [sunat, ...archivos];
}

export type AccionSiguiente = { kind: 'revalidar' } | { kind: 'subir'; tipo: FileTipo };

export interface Siguiente {
  tono: 'ok' | 'falta' | 'error' | 'neutral';
  /** Frase corta para la fila de la lista. */
  corto: string;
  /** Título y texto para el recuadro del detalle. */
  titulo: string;
  texto: string;
  accion?: AccionSiguiente;
  accionLabel?: string;
}

/** Qué toca hacer con este comprobante, en orden de prioridad. */
export function getSiguiente(c: Comprobante): Siguiente {
  const pasos = getPasos(c);
  const sunat = pasos[0];

  if (sunat.tono === 'error') {
    return {
      tono: 'error',
      corto: 'Revisar el rechazo de SUNAT',
      titulo: 'SUNAT rechazó este comprobante',
      texto: `${sunat.detalle} Corrige lo que haga falta y vuelve a validarlo.`,
      accion: { kind: 'revalidar' },
      accionLabel: 'Revalidar con SUNAT',
    };
  }
  if (c.sunatSuccess === null) {
    return {
      tono: 'falta',
      corto: 'Validar con SUNAT',
      titulo: 'Falta validar con SUNAT',
      texto: 'Todavía no se confirmó que SUNAT acepte este comprobante.',
      accion: { kind: 'revalidar' },
      accionLabel: 'Validar con SUNAT',
    };
  }
  if (sunat.tono === 'falta') {
    return { tono: 'falta', corto: sunat.detalle.replace(/\.$/, ''), titulo: 'Revisa el estado en SUNAT', texto: sunat.detalle };
  }

  const faltante = pasos.slice(1).find((p) => p.tono === 'falta');
  if (faltante && faltante.tipo) {
    return {
      tono: 'falta',
      corto: `Subir ${faltante.label.toLowerCase()}`,
      titulo: `Falta ${faltante.label.toLowerCase()}`,
      texto: 'Súbela desde aquí para dejar el comprobante completo.',
      accion: { kind: 'subir', tipo: faltante.tipo },
      accionLabel: `Subir ${faltante.label.toLowerCase()}`,
    };
  }

  if (isPagado(c)) {
    return {
      tono: 'ok',
      corto: `Pagado el ${formatDateOnly(c.pagoFecha, '—')}`,
      titulo: 'Comprobante pagado',
      texto: `Pago registrado el ${formatDateOnly(c.pagoFecha, '—')}${c.pagoMedio ? ` por ${c.pagoMedio.toLowerCase()}` : ''}.`,
    };
  }
  return {
    tono: 'neutral',
    corto: 'Completo, esperando pago',
    titulo: 'Documentos completos',
    texto: 'No hace falta que subas nada más. Solo queda esperar el pago.',
  };
}

export const TIPO_COMPROBANTE = (c: Comprobante) => COD_COMP_MAP[c.codComp] ?? c.codComp;

export function resumenPasos(pasos: Paso[]) {
  const aplican = pasos.filter((p) => p.tono !== 'na');
  const listos = aplican.filter((p) => p.tono === 'ok').length;
  return { listos, total: aplican.length };
}

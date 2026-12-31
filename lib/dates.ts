/**
 * Fechas y horas del sistema: UN SOLO lugar para convertirlas, formatearlas y comparar rangos.
 *
 * ESTE ARCHIVO ES IDÉNTICO EN saturno_back/src/common/dates.ts Y saturno_front/lib/dates.ts.
 * Si lo cambias en uno, cámbialo también en el otro (y corre los tests del backend).
 *
 * Dos tipos de dato, dos reglas:
 *
 * 1) FECHA DE CALENDARIO (fecha de emisión, fecha de pago): un día, sin hora ni zona horaria.
 *    - En la base: columna DATE. En la API y en el frontend: texto 'AAAA-MM-DD'. Nunca un Date.
 *    - Prisma devuelve una DATE como Date a medianoche UTC. `toDateOnly` la pasa a texto leyendo
 *      las partes UTC; `dateOnlyToDate` hace el camino inverso. Así el día no cambia aunque
 *      el servidor o el navegador estén en otra zona horaria.
 *
 * 2) INSTANTE (creado, último ingreso, subido, validado): un momento exacto.
 *    - En la base: DATETIME guardado en UTC (el adaptador de Prisma lee y escribe en UTC y los
 *      servidores MySQL están en UTC). En la API: ISO con «Z». En pantalla y en reportes se
 *      muestra SIEMPRE en hora de Lima (`formatInstant`), no en la del equipo de quien mira.
 *    - «Hoy» y los límites de un día (filtros «desde/hasta») son días de Lima: `todayInLima`, `limaRange`.
 *
 * Prohibido fuera de este archivo (lo bloquea ESLint): toLocale*String, getDate/getHours/... y
 * `new Date(año, mes, día)`: dependen de la zona horaria del equipo y fueron la causa de fechas
 * corridas un día.
 */

/** Zona horaria del negocio. Perú no tiene horario de verano: UTC-5 todo el año. */
export const APP_TZ = 'America/Lima';
const LIMA_UTC_OFFSET = '-05:00';

/** Fecha de calendario en texto 'AAAA-MM-DD'. */
export type DateOnly = string;

const pad = (n: number, len = 2) => String(n).padStart(len, '0');

/** Un 'AAAA-MM-DD' solo, o una DATE serializada por Prisma (medianoche UTC exacta). */
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.0+)?Z)?$/;
const DMY = /^(\d{2})\/(\d{2})\/(\d{4})$/;
/** Instante sin zona (como lo da MySQL en consultas crudas): se interpreta como UTC. */
const NAIVE_DATETIME = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(\.\d+)?$/;

function validCalendarDay(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * Pasa a 'AAAA-MM-DD' un valor que representa un DÍA: un Date de una columna DATE (medianoche UTC),
 * un 'AAAA-MM-DD' o una DATE serializada. Devuelve null si no es un día válido — por ejemplo un
 * instante con hora, que se pasaría por alto si se tomara solo la parte de la fecha.
 */
export function toDateOnly(value: string | Date | null | undefined): DateOnly | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return `${pad(value.getUTCFullYear(), 4)}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  }
  const m = DATE_ONLY.exec(value);
  if (!m || !validCalendarDay(+m[1], +m[2], +m[3])) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/** 'AAAA-MM-DD' → Date a medianoche UTC, listo para guardar en una columna DATE. Lanza RangeError si es inválida. */
export function dateOnlyToDate(value: DateOnly): Date {
  const day = toDateOnly(value);
  if (!day) throw new RangeError(`Fecha inválida: ${String(value)}`);
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** 'DD/MM/AAAA' (formato del formulario, del OCR y de SUNAT) → 'AAAA-MM-DD', o null si no es un día real (31/02 no existe). */
export function dmyToDateOnly(value: string | null | undefined): DateOnly | null {
  const m = value ? DMY.exec(value) : null;
  if (!m || !validCalendarDay(+m[3], +m[2], +m[1])) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** Día → 'DD/MM/AAAA' (o `fallback` si no es un día válido). Acepta lo mismo que `toDateOnly`. */
export function formatDateOnly(value: string | Date | null | undefined, fallback = ''): string {
  const day = toDateOnly(value);
  if (!day) return fallback;
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/** Suma (o resta) días a un día de calendario. */
export function addDays(value: DateOnly, days: number): DateOnly {
  const d = dateOnlyToDate(value);
  d.setUTCDate(d.getUTCDate() + days);
  return toDateOnly(d) as DateOnly;
}

// ── Instantes ────────────────────────────────────────────────────────────────

const limaFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function limaParts(d: Date): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of limaFormatter.formatToParts(d)) out[p.type] = p.value;
  return out;
}

function toInstant(value: Date | string | number | null | undefined): Date | null {
  if (value == null || value === '') return null;
  let d: Date;
  if (value instanceof Date) d = value;
  else if (typeof value === 'number') d = new Date(value);
  else {
    const naive = NAIVE_DATETIME.exec(value);
    d = new Date(naive ? `${naive[1]}T${naive[2]}${naive[3] ?? ''}Z` : value);
  }
  return Number.isNaN(d.getTime()) ? null : d;
}

export type InstantStyle = 'date' | 'datetime' | 'time';

/**
 * Instante → texto en hora de Lima, igual para todos los usuarios y para el servidor:
 * 'DD/MM/AAAA HH:mm' (`datetime`), 'DD/MM/AAAA' (`date`) o 'HH:mm' (`time`).
 * Un texto sin zona («2026-12-21 21:55:42») se toma como UTC, que es como se guarda.
 */
export function formatInstant(
  value: Date | string | number | null | undefined,
  style: InstantStyle = 'datetime',
  fallback = '',
): string {
  const d = toInstant(value);
  if (!d) return fallback;
  const p = limaParts(d);
  const date = `${p.day}/${p.month}/${p.year}`;
  const time = `${p.hour}:${p.minute}`;
  return style === 'date' ? date : style === 'time' ? time : `${date} ${time}`;
}

/** El día de hoy en Lima, como 'AAAA-MM-DD'. */
export function todayInLima(now: Date = new Date()): DateOnly {
  const p = limaParts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Hoy en Lima como 'DD-MM-AAAA', para nombres de archivo. */
export function fileDateInLima(now: Date = new Date()): string {
  return formatDateOnly(todayInLima(now)).replace(/\//g, '-');
}

/** Primer instante (UTC) del día de Lima indicado. */
export function limaDayStart(day: DateOnly): Date {
  const d = toDateOnly(day);
  if (!d) throw new RangeError(`Fecha inválida: ${String(day)}`);
  return new Date(`${d}T00:00:00${LIMA_UTC_OFFSET}`);
}

/**
 * Límites para filtrar un instante (columna DATETIME) por días de Lima: desde el inicio del día
 * `from` hasta el final del día `to` inclusive. Úsalos como `{ gte, lt }`; `lt` es el inicio del
 * día siguiente, así no se pierde el último segundo del día.
 * Para columnas DATE (fecha de emisión) no hacen falta: se compara con `dateOnlyToDate`.
 */
export function limaRange(
  from?: DateOnly | null,
  to?: DateOnly | null,
): { gte?: Date; lt?: Date } {
  const range: { gte?: Date; lt?: Date } = {};
  if (from) range.gte = limaDayStart(from);
  if (to) range.lt = limaDayStart(addDays(to, 1));
  return range;
}

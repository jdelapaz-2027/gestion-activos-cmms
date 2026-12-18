// Lectura y normalización de CSV. Funciones puras, sin dependencia de la interfaz.
import Papa from 'papaparse';

export interface RawRow {
  /** Archivo de origen (trazabilidad) */
  file: string;
  /** Número de línea en el CSV original (el encabezado es la línea 1) */
  line: number;
  /** Valores tal como vienen en el archivo */
  orig: Record<string, string>;
  /** Valores normalizados: sin apóstrofe inicial y sin espacios en los extremos */
  norm: Record<string, string>;
}

export interface ParsedFile {
  file: string;
  headers: string[];
  rows: RawRow[];
  errors: string[];
}

/** Quita únicamente el apóstrofe inicial usado para guardar valores como texto. */
export function stripLeadingApostrophe(v: string): string {
  return v.startsWith("'") ? v.slice(1) : v;
}

export function normalizeValue(v: string | undefined | null): string {
  if (v === undefined || v === null) return '';
  return stripLeadingApostrophe(String(v).trim()).trim();
}

export function parseCsvText(text: string, file: string): ParsedFile {
  // Tolerar BOM UTF-8
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const res = Papa.parse<Record<string, string>>(clean, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  const headers = (res.meta.fields ?? []).map((h) => h.trim());
  const rows: RawRow[] = res.data.map((r, i) => {
    const orig: Record<string, string> = {};
    const norm: Record<string, string> = {};
    for (const h of headers) {
      const v = r[h] ?? '';
      orig[h] = v;
      norm[h] = normalizeValue(v);
    }
    return { file, line: i + 2, orig, norm };
  });
  const errors = res.errors.map((e) => `Fila ${(e.row ?? 0) + 2}: ${e.message}`);
  return { file, headers, rows, errors };
}

/** Fecha del historial: DD-MM-AAAA HH:mm. Vacío -> null. Inválida -> NaN. */
export function parseDateDMY(v: string): Date | null | typeof NaN {
  if (!v) return null;
  const m = /^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(v.trim());
  if (!m) return NaN;
  const [, d, mo, y, h = '0', mi = '0'] = m;
  const dt = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi));
  if (dt.getUTCMonth() !== +mo - 1 || dt.getUTCDate() !== +d) return NaN;
  return dt;
}

/** Fecha ISO de los adjuntos: AAAA-MM-DD o AAAA-MM-DD HH:mm. */
export function parseDateISO(v: string): Date | null | typeof NaN {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/.exec(v.trim());
  if (!m) return NaN;
  const [, y, mo, d, h = '0', mi = '0'] = m;
  return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi));
}

/** Mes AAAA-MM */
export function parseMonth(v: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(v.trim());
  return m ? { year: +m[1], month: +m[2] } : null;
}

/** Número con punto decimal. Vacío -> null (ausencia, no cero). Inválido -> NaN. */
export function parseNum(v: string): number | null {
  if (v === undefined || v === null || v.trim() === '') return null;
  const n = Number(v.trim());
  return Number.isFinite(n) ? n : NaN;
}

export function isValidDate(d: Date | null | number): d is Date {
  return d instanceof Date && !Number.isNaN(d.getTime());
}

/** Hora HH:mm a minutos desde medianoche */
export function hhmmToMin(v: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((v ?? '').trim());
  return m ? +m[1] * 60 + +m[2] : null;
}

export function minToHhmm(m: number): string {
  const h = Math.floor(m / 60);
  const mi = Math.round(m - h * 60);
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}

export function fmtDate(d: Date | null): string {
  if (!isValidDate(d)) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}-${p(d.getUTCMonth() + 1)}-${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** Hash simple y determinista (FNV-1a) para identificar versiones de fuentes. */
export function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// P03 · Resumen por modo, Pareto y Jack Knife.
import type { HistRow } from './quality';

export interface ModoResumen {
  Modo_falla: string;
  Avisos: number;
  Detencion_h: number;
  Costo_CLP: number;
  Detencion_media_h: number | null;
  avisos: string[];
  OTs: string[];
}

export type CriterioPareto = 'Avisos' | 'Detencion_h' | 'Costo_CLP';

export const CRITERIOS: Record<CriterioPareto, { label: string; unidad: string }> = {
  Avisos: { label: 'Frecuencia (avisos)', unidad: 'avisos' },
  Detencion_h: { label: 'Detención total', unidad: 'h' },
  Costo_CLP: { label: 'Costo total', unidad: 'CLP' },
};

export function resumenModos(cohorte: HistRow[]): ModoResumen[] {
  const m = new Map<string, { avisos: Set<string>; D: number; C: number; OTs: string[] }>();
  for (const r of cohorte) {
    const k = r.Modo_falla || '(sin modo)';
    const g = m.get(k) ?? { avisos: new Set<string>(), D: 0, C: 0, OTs: [] };
    g.avisos.add(r.Aviso);
    g.D += r.Downtime_h ?? 0;
    g.C += r.Costo_total_CLP ?? 0;
    g.OTs.push(r.OT);
    m.set(k, g);
  }
  return [...m.entries()].map(([k, g]) => ({
    Modo_falla: k,
    Avisos: g.avisos.size,
    Detencion_h: g.D,
    Costo_CLP: g.C,
    Detencion_media_h: g.avisos.size ? g.D / g.avisos.size : null,
    avisos: [...g.avisos],
    OTs: g.OTs,
  }));
}

export interface ParetoFila extends ModoResumen {
  valor: number;
  acumulado: number;
  acumuladoPct: number; // fracción 0-1, sobre el total de la población completa
  rango: number;
}

/** Orden de mayor a menor según el criterio; desempate determinista por nombre del modo. */
export function pareto(modos: ModoResumen[], criterio: CriterioPareto): { filas: ParetoFila[]; total: number } {
  const total = modos.reduce((s, m) => s + m[criterio], 0);
  const ordenados = [...modos].sort((a, b) => b[criterio] - a[criterio] || a.Modo_falla.localeCompare(b.Modo_falla, 'es'));
  let acc = 0;
  const filas = ordenados.map((m, i) => {
    acc += m[criterio];
    return { ...m, valor: m[criterio], acumulado: acc, acumuladoPct: total > 0 ? acc / total : 0, rango: i + 1 };
  });
  return { filas, total };
}

export type Cuadrante = 'Frecuente y prolongado' | 'Frecuente' | 'Prolongado' | 'Bajo ambos cortes';

export const CONVENCION_JK = 'Un modo es frecuente si Avisos ≥ N/Q y prolongado si detención media ≥ D/N (la igualdad con el corte cuenta como superior).';

export interface JackKnife {
  N: number;
  Q: number;
  D: number;
  corteN: number | null; // N/Q
  corteD: number | null; // D/N
  puntos: (ModoResumen & { cuadrante: Cuadrante | null; representable: boolean })[];
  noRepresentables: ModoResumen[];
}

export function jackKnife(modos: ModoResumen[]): JackKnife {
  const N = modos.reduce((s, m) => s + m.Avisos, 0);
  const Q = modos.length;
  const D = modos.reduce((s, m) => s + m.Detencion_h, 0);
  const corteN = Q > 0 ? N / Q : null;
  const corteD = N > 0 ? D / N : null;
  const puntos = modos.map((m) => {
    const representable = m.Avisos > 0 && (m.Detencion_media_h ?? 0) > 0;
    let cuadrante: Cuadrante | null = null;
    if (corteN !== null && corteD !== null && m.Detencion_media_h !== null) {
      const f = m.Avisos >= corteN;
      const p = m.Detencion_media_h >= corteD;
      cuadrante = f && p ? 'Frecuente y prolongado' : f ? 'Frecuente' : p ? 'Prolongado' : 'Bajo ambos cortes';
    }
    return { ...m, cuadrante, representable };
  });
  return { N, Q, D, corteN, corteD, puntos, noRepresentables: puntos.filter((p) => !p.representable) };
}

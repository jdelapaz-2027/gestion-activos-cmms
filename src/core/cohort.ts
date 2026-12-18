// P02 · Cohorte histórica cerrada y pendientes.
import type { HistRow } from './quality';

export const COHORT_START = Date.UTC(2025, 0, 1); // inclusive
export const COHORT_END = Date.UTC(2026, 0, 1); // exclusivo (corte)

export const COHORT_RULE =
  'Base tratada · Tipo_mantenimiento = Correctivo · Planificado = No · Aviso no vacío · ' +
  '2025-01-01 ≤ Fecha_creación < 2026-01-01. Cerrada: Estado = CERRADA y Fecha_fin válida < 2026-01-01. ' +
  'Pendientes: candidatos que no cumplen el cierre. N = avisos distintos; horas y costos se suman por fila elegible (sin duplicados exactos).';

export interface Filtro {
  areas: string[]; // vacío = todas
  familias: string[];
  equipos: string[];
}

export const FILTRO_TODO: Filtro = { areas: [], familias: [], equipos: [] };

export function aplicaFiltro(r: HistRow, f: Filtro): boolean {
  return (
    (f.areas.length === 0 || f.areas.includes(r.Area)) &&
    (f.familias.length === 0 || f.familias.includes(r.Tipo_equipo)) &&
    (f.equipos.length === 0 || f.equipos.includes(r.Equipo))
  );
}

export function describeFiltro(f: Filtro): string {
  const p: string[] = [];
  p.push(f.areas.length ? `Área: ${f.areas.join(', ')}` : 'Todas las áreas');
  p.push(f.familias.length ? `Familia: ${f.familias.join(', ')}` : 'todas las familias');
  p.push(f.equipos.length ? `Equipo: ${f.equipos.join(', ')}` : 'todos los equipos');
  return p.join(' · ');
}

export interface Conflicto {
  Aviso: string;
  modos: string[];
  OTs: string[];
}

export interface CohortResult {
  candidatos: HistRow[];
  cohorte: HistRow[];
  pendientes: HistRow[];
  N: number; // avisos distintos
  filas: number;
  D: number; // detención total h
  C: number; // costo total CLP
  Q: number; // modos distintos
  conflictos: Conflicto[];
  ausentesDetencion: number;
  ausentesCosto: number;
}

export function esCandidato(r: HistRow): boolean {
  if (r.Tipo_mantenimiento !== 'Correctivo' || r.Planificado !== 'No' || !r.Aviso || !r.creacion) return false;
  const t = r.creacion.getTime();
  return t >= COHORT_START && t < COHORT_END;
}

export function esCerrada(r: HistRow): boolean {
  return r.Estado.toUpperCase() === 'CERRADA' && r.fin !== null && r.fin.getTime() < COHORT_END;
}

export function buildCohort(tratados: HistRow[], filtro: Filtro = FILTRO_TODO): CohortResult {
  const candidatos = tratados.filter((r) => esCandidato(r) && aplicaFiltro(r, filtro));
  const cohorte = candidatos.filter(esCerrada);
  const pendientes = candidatos.filter((r) => !esCerrada(r));
  const avisos = new Map<string, HistRow[]>();
  for (const r of cohorte) avisos.set(r.Aviso, [...(avisos.get(r.Aviso) ?? []), r]);
  const conflictos: Conflicto[] = [];
  for (const [aviso, rs] of avisos) {
    const modos = [...new Set(rs.map((r) => r.Modo_falla))];
    if (modos.length > 1) conflictos.push({ Aviso: aviso, modos, OTs: rs.map((r) => r.OT) });
  }
  let D = 0;
  let C = 0;
  let ausentesDetencion = 0;
  let ausentesCosto = 0;
  for (const r of cohorte) {
    if (r.Downtime_h === null) ausentesDetencion++;
    else D += r.Downtime_h;
    if (r.Costo_total_CLP === null) ausentesCosto++;
    else C += r.Costo_total_CLP;
  }
  const Q = new Set(cohorte.map((r) => r.Modo_falla).filter(Boolean)).size;
  return { candidatos, cohorte, pendientes, N: avisos.size, filas: cohorte.length, D, C, Q, conflictos, ausentesDetencion, ausentesCosto };
}

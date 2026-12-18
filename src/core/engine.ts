// Orquestador: de las fuentes cargadas a todos los resultados. Sin estado ni interfaz.
import type { SourceSet } from './sources';
import { processHistory, businessKey, type QualityResult } from './quality';
import { buildCohort, FILTRO_TODO, type CohortResult, type Filtro } from './cohort';
import { calcIndicadores, type IndicadorPiloto } from './indicators';
import { resumenModos, jackKnife, type ModoResumen, type JackKnife } from './pareto';
import { calcCriticidad, type Escenario } from './criticality';
import { leerCartera, leerCapacidad, calcBacklog, type OT, type CapacidadDia, type BacklogFila } from './planning';
import { leerTratamientos, type Tratamiento } from './economy';
import type { RawRow } from './parse';

export interface EngineResult {
  calidad: QualityResult | null;
  cohorteGlobal: CohortResult | null; // sin filtros (base de economía y validación)
  cohorte: CohortResult | null; // con los filtros del usuario
  modos: ModoResumen[];
  jk: JackKnife | null;
  pilotos: string[];
  indicadores: IndicadorPiloto[];
  criticidad: Escenario[];
  cartera: OT[];
  capacidad: CapacidadDia[];
  backlog: BacklogFila[];
  tratamientos: Tratamiento[];
  loteAplicado: boolean;
  loteNuevos: number; // registros del lote que no estaban ya en el historial
  catalogo: { areas: string[]; familias: string[]; equipos: string[] };
}

/** Combina historial + lote en una copia de trabajo. Aplicar dos veces el mismo lote no lo vuelve a sumar. */
export function historialDeTrabajo(src: SourceSet, aplicarLote: boolean): { rows: RawRow[]; nuevos: number } {
  const base = src['00']?.rows ?? [];
  if (!aplicarLote || !src['07']) return { rows: base, nuevos: 0 };
  const keys = new Set(base.map(businessKey));
  const nuevos = src['07'].rows.filter((r) => !keys.has(businessKey(r))).length;
  return { rows: [...base, ...src['07'].rows], nuevos };
}

export function runEngine(src: SourceSet, opts: { aplicarLote: boolean; filtro?: Filtro }): EngineResult {
  const filtro = opts.filtro ?? FILTRO_TODO;
  const hist = src['00'] ? historialDeTrabajo(src, opts.aplicarLote) : null;
  const calidad = hist ? processHistory(hist.rows) : null;
  const cohorteGlobal = calidad ? buildCohort(calidad.tratados) : null;
  const cohorte = calidad ? buildCohort(calidad.tratados, filtro) : null;
  const modos = cohorte ? resumenModos(cohorte.cohorte) : [];
  const jk = cohorte ? jackKnife(modos) : null;

  const maestro = src['01']?.rows ?? [];
  const pilotos = maestro.length ? maestro.map((r) => r.norm.Equipo) : [...new Set((src['02']?.rows ?? []).map((r) => r.norm.Equipo))];
  const indicadores = calcIndicadores(pilotos, src['02']?.rows ?? null, src['03']?.rows ?? null);
  const criticidad = maestro.length ? calcCriticidad(maestro, src['03']?.rows ?? null) : [];
  const cartera = src['04'] ? leerCartera(src['04'].rows) : [];
  const capacidad = src['05'] ? leerCapacidad(src['05'].rows) : [];
  const backlog = cartera.length || capacidad.length ? calcBacklog(cartera, capacidad) : [];
  const tratamientos = src['06'] ? leerTratamientos(src['06'].rows) : [];

  const t = calidad?.tratados ?? [];
  const uniq = (a: string[]) => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y, 'es'));
  return {
    calidad,
    cohorteGlobal,
    cohorte,
    modos,
    jk,
    pilotos,
    indicadores,
    criticidad,
    cartera,
    capacidad,
    backlog,
    tratamientos,
    loteAplicado: !!(opts.aplicarLote && src['07'] && src['00']),
    loteNuevos: hist?.nuevos ?? 0,
    catalogo: { areas: uniq(t.map((r) => r.Area)), familias: uniq(t.map((r) => r.Tipo_equipo)), equipos: uniq(t.map((r) => r.Equipo)) },
  };
}

/** Controles generales comparables con la tabla de referencia. */
export function controlesGenerales(r: EngineResult): Record<string, number | null> {
  const c = r.calidad?.conteos;
  const k = r.cohorteGlobal;
  return {
    brutos: c?.brutos ?? null,
    duplicados_exactos: c?.duplicados_exactos ?? null,
    excluidos_cronologia: c?.excluidos_cronologia ?? null,
    tratados: c?.tratados ?? null,
    filas_cohorte: k?.filas ?? null,
    avisos_cohorte: k?.N ?? null,
    pendientes_cohorte: k?.pendientes.length ?? null,
    detencion_cohorte_h: k?.D ?? null,
    costo_cohorte_CLP: k?.C ?? null,
    modos_cohorte: k?.Q ?? null,
  };
}

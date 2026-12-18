// P06 · Evaluación económica por Equipo + Modo_escenario.
import { parseNum, type RawRow } from './parse';
import type { HistRow } from './quality';

export interface Supuestos {
  rf: number | null; // reducción de frecuencia (0-1)
  rd: number | null; // reducción de detención media (0-1)
  s: number | null; // fracción de detención con pérdida productiva (0-1)
  m: number | null; // margen perdido CLP/h
  Ctrat: number | null; // costo anual del tratamiento CLP/año
}

export interface Tratamiento {
  Equipo: string;
  Modo_escenario: string;
  Accion: string;
  supuestos: Supuestos;
  src: RawRow;
}

export interface ResultadoEconomico {
  Equipo: string;
  Modo_escenario: string;
  Accion: string;
  avisos: number;
  registros: HistRow[];
  H0: number | null;
  C0: number | null;
  supuestos: Supuestos;
  H1: number | null;
  L0: number | null;
  L1: number | null;
  beneficio: number | null;
  errores: string[];
}

const n = (v: string): number | null => {
  const x = parseNum(v);
  return x === null || Number.isNaN(x) ? null : x;
};

export function leerTratamientos(rows: RawRow[]): Tratamiento[] {
  return rows.map((r) => ({
    Equipo: r.norm.Equipo,
    Modo_escenario: r.norm.Modo_escenario,
    Accion: r.norm.Accion_evaluable ?? '',
    supuestos: {
      rf: n(r.norm.Reduccion_frecuencia_fraccion),
      rd: n(r.norm.Reduccion_detencion_media_fraccion),
      s: n(r.norm.Fraccion_detencion_con_perdida_productiva),
      m: n(r.norm.Margen_perdido_CLP_por_h),
      Ctrat: n(r.norm.Costo_anual_tratamiento_CLP),
    },
    src: r,
  }));
}

export function validarSupuestos(s: Supuestos): string[] {
  const e: string[] = [];
  const frac: [keyof Supuestos, string][] = [
    ['rf', 'Reducción de frecuencia'],
    ['rd', 'Reducción de detención media'],
    ['s', 'Fracción productiva'],
  ];
  for (const [k, label] of frac) {
    const v = s[k];
    if (v === null) e.push(`${label}: ausente`);
    else if (v < 0 || v > 1) e.push(`${label}: ${v} fuera del rango 0-1`);
  }
  if (s.m === null) e.push('Margen perdido: ausente');
  else if (s.m < 0) e.push('Margen perdido: negativo');
  if (s.Ctrat === null) e.push('Costo del tratamiento: ausente');
  else if (s.Ctrat < 0) e.push('Costo del tratamiento: negativo');
  return e;
}

/** Fórmulas del caso. Precisión completa; redondear solo al presentar. */
export function calcEconomia(H0: number, C0: number, s: Required<{ [K in keyof Supuestos]: number }>) {
  const H1 = H0 * (1 - s.rf) * (1 - s.rd);
  const L0 = C0 + s.s * H0 * s.m;
  const L1 = C0 * (1 - s.rf) + s.s * H1 * s.m;
  return { H1, L0, L1, beneficio: L0 - L1 - s.Ctrat };
}

export function evaluar(t: Tratamiento, cohorte: HistRow[] | null, supuestos: Supuestos = t.supuestos): ResultadoEconomico {
  const errores = validarSupuestos(supuestos);
  const registros = cohorte ? cohorte.filter((r) => r.Equipo === t.Equipo && r.Modo_falla === t.Modo_escenario) : [];
  let H0: number | null = null;
  let C0: number | null = null;
  if (!cohorte) errores.push('Falta el historial (00): H0 y C0 no disponibles');
  else {
    if (registros.some((r) => r.Downtime_h === null)) errores.push('Hay detenciones ausentes en la cohorte del escenario');
    if (registros.some((r) => r.Costo_total_CLP === null)) errores.push('Hay costos ausentes en la cohorte del escenario');
    H0 = registros.reduce((s, r) => s + (r.Downtime_h ?? 0), 0);
    C0 = registros.reduce((s, r) => s + (r.Costo_total_CLP ?? 0), 0);
  }
  const base = { Equipo: t.Equipo, Modo_escenario: t.Modo_escenario, Accion: t.Accion, avisos: new Set(registros.map((r) => r.Aviso)).size, registros, H0, C0, supuestos };
  if (errores.length || H0 === null || C0 === null) return { ...base, H1: null, L0: null, L1: null, beneficio: null, errores };
  const r = calcEconomia(H0, C0, supuestos as Required<{ [K in keyof Supuestos]: number }>);
  return { ...base, ...r, errores };
}

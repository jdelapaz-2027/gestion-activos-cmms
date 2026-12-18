// P02 · Indicadores de los pilotos desde CSV 02 (exposición) y CSV 03 (eventos confirmados).
import { parseDateISO, parseMonth, parseNum, isValidDate, type RawRow } from './parse';

export interface Valor {
  valor: number | null; // null = No estimable
  unidad: string;
  numerador: number | null;
  denominador: number | null;
  formula: string;
  nota?: string;
}

export interface IndicadorPiloto {
  Equipo: string;
  meses: number;
  Horas_requeridas: number | null;
  Horas_marcha: number | null;
  Horas_indisponibles: number | null;
  eventos: number | null;
  eventosAbiertos: number;
  registrosOperacion: RawRow[];
  registrosFallas: RawRow[];
  tasa: Valor;
  mtbf: Valor;
  disponibilidad: Valor;
}

export const PERIODO = { year: 2025, label: 'Año 2025 (enero-diciembre)' };

function sum(rows: RawRow[], field: string): { total: number | null; ausentes: number } {
  let total = 0;
  let ausentes = 0;
  for (const r of rows) {
    const n = parseNum(r.norm[field]);
    if (n === null || Number.isNaN(n)) ausentes++;
    else total += n;
  }
  return { total: rows.length === 0 ? null : total, ausentes };
}

export function eventosConfirmados(fallas: RawRow[], equipo: string, modo?: string, year = PERIODO.year): RawRow[] {
  return fallas.filter((r) => {
    if (r.norm.Equipo !== equipo) return false;
    if (modo !== undefined && r.norm.Modo_falla !== modo) return false;
    const d = parseDateISO(r.norm.Fecha_hora_ocurrencia);
    return isValidDate(d as Date) && (d as Date).getUTCFullYear() === year;
  });
}

export function calcIndicadores(equipos: string[], operacion: RawRow[] | null, fallas: RawRow[] | null): IndicadorPiloto[] {
  return equipos.map((eq) => {
    const op = operacion ? operacion.filter((r) => r.norm.Equipo === eq && parseMonth(r.norm.Mes)?.year === PERIODO.year) : [];
    const ev = fallas ? eventosConfirmados(fallas, eq) : [];
    const req = operacion ? sum(op, 'Horas_requeridas') : { total: null, ausentes: 0 };
    const mar = operacion ? sum(op, 'Horas_marcha') : { total: null, ausentes: 0 };
    const ind = operacion ? sum(op, 'Horas_indisponibles_en_ventana') : { total: null, ausentes: 0 };
    const n = fallas ? ev.length : null;
    const sinOp = !operacion ? 'Falta 02_Parte_operacion.csv' : op.length === 0 ? 'Sin registros de operación del equipo en el período' : undefined;

    let tasa: Valor;
    if (n === null) tasa = { valor: null, unidad: 'fallas/1.000 h', numerador: null, denominador: mar.total, formula: '1.000 × eventos / horas de marcha', nota: 'Falta 03_Fallas_confirmadas.csv' };
    else if (sinOp || !mar.total) tasa = { valor: null, unidad: 'fallas/1.000 h', numerador: n, denominador: mar.total, formula: '1.000 × eventos / horas de marcha', nota: sinOp ?? 'Horas de marcha cero: no estimable' };
    else tasa = { valor: (1000 * n) / mar.total, unidad: 'fallas/1.000 h', numerador: n, denominador: mar.total, formula: '1.000 × eventos / horas de marcha' };

    let mtbf: Valor;
    if (n === null || sinOp || !mar.total) mtbf = { valor: null, unidad: 'h', numerador: mar.total, denominador: n, formula: 'horas de marcha / eventos', nota: n === null ? 'Falta 03_Fallas_confirmadas.csv' : sinOp ?? 'Horas de marcha cero' };
    else if (n === 0) mtbf = { valor: null, unidad: 'h', numerador: mar.total, denominador: 0, formula: 'horas de marcha / eventos', nota: 'Cero fallas con marcha positiva: MTBF no finito estimable con esta muestra' };
    else mtbf = { valor: mar.total / n, unidad: 'h', numerador: mar.total, denominador: n, formula: 'horas de marcha / eventos' };

    let disponibilidad: Valor;
    if (sinOp || !req.total || ind.total === null) disponibilidad = { valor: null, unidad: '%', numerador: ind.total, denominador: req.total, formula: '1 − horas indisponibles en ventana / horas requeridas', nota: sinOp ?? 'Horas requeridas cero o ausentes' };
    else disponibilidad = { valor: 1 - ind.total / req.total, unidad: 'fracción', numerador: ind.total, denominador: req.total, formula: '1 − horas indisponibles en ventana / horas requeridas' };

    return {
      Equipo: eq,
      meses: op.length,
      Horas_requeridas: req.total,
      Horas_marcha: mar.total,
      Horas_indisponibles: ind.total,
      eventos: n,
      eventosAbiertos: ev.filter((r) => (r.norm.Estado_al_corte ?? '').toLowerCase().startsWith('abiert')).length,
      registrosOperacion: op,
      registrosFallas: ev,
      tasa,
      mtbf,
      disponibilidad,
    };
  });
}

import { describe, it, expect } from 'vitest';
import { cargarCaso, referencia as REF, leerRefCsv, TOL_H, TOL_CLP } from './helpers';
import { runEngine, controlesGenerales } from '../src/core/engine';
import { parseCsvText, normalizeValue, parseDateDMY, parseNum } from '../src/core/parse';
import { pareto, resumenModos, jackKnife } from '../src/core/pareto';
import { calcIndicadores } from '../src/core/indicators';
import { nivelFrecuencia, claseRiesgo } from '../src/core/criticality';
import { asignacionInicial, validarPrograma } from '../src/core/planning';
import { evaluar, calcEconomia } from '../src/core/economy';
import { buildCohort } from '../src/core/cohort';

const src = cargarCaso();
const base = runEngine(src, { aplicarLote: false });
const lote = runEngine(src, { aplicarLote: true });

function comparar(obt: Record<string, number | null>, esp: Record<string, number>) {
  for (const [k, v] of Object.entries(esp)) {
    const tol = k.includes('CLP') ? TOL_CLP : k.includes('_h') ? TOL_H : 0;
    expect(obt[k], k).not.toBeNull();
    expect(Math.abs((obt[k] as number) - v), `${k}: obtenido ${obt[k]} esperado ${v}`).toBeLessThanOrEqual(tol);
  }
}

describe('Lectura y normalización (P01)', () => {
  it('quita solo el apóstrofe inicial y conserva los internos', () => {
    expect(normalizeValue("'O'Higgins")).toBe("O'Higgins");
    expect(normalizeValue("  '7601431 ")).toBe('7601431');
  });
  it('vacío es ausencia, no cero; fechas DD-MM-AAAA', () => {
    expect(parseNum('')).toBeNull();
    expect(parseNum('0')).toBe(0);
    expect(parseDateDMY('')).toBeNull();
    expect((parseDateDMY('03-01-2025 18:24') as Date).toISOString()).toBe('2025-01-03T18:24:00.000Z');
  });
  it('tolera BOM y conserva línea de origen', () => {
    const p = parseCsvText('\uFEFF"OT","Aviso"\r\n"\'1","\'2"\r\n', 'x.csv');
    expect(p.headers).toEqual(['OT', 'Aviso']);
    expect(p.rows[0].norm).toEqual({ OT: '1', Aviso: '2' });
    expect(p.rows[0].line).toBe(2);
  });
  it('conteos de calidad del caso base', () => {
    expect(base.calidad!.conteos).toMatchObject({ brutos: 1504, duplicados_exactos: 8, excluidos_cronologia: 42, tratados: 1454, ...REF.incidencias_base_tratada });
  });
});

describe('Controles generales contra Validacion (P08)', () => {
  it('base', () => comparar(controlesGenerales(base), REF.base));
  it('base + lote', () => comparar(controlesGenerales(lote), REF.base_mas_lote));
  it('el lote agrega 9,6 h y 2.480.000 CLP a la cohorte', () => {
    expect(lote.cohorteGlobal!.D - base.cohorteGlobal!.D).toBeCloseTo(9.6, 6);
    expect(lote.cohorteGlobal!.C - base.cohorteGlobal!.C).toBe(2480000);
  });
  it('reaplicar el lote no vuelve a sumar', () => {
    const doble = { ...src, '00': { ...src['00']!, rows: [...src['00']!.rows, ...src['07']!.rows] } };
    const r = runEngine(doble, { aplicarLote: true });
    expect(r.loteNuevos).toBe(0);
    expect(r.cohorteGlobal!.N).toBe(601);
    expect(r.cohorteGlobal!.D).toBeCloseTo(3054.3, 6);
  });
  it('el lote no cambia indicadores de pilotos', () => {
    expect(lote.indicadores.map((i) => i.tasa.valor)).toEqual(base.indicadores.map((i) => i.tasa.valor));
  });
});

describe('Indicadores de pilotos (CSV 02 y 03)', () => {
  it('coinciden con Indicadores_pilotos.csv', () => {
    for (const e of REF.pilotos) {
      const i = base.indicadores.find((x) => x.Equipo === e.Equipo)!;
      expect(i.eventos).toBe(e.Fallas_confirmadas);
      expect(i.Horas_marcha!).toBeCloseTo(e.Horas_marcha, 6);
      expect(i.tasa.valor!).toBeCloseTo(e.Tasa_por_1000_h, 9);
      expect(i.mtbf.valor!).toBeCloseTo(e.MTBF_h, 6);
      expect(i.disponibilidad.valor!).toBeCloseTo(e.Disponibilidad_fraccion, 9);
    }
  });
  it('los eventos abiertos confirmados se cuentan', () => {
    expect(base.indicadores.reduce((s, i) => s + i.eventosAbiertos, 0)).toBe(8);
  });
  it('denominador cero, cero fallas y fuente faltante', () => {
    const op = parseCsvText('Equipo,Mes,Horas_requeridas,Horas_marcha,Horas_indisponibles_en_ventana\nX,2025-01,0,0,0\nY,2025-01,100,90,10\n', 'op').rows;
    const fa = parseCsvText('Aviso,OT,Equipo,Fecha_hora_ocurrencia,Modo_falla\n', 'fa').rows;
    const [x, y] = calcIndicadores(['X', 'Y'], op, fa);
    expect(x.tasa.valor).toBeNull();
    expect(x.disponibilidad.valor).toBeNull();
    expect(y.tasa.valor).toBe(0);
    expect(y.mtbf.valor).toBeNull();
    expect(y.mtbf.nota).toMatch(/no finito/);
    const [z] = calcIndicadores(['Y'], null, fa);
    expect(z.disponibilidad.valor).toBeNull();
    expect(z.disponibilidad.nota).toMatch(/Falta 02/);
  });
});

describe('Pareto y Jack Knife (P03)', () => {
  it('líderes distintos según criterio', () => {
    expect(pareto(base.modos, 'Avisos').filas[0].Modo_falla).toBe(REF.lideres_pareto.Avisos);
    expect(pareto(base.modos, 'Detencion_h').filas[0].Modo_falla).toBe(REF.lideres_pareto.Detencion_h);
    expect(pareto(base.modos, 'Costo_CLP').filas[0].Modo_falla).toBe(REF.lideres_pareto.Costo_CLP);
  });
  it('el acumulado termina en 1', () => {
    for (const c of ['Avisos', 'Detencion_h', 'Costo_CLP'] as const) expect(pareto(base.modos, c).filas.at(-1)!.acumuladoPct).toBeCloseTo(1, 12);
  });
  it('cortes y cuadrantes coinciden con Resumen_modos.csv', () => {
    expect(base.jk!.corteN!).toBeCloseTo(REF.corte_Jack_Knife_N, 9);
    expect(base.jk!.corteD!).toBeCloseTo(REF.corte_Jack_Knife_h_por_falla, 9);
    for (const f of leerRefCsv('Resumen_modos.csv')) {
      const p = base.jk!.puntos.find((x) => x.Modo_falla === f.Modo_falla)!;
      expect(p.Avisos).toBe(+f.Avisos);
      expect(p.Detencion_h).toBeCloseTo(+f.Detencion_h, 6);
      expect(p.Costo_CLP).toBe(+f.Costo_CLP);
      expect(p.cuadrante).toBe(f.Cuadrante_Jack_Knife);
    }
  });
  it('los cortes de bombas se recalculan sobre bombas', () => {
    const c = buildCohort(base.calidad!.tratados, { areas: [], familias: ['Bomba centrífuga'], equipos: [] });
    const jk = jackKnife(resumenModos(c.cohorte));
    expect(jk.N).toBe(c.N);
    expect(jk.corteN).toBeCloseTo(c.N / c.Q, 12);
    expect(jk.N).toBeLessThan(600);
  });
});

describe('Criticidad (P04)', () => {
  it('escala de frecuencia y clases', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(nivelFrecuencia)).toEqual([1, 2, 3, 4, 4, 5, 5]);
    expect([4, 5, 9, 10, 15, 16, 25].map(claseRiesgo)).toEqual(['Bajo', 'Medio', 'Medio', 'Alto', 'Alto', 'Crítico', 'Crítico']);
  });
  it('coincide con Criticidad_escenarios.csv', () => {
    for (const e of REF.criticidad) {
      const c = base.criticidad.find((x) => x.Equipo === e.Equipo)!;
      expect([c.eventos, c.frecuencia, c.consecuenciaMax, c.riesgo, c.clase, c.escalar ? 'Sí' : 'No']).toEqual([e.Avisos_escenario, e.Frecuencia_1_a_5, e.Consecuencia_maxima, e.Riesgo, e.Clase, e.Escalar_S_o_A_5]);
    }
  });
});

describe('Backlog y programa (P05)', () => {
  it('backlog coincide con Backlog.csv', () => {
    for (const e of REF.backlog) {
      const b = base.backlog.find((x) => x.Especialidad === e.Especialidad)!;
      expect(b).toMatchObject({ HH_total: e.HH_total, HH_listas: e.HH_listas, Capacidad_semanal_HH: e.Capacidad_semanal_HH });
      expect(b.Semanas_backlog!).toBeCloseTo(e.Semanas_backlog, 12);
    }
  });
  it('el programa de referencia es factible con 4 OT y 23 HH', () => {
    const ids = REF.programa.map((p: { OT_simulada: string }) => p.OT_simulada);
    const v = validarPrograma(base.cartera, base.capacidad, asignacionInicial(base.cartera, ids));
    expect(v.programadas.map((p) => p.ot.id)).toEqual(REF.programa.map((p: { OT_simulada: string }) => p.OT_simulada));
    expect(v.HHtotal).toBe(23);
    expect(v.problemas).toEqual([]);
  });
  it('programar toda la cartera alerta preparación y técnicos simultáneos', () => {
    const v = validarPrograma(base.cartera, base.capacidad, asignacionInicial(base.cartera, base.cartera.map((o) => o.id)));
    const tipos = new Set(v.problemas.map((p) => p.tipo));
    expect(tipos.has('Preparación')).toBe(true);
    expect(tipos.has('Técnicos simultáneos')).toBe(true);
    expect(v.factible).toBe(false);
  });
});

describe('Economía (P06)', () => {
  it('coincide con Evaluacion_economica.csv', () => {
    for (const e of REF.economia) {
      const t = base.tratamientos.find((x) => x.Equipo === e.Equipo)!;
      const r = evaluar(t, base.cohorteGlobal!.cohorte);
      expect(r.avisos).toBe(e.Avisos_cerrados_escenario);
      expect(r.H0!).toBeCloseTo(e.H0_h, 6);
      expect(r.C0!).toBe(e.C0_CLP);
      expect(r.H1!).toBeCloseTo(e.H1_h, 6);
      expect(Math.abs(r.beneficio! - e.Beneficio_neto_anual_CLP)).toBeLessThanOrEqual(TOL_CLP);
    }
  });
  it('rf=0 y rd=0: H1=H0; sin tratamiento beneficio 0; con costo, negativo', () => {
    const r = calcEconomia(10, 1000, { rf: 0, rd: 0, s: 0.5, m: 100, Ctrat: 0 });
    expect(r.H1).toBe(10);
    expect(r.beneficio).toBe(0);
    expect(calcEconomia(10, 1000, { rf: 0, rd: 0, s: 0.5, m: 100, Ctrat: 50 }).beneficio).toBe(-50);
  });
  it('supuesto ausente: No estimable; cero válido calcula', () => {
    const t = base.tratamientos[0];
    expect(evaluar(t, base.cohorteGlobal!.cohorte, { ...t.supuestos, m: null }).beneficio).toBeNull();
    expect(evaluar(t, base.cohorteGlobal!.cohorte, { ...t.supuestos, Ctrat: 0 }).beneficio).not.toBeNull();
  });
});

describe('Fuentes faltantes', () => {
  it('sin parte de operación no se inventa disponibilidad', () => {
    const r = runEngine(cargarCaso(['02']), { aplicarLote: false });
    expect(r.indicadores.every((i) => i.disponibilidad.valor === null)).toBe(true);
    expect(r.cohorteGlobal!.N).toBe(600);
  });
  it('solo historial: cohorte y Pareto disponibles', () => {
    const r = runEngine(cargarCaso(['01', '02', '03', '04', '05', '06', '07']), { aplicarLote: true });
    expect(r.loteAplicado).toBe(false);
    expect(r.modos.length).toBe(17);
    expect(r.criticidad).toEqual([]);
  });
});

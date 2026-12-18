import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cargarCaso, TOL_H, TOL_CLP } from './helpers';
import { runEngine, controlesGenerales } from '../src/core/engine';
import { pareto } from '../src/core/pareto';
import { evaluar } from '../src/core/economy';
import { asignacionInicial, validarPrograma } from '../src/core/planning';
import { validarProyecto } from '../src/core/project';

// Caso del grupo (public/data) contra los valores del Excel validado del grupo.
const DIR = join(__dirname, '..', 'public', 'data');
const REF = JSON.parse(readFileSync(join(__dirname, 'referencia', 'grupo', 'referencia.json'), 'utf-8'));
const src = cargarCaso([], DIR);
const base = runEngine(src, { aplicarLote: false });
const lote = runEngine(src, { aplicarLote: true });
const tol = (k: string) => (k.includes('CLP') ? TOL_CLP : k.includes('_h') ? TOL_H : 0);

describe('Caso del grupo vs Excel', () => {
  it('controles base coinciden (salvo tratados: regla distinta documentada)', () => {
    const c = controlesGenerales(base);
    for (const [k, v] of Object.entries(REF.base as Record<string, number>)) {
      if (k === 'tratados') continue;
      expect(Math.abs((c[k] as number) - v), k).toBeLessThanOrEqual(tol(k));
    }
    // La plataforma excluye las 106 OT con fin < inicio (guía P01); el Excel las conserva.
    expect(c.tratados).toBe(REF.base.brutos - REF.base.excluidos_cronologia);
  });
  it('base + lote coincide con la predicción del Excel', () => {
    const c = controlesGenerales(lote);
    for (const [k, v] of Object.entries(REF.base_mas_lote as Record<string, number>)) expect(Math.abs((c[k] as number) - v), k).toBeLessThanOrEqual(tol(k));
  });
  it('detención > duración, cortes y líderes', () => {
    expect(base.calidad!.conteos.detencion_mayor_duracion).toBe(REF.incidencias_base_tratada.detencion_mayor_duracion);
    expect(base.jk!.corteN!).toBeCloseTo(REF.corte_Jack_Knife_N, 9);
    expect(base.jk!.corteD!).toBeCloseTo(REF.corte_Jack_Knife_h_por_falla, 9);
    for (const k of ['Avisos', 'Detencion_h', 'Costo_CLP'] as const) expect(pareto(base.modos, k).filas[0].Modo_falla).toBe(REF.lideres_pareto[k]);
  });
  it('pilotos, criticidad, backlog y economía', () => {
    for (const e of REF.pilotos) {
      const i = base.indicadores.find((x) => x.Equipo === e.Equipo)!;
      expect(i.eventos).toBe(e.Fallas_confirmadas);
      expect(i.tasa.valor!).toBeCloseTo(e.Tasa_por_1000_h, 9);
      expect(i.disponibilidad.valor!).toBeCloseTo(e.Disponibilidad_fraccion, 9);
    }
    for (const e of REF.criticidad) {
      const x = base.criticidad.find((y) => y.Equipo === e.Equipo)!;
      expect([x.eventos, x.riesgo, x.clase, x.escalar ? 'Sí' : 'No']).toEqual([e.Avisos_escenario, e.Riesgo, e.Clase, e.Escalar_S_o_A_5]);
    }
    for (const e of REF.backlog) expect(base.backlog.find((b) => b.Especialidad === e.Especialidad)).toMatchObject({ HH_total: e.HH_total, HH_listas: e.HH_listas, Capacidad_semanal_HH: e.Capacidad_semanal_HH });
    for (const e of REF.economia) {
      const r = evaluar(base.tratamientos.find((t) => t.Equipo === e.Equipo && t.Modo_escenario === e.Modo_escenario)!, base.cohorteGlobal!.cohorte);
      expect(r.H0!).toBeCloseTo(e.H0_h, 6);
      expect(Math.abs(r.beneficio! - e.Beneficio_neto_anual_CLP)).toBeLessThanOrEqual(TOL_CLP);
    }
  });
  it('el programa del Excel es factible en la plataforma', () => {
    const ids = REF.programa.map((p: { OT_simulada: string }) => p.OT_simulada);
    const v = validarPrograma(base.cartera, base.capacidad, asignacionInicial(base.cartera, ids));
    expect(v.problemas).toEqual([]);
    expect(v.HHtotal).toBe(24);
  });
  it('el proyecto importado desde el Excel es válido', () => {
    const v = validarProyecto(JSON.parse(readFileSync(join(DIR, 'proyecto_inicial.json'), 'utf-8')));
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(v.proyecto.fmeca.map((f) => f.id)).toEqual(['M-01', 'M-02']);
      const val = validarPrograma(base.cartera, base.capacidad, v.proyecto.asignaciones!);
      expect(val.factible).toBe(true);
    }
  });
});

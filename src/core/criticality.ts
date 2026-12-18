// P04 · Matriz de criticidad de escenarios (CSV 01 + CSV 03).
import { parseNum, type RawRow } from './parse';
import { eventosConfirmados } from './indicators';

export function nivelFrecuencia(eventos: number): number {
  if (eventos <= 0) return 1;
  if (eventos === 1) return 2;
  if (eventos === 2) return 3;
  if (eventos <= 4) return 4;
  return 5;
}

export type Clase = 'Bajo' | 'Medio' | 'Alto' | 'Crítico';

export function claseRiesgo(r: number): Clase {
  if (r <= 4) return 'Bajo';
  if (r <= 9) return 'Medio';
  if (r <= 15) return 'Alto';
  return 'Crítico';
}

export const ESCALA_TXT = 'Frecuencia por eventos confirmados del equipo y modo en 2025: 0→1, 1→2, 2→3, 3-4→4, ≥5→5. Riesgo = frecuencia × máx(Seguridad, Ambiente, Producción). Clases: 1-4 Bajo, 5-9 Medio, 10-15 Alto, 16-25 Crítico. Seguridad o Ambiente = 5 exige escalamiento.';

export interface Escenario {
  Equipo: string;
  Unidad: string;
  Area: string;
  Tipo_equipo: string;
  Criticidad_ABC: string;
  Funcion: string;
  Estandar: string;
  Redundancia: string;
  Modo_escenario: string;
  Consecuencia_simulada: string;
  eventos: number;
  registros: RawRow[];
  frecuencia: number;
  S: number | null;
  A: number | null;
  P: number | null;
  consecuenciaMax: number | null;
  riesgo: number | null;
  clase: Clase | null;
  escalar: boolean;
}

export function calcCriticidad(maestro: RawRow[], fallas: RawRow[] | null): Escenario[] {
  return maestro.map((m) => {
    const n = m.norm;
    const reg = fallas ? eventosConfirmados(fallas, n.Equipo, n.Modo_escenario) : [];
    const num = (v: string) => {
      const x = parseNum(v);
      return x === null || Number.isNaN(x) ? null : x;
    };
    const S = num(n.Seguridad_1_a_5);
    const A = num(n.Ambiente_1_a_5);
    const P = num(n['Producción_1_a_5']);
    const sev = [S, A, P].filter((x): x is number => x !== null);
    const consecuenciaMax = sev.length === 3 ? Math.max(...sev) : null;
    const frecuencia = nivelFrecuencia(reg.length);
    const riesgo = consecuenciaMax !== null && fallas ? frecuencia * consecuenciaMax : null;
    return {
      Equipo: n.Equipo,
      Unidad: n.Unidad ?? '',
      Area: n['Área'] ?? '',
      Tipo_equipo: n.Tipo_equipo ?? '',
      Criticidad_ABC: n.Criticidad ?? '',
      Funcion: n['Función'] ?? '',
      Estandar: n['Estándar'] ?? '',
      Redundancia: n.Redundancia ?? '',
      Modo_escenario: n.Modo_escenario,
      Consecuencia_simulada: n.Consecuencia_simulada ?? '',
      eventos: reg.length,
      registros: reg,
      frecuencia,
      S,
      A,
      P,
      consecuenciaMax,
      riesgo,
      clase: riesgo !== null ? claseRiesgo(riesgo) : null,
      escalar: S === 5 || A === 5,
    };
  });
}

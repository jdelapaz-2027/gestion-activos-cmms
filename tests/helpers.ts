import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSource, SOURCES, SOURCE_KEYS, type SourceSet } from '../src/core/sources';

export const DATA = join(__dirname, 'fixtures', 'caso02');
export const REF = join(__dirname, 'referencia', 'caso02');

export function cargarCaso(omitir: string[] = [], dir = DATA): SourceSet {
  const s: SourceSet = {};
  for (const k of SOURCE_KEYS) {
    if (omitir.includes(k)) continue;
    const name = SOURCES[k].name;
    s[k] = loadSource(k, readFileSync(join(dir, name), 'utf-8'), name);
  }
  return s;
}

export const referencia = JSON.parse(readFileSync(join(REF, 'Resultados_esperados.json'), 'utf-8'));

export function leerRefCsv(name: string): Record<string, string>[] {
  const txt = readFileSync(join(REF, name), 'utf-8').replace(/^\uFEFF/, '').trim();
  const [h, ...rows] = txt.split(/\r?\n/);
  const cols = h.split(',');
  return rows.map((r) => Object.fromEntries(r.split(',').map((v, i) => [cols[i], v])));
}

/** Tolerancias declaradas: sumas y cortes 1e-6; dinero 1 CLP */
export const TOL_H = 1e-6;
export const TOL_CLP = 1;

import type { SourceSet } from '../core/sources';
import type { EngineResult } from '../core/engine';
import type { Proyecto } from '../core/project';

export interface Ctx {
  src: SourceSet;
  res: EngineResult;
  base: EngineResult; // siempre sin lote, sin filtro
  conLote: EngineResult; // siempre con lote, sin filtro
  p: Proyecto;
  setP: (fn: (p: Proyecto) => Proyecto) => void;
  referencia: Record<string, unknown> | null;
  setReferencia: (r: Record<string, unknown> | null, nombre: string) => void;
  referenciaNombre: string;
  ir: (vista: string) => void;
}

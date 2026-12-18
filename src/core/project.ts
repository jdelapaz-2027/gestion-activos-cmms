// Proyecto local: decisiones del equipo, supuestos editados y programa. Exportable a JSON con versión de esquema.
import type { Supuestos } from './economy';
import type { Asignacion } from './planning';
import type { Respuestas } from './rcm';
import type { Filtro } from './cohort';

export const SCHEMA_VERSION = 1;

export type EstadoValidacion = 'Dato de fuente' | 'Decisión del equipo' | 'Supuesto pendiente de validación' | 'Validado';

export interface FichaFMECA {
  id: string;
  Equipo: string;
  funcion: string;
  estandar: string;
  fallaFuncional: string;
  modo: string;
  efecto: string;
  consecuencia: string;
  controles: string;
  fuente: string;
  incertidumbre: string;
  estado: EstadoValidacion;
  rcm: Respuestas;
  accion: string;
  tarea: string;
  senal: string;
  umbral: string;
  intervalo: string;
  intervaloPropuesto: boolean;
  datosFaltantes: string;
  ot: string;
}

export interface DetalleOT {
  fmecaId: string;
  alcance: string;
  secuencia: string;
  competencias: string;
  materiales: string;
  permisos: string;
  aceptacion: string;
  responsable: string;
}

export interface FichaSeguimiento {
  id: string;
  tipo: 'Efecto' | 'Ejecución';
  nombre: string;
  formula: string;
  fuente: string;
  unidad: string;
  lineaBase: string;
  meta: string;
  responsable: string;
  plazo: string;
  frecuencia: string;
  accionDesvio: string;
  ejecucionObservada: string;
}

export interface Proyecto {
  schemaVersion: number;
  nombre: string;
  guardado: string;
  fuentes: { archivo: string; hash: string; filas: number }[];
  aplicarLote: boolean;
  filtro: Filtro;
  fmeca: FichaFMECA[];
  otDetalle: Record<string, DetalleOT>;
  asignaciones: Asignacion[] | null;
  supuestos: Record<string, Supuestos>;
  seguimiento: FichaSeguimiento[];
  notas: string;
}

export function fichaVacia(id: string, Equipo = ''): FichaFMECA {
  return { id, Equipo, funcion: '', estandar: '', fallaFuncional: '', modo: '', efecto: '', consecuencia: '', controles: '', fuente: '', incertidumbre: '', estado: 'Supuesto pendiente de validación', rcm: {}, accion: '', tarea: '', senal: '', umbral: '', intervalo: '', intervaloPropuesto: true, datosFaltantes: '', ot: '' };
}

export function seguimientoInicial(): FichaSeguimiento[] {
  const v = { fuente: '', unidad: '', lineaBase: '', meta: '', responsable: '', plazo: '', frecuencia: '', accionDesvio: '', ejecucionObservada: 'Sin ejecución observada: el programa es una propuesta' };
  return [
    { id: 'SEG-01', tipo: 'Efecto', nombre: '', formula: '', ...v },
    { id: 'SEG-02', tipo: 'Ejecución', nombre: '', formula: '', ...v },
  ];
}

export function proyectoVacio(): Proyecto {
  return {
    schemaVersion: SCHEMA_VERSION,
    nombre: 'Proyecto Gestión de Activos',
    guardado: '',
    fuentes: [],
    aplicarLote: false,
    filtro: { areas: [], familias: [], equipos: [] },
    fmeca: [],
    otDetalle: {},
    asignaciones: null,
    supuestos: {},
    seguimiento: seguimientoInicial(),
    notas: '',
  };
}

/** Valida la estructura al abrir un JSON. Devuelve el proyecto normalizado o la lista de errores. */
export function validarProyecto(data: unknown): { ok: true; proyecto: Proyecto } | { ok: false; errores: string[] } {
  const e: string[] = [];
  if (typeof data !== 'object' || data === null) return { ok: false, errores: ['El archivo no contiene un objeto JSON'] };
  const d = data as Record<string, unknown>;
  if (d.schemaVersion !== SCHEMA_VERSION) e.push(`Versión de esquema ${String(d.schemaVersion)} no soportada (se espera ${SCHEMA_VERSION})`);
  if (!Array.isArray(d.fmeca)) e.push('Falta la lista fmeca');
  if (!Array.isArray(d.seguimiento)) e.push('Falta la lista seguimiento');
  if (typeof d.supuestos !== 'object' || d.supuestos === null) e.push('Falta el objeto supuestos');
  if (d.asignaciones !== null && !Array.isArray(d.asignaciones)) e.push('asignaciones debe ser lista o null');
  if (e.length) return { ok: false, errores: e };
  // Restituir supuestos: null se mantiene como ausencia, nunca como cero
  const supuestos: Record<string, Supuestos> = {};
  for (const [k, v] of Object.entries(d.supuestos as Record<string, Record<string, unknown>>)) {
    const n = (x: unknown) => (x === null || x === undefined || x === '' ? null : Number(x));
    supuestos[k] = { rf: n(v.rf), rd: n(v.rd), s: n(v.s), m: n(v.m), Ctrat: n(v.Ctrat) };
  }
  const base = proyectoVacio();
  return {
    ok: true,
    proyecto: {
      ...base,
      ...(d as unknown as Proyecto),
      supuestos,
      fmeca: (d.fmeca as FichaFMECA[]).map((f) => ({ ...fichaVacia(f.id), ...f, rcm: f.rcm ?? {} })),
      filtro: { ...base.filtro, ...((d.filtro as Filtro) ?? {}) },
      otDetalle: (d.otDetalle as Record<string, DetalleOT>) ?? {},
    },
  };
}

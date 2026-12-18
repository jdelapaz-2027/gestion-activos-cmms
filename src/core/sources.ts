// Catálogo de las ocho fuentes y qué funciones dependen de cada una.
import { parseCsvText, hashText, type ParsedFile } from './parse';

export type SourceKey = '00' | '01' | '02' | '03' | '04' | '05' | '06' | '07';

export const SOURCES: Record<SourceKey, { name: string; uso: string; requeridos: string[] }> = {
  '00': {
    name: '00_Descarga_CMMS.csv',
    uso: 'Historial: calidad, cohorte, Pareto, Jack Knife, H0 y C0 económicos',
    requeridos: ['OT', 'Aviso', 'Fecha_creación', 'Fecha_inicio', 'Fecha_fin', 'Equipo', 'Tipo_mantenimiento', 'Planificado', 'Modo_falla', 'Estado', 'Downtime_h', 'Costo_total_CLP', 'Duración_OT_h'],
  },
  '01': { name: '01_Maestro_activos.csv', uso: 'Función, estándar, escenario y severidades (criticidad, FMECA)', requeridos: ['Equipo', 'Modo_escenario', 'Seguridad_1_a_5', 'Ambiente_1_a_5', 'Producción_1_a_5'] },
  '02': { name: '02_Parte_operacion.csv', uso: 'Exposición: tasa, MTBF y disponibilidad', requeridos: ['Equipo', 'Mes', 'Horas_requeridas', 'Horas_marcha', 'Horas_indisponibles_en_ventana'] },
  '03': { name: '03_Fallas_confirmadas.csv', uso: 'Eventos confirmados: confiabilidad y frecuencia de escenarios', requeridos: ['Aviso', 'Equipo', 'Fecha_hora_ocurrencia', 'Modo_falla'] },
  '04': { name: '04_Cartera_OT.csv', uso: 'Backlog, programa y detalle de OT', requeridos: ['OT_simulada', 'Especialidad', 'Tecnicos_simultaneos', 'Duracion_h', 'HH_pendientes'] },
  '05': { name: '05_Capacidad_semanal.csv', uso: 'Capacidad neta y técnicos simultáneos', requeridos: ['Fecha', 'Especialidad', 'Max_tecnicos_simultaneos', 'Capacidad_neta_HH'] },
  '06': { name: '06_Tratamientos.csv', uso: 'Supuestos de la evaluación económica', requeridos: ['Equipo', 'Modo_escenario', 'Reduccion_frecuencia_fraccion'] },
  '07': { name: '07_Lote_prueba.csv', uso: 'Lote de actualización del historial (se agrega en copia)', requeridos: ['OT', 'Aviso', 'Equipo'] },
};

export const SOURCE_KEYS = Object.keys(SOURCES) as SourceKey[];

export interface LoadedSource extends ParsedFile {
  key: SourceKey;
  hash: string;
  missingColumns: string[];
}

export type SourceSet = Partial<Record<SourceKey, LoadedSource>>;

/** Identifica la fuente por el prefijo del nombre de archivo (00_ ... 07_). */
export function keyFromFilename(name: string): SourceKey | null {
  const base = name.split(/[\\/]/).pop() ?? name;
  const m = /^(0[0-7])[_\- ]/.exec(base);
  return m ? (m[1] as SourceKey) : null;
}

export function loadSource(key: SourceKey, text: string, file: string): LoadedSource {
  const parsed = parseCsvText(text, file);
  const missingColumns = SOURCES[key].requeridos.filter((c) => !parsed.headers.includes(c));
  return { ...parsed, key, hash: hashText(text), missingColumns };
}

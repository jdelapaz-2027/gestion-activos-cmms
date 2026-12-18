// P01 · Importación y control de calidad del historial (CSV 00 + lote 07 opcional).
import { parseDateDMY, parseNum, isValidDate, type RawRow } from './parse';

export interface HistRow {
  src: RawRow;
  OT: string;
  Aviso: string;
  Equipo: string;
  Unidad: string;
  Area: string;
  Tipo_equipo: string;
  Criticidad: string;
  Tipo_mantenimiento: string;
  Planificado: string;
  Modo_falla: string;
  Estado: string;
  creacion: Date | null;
  inicio: Date | null;
  fin: Date | null;
  Downtime_h: number | null;
  Costo_total_CLP: number | null;
  Duracion_OT_h: number | null;
  Horas_mano_obra: number | null;
  flags: string[];
}

export interface Observacion {
  archivo: string;
  linea: number;
  OT: string;
  Aviso: string;
  categoria: 'Duplicado exacto' | 'Excluida: fin anterior a inicio' | 'Sin fecha de fin' | 'Inicio igual a fin' | 'Detención mayor que duración' | 'Dato ausente' | 'Fecha inválida' | 'Número inválido' | 'OT repetida con datos distintos';
  detalle: string;
  afecta: string;
}

export interface QualityResult {
  originales: RawRow[];
  duplicados: RawRow[];
  excluidos: RawRow[];
  tratados: HistRow[];
  observaciones: Observacion[];
  conteos: {
    brutos: number;
    duplicados_exactos: number;
    excluidos_cronologia: number;
    tratados: number;
    sin_fecha_fin: number;
    inicio_fin_iguales: number;
    detencion_mayor_duracion: number;
  };
}

const NUM_FIELDS = ['Downtime_h', 'Horas_mano_obra', 'Costo_repuestos_CLP', 'Costo_externo_CLP', 'Costo_total_CLP', 'Duración_OT_h'];
const DATE_FIELDS = ['Fecha_creación', 'Fecha_inicio', 'Fecha_fin'];

/** Clave de duplicado exacto: todos los campos de negocio normalizados, sin archivo ni línea. */
export function businessKey(r: RawRow): string {
  return JSON.stringify(Object.keys(r.norm).sort().map((k) => [k, r.norm[k]]));
}

function toDate(v: string): Date | null {
  const d = parseDateDMY(v);
  return isValidDate(d as Date) ? (d as Date) : null;
}

function toNum(v: string): number | null {
  const n = parseNum(v);
  return n === null || Number.isNaN(n) ? null : n;
}

export function processHistory(rows: RawRow[]): QualityResult {
  const observaciones: Observacion[] = [];
  const seen = new Set<string>();
  const unicos: RawRow[] = [];
  const duplicados: RawRow[] = [];
  const obs = (r: RawRow, categoria: Observacion['categoria'], detalle: string, afecta: string) =>
    observaciones.push({ archivo: r.file, linea: r.line, OT: r.norm.OT ?? '', Aviso: r.norm.Aviso ?? '', categoria, detalle, afecta });

  // 1. Duplicados exactos (se cuenta una vez el primer registro)
  for (const r of rows) {
    const k = businessKey(r);
    if (seen.has(k)) {
      duplicados.push(r);
      obs(r, 'Duplicado exacto', 'Copia idéntica de un registro anterior en todos los campos de negocio', 'Se retira de la base tratada; se cuenta una vez');
    } else {
      seen.add(k);
      unicos.push(r);
    }
  }

  // 2. Misma OT con datos distintos: se marca para revisión, no se elimina
  const porOT = new Map<string, RawRow[]>();
  for (const r of unicos) {
    const ot = r.norm.OT;
    if (!ot) continue;
    porOT.set(ot, [...(porOT.get(ot) ?? []), r]);
  }
  for (const [ot, lista] of porOT) {
    if (lista.length > 1)
      for (const r of lista) obs(r, 'OT repetida con datos distintos', `La OT ${ot} aparece ${lista.length} veces con valores diferentes`, 'Requiere revisión; se conserva');
  }

  // 3. Cronología invertida
  const excluidos: RawRow[] = [];
  const tratados: HistRow[] = [];
  for (const r of unicos) {
    const n = r.norm;
    for (const f of DATE_FIELDS) {
      if (n[f] && !isValidDate(parseDateDMY(n[f]) as Date)) obs(r, 'Fecha inválida', `${f} = "${n[f]}" no cumple DD-MM-AAAA HH:mm`, 'Cohorte, cierre y duración');
    }
    for (const f of NUM_FIELDS) {
      if (n[f] !== undefined && n[f] !== '' && Number.isNaN(parseNum(n[f]))) obs(r, 'Número inválido', `${f} = "${n[f]}"`, 'Sumas de horas o costos');
    }
    const inicio = toDate(n['Fecha_inicio']);
    const fin = toDate(n['Fecha_fin']);
    if (inicio && fin && fin.getTime() < inicio.getTime()) {
      excluidos.push(r);
      obs(r, 'Excluida: fin anterior a inicio', `Inicio ${n['Fecha_inicio']} · Fin ${n['Fecha_fin']}`, 'Excluida de la base tratada');
      continue;
    }
    const h: HistRow = {
      src: r,
      OT: n.OT ?? '',
      Aviso: n.Aviso ?? '',
      Equipo: n.Equipo ?? '',
      Unidad: n.Unidad ?? '',
      Area: n['Área'] ?? '',
      Tipo_equipo: n.Tipo_equipo ?? '',
      Criticidad: n.Criticidad ?? '',
      Tipo_mantenimiento: n.Tipo_mantenimiento ?? '',
      Planificado: n.Planificado ?? '',
      Modo_falla: n.Modo_falla ?? '',
      Estado: n.Estado ?? '',
      creacion: toDate(n['Fecha_creación']),
      inicio,
      fin,
      Downtime_h: toNum(n.Downtime_h),
      Costo_total_CLP: toNum(n.Costo_total_CLP),
      Duracion_OT_h: toNum(n['Duración_OT_h']),
      Horas_mano_obra: toNum(n.Horas_mano_obra),
      flags: [],
    };
    if (!n['Fecha_fin']) {
      h.flags.push('sin_fin');
      obs(r, 'Sin fecha de fin', `Estado ${h.Estado || '(vacío)'}`, 'No cumple cierre: puede quedar en pendientes');
    } else if (inicio && fin && inicio.getTime() === fin.getTime()) {
      h.flags.push('inicio_igual_fin');
      obs(r, 'Inicio igual a fin', `Inicio y fin ${n['Fecha_inicio']}`, 'Duración calendario cero; se conserva');
    }
    if (h.Downtime_h !== null && h.Duracion_OT_h !== null && h.Downtime_h > h.Duracion_OT_h) {
      h.flags.push('det_mayor_dur');
      obs(r, 'Detención mayor que duración', `Detención ${h.Downtime_h} h > duración OT ${h.Duracion_OT_h} h`, 'Se conservan las horas registradas; la sensibilidad es un análisis aparte');
    }
    const ausentes = ['Equipo', 'Tipo_mantenimiento', 'Estado', 'Fecha_creación', 'Fecha_inicio'].filter((f) => !n[f]);
    if (h.Tipo_mantenimiento === 'Correctivo') {
      if (!n.Modo_falla) ausentes.push('Modo_falla');
      if (!n.Downtime_h) ausentes.push('Downtime_h');
      if (!n.Costo_total_CLP) ausentes.push('Costo_total_CLP');
    }
    if (ausentes.length) obs(r, 'Dato ausente', ausentes.join(', '), 'Cálculos que usan esos campos; no se reemplaza por cero');
    tratados.push(h);
  }

  return {
    originales: rows,
    duplicados,
    excluidos,
    tratados,
    observaciones,
    conteos: {
      brutos: rows.length,
      duplicados_exactos: duplicados.length,
      excluidos_cronologia: excluidos.length,
      tratados: tratados.length,
      sin_fecha_fin: tratados.filter((t) => t.flags.includes('sin_fin')).length,
      inicio_fin_iguales: tratados.filter((t) => t.flags.includes('inicio_igual_fin')).length,
      detencion_mayor_duracion: tratados.filter((t) => t.flags.includes('det_mayor_dur')).length,
    },
  };
}

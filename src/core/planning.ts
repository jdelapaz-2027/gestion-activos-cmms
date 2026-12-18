// P05 · Backlog, programa semanal y factibilidad.
import { hhmmToMin, minToHhmm, parseNum, type RawRow } from './parse';

export interface OT {
  id: string;
  Equipo: string;
  Alcance: string;
  Especialidad: string;
  tecnicos: number;
  duracion: number;
  HH_pendientes: number;
  fechaVentana: string;
  desde: number; // min
  hasta: number;
  fechaLimite: string;
  prioridad: string;
  materiales: boolean;
  permisos: boolean;
  alcanceListo: boolean;
  lista: boolean;
  src: RawRow;
}

export interface CapacidadDia {
  fecha: string;
  Especialidad: string;
  maxTecnicos: number;
  turnoDesde: number;
  turnoHasta: number;
  capacidadHH: number;
}

const si = (v: string) => /^s[ií]$/i.test((v ?? '').trim());
const num = (v: string) => {
  const n = parseNum(v);
  return n === null || Number.isNaN(n) ? 0 : n;
};

export function leerCartera(rows: RawRow[]): OT[] {
  return rows.map((r) => {
    const n = r.norm;
    const materiales = si(n.Materiales_listos);
    const permisos = si(n.Permisos_listos);
    const alcanceListo = si(n.Alcance_listo);
    return {
      id: n.OT_simulada,
      Equipo: n.Equipo,
      Alcance: n.Alcance_preliminar ?? '',
      Especialidad: n.Especialidad,
      tecnicos: num(n.Tecnicos_simultaneos),
      duracion: num(n.Duracion_h),
      HH_pendientes: num(n.HH_pendientes),
      fechaVentana: n.Fecha_ventana,
      desde: hhmmToMin(n.Desde) ?? 0,
      hasta: hhmmToMin(n.Hasta) ?? 0,
      fechaLimite: n.Fecha_limite,
      prioridad: n.Prioridad_registrada ?? '',
      materiales,
      permisos,
      alcanceListo,
      lista: materiales && permisos && alcanceListo,
      src: r,
    };
  });
}

export function leerCapacidad(rows: RawRow[]): CapacidadDia[] {
  return rows.map((r) => ({
    fecha: r.norm.Fecha,
    Especialidad: r.norm.Especialidad,
    maxTecnicos: num(r.norm.Max_tecnicos_simultaneos),
    turnoDesde: hhmmToMin(r.norm.Turno_desde) ?? 0,
    turnoHasta: hhmmToMin(r.norm.Turno_hasta) ?? 24 * 60,
    capacidadHH: num(r.norm.Capacidad_neta_HH),
  }));
}

export interface BacklogFila {
  Especialidad: string;
  HH_total: number;
  HH_listas: number;
  Capacidad_semanal_HH: number;
  Semanas_backlog: number | null;
  Semanas_backlog_listo: number | null;
}

export function calcBacklog(ots: OT[], cap: CapacidadDia[]): BacklogFila[] {
  const esp = [...new Set([...cap.map((c) => c.Especialidad), ...ots.map((o) => o.Especialidad)])];
  return esp.map((e) => {
    const total = ots.filter((o) => o.Especialidad === e).reduce((s, o) => s + o.HH_pendientes, 0);
    const listas = ots.filter((o) => o.Especialidad === e && o.lista).reduce((s, o) => s + o.HH_pendientes, 0);
    const capS = cap.filter((c) => c.Especialidad === e).reduce((s, c) => s + c.capacidadHH, 0);
    return {
      Especialidad: e,
      HH_total: total,
      HH_listas: listas,
      Capacidad_semanal_HH: capS,
      Semanas_backlog: capS > 0 ? total / capS : null,
      Semanas_backlog_listo: capS > 0 ? listas / capS : null,
    };
  });
}

export type EstadoOT = 'Programada' | 'Diferida' | 'Retenida';

export interface Asignacion {
  id: string;
  estado: EstadoOT;
  fecha: string;
  inicio: string; // HH:mm
  motivo: string;
  accion: string;
}

export interface Problema {
  tipo: 'Preparación' | 'Fecha' | 'Ventana' | 'Plazo' | 'Turno' | 'HH' | 'Capacidad HH' | 'Técnicos simultáneos';
  mensaje: string;
  OTs: string[];
}

export interface ValidacionPrograma {
  programadas: { ot: OT; asig: Asignacion; inicio: number; fin: number; HH: number }[];
  problemas: Problema[];
  porDia: { fecha: string; Especialidad: string; HH: number; capacidad: number; picoTecnicos: number; maxTecnicos: number }[];
  HHtotal: number;
  factible: boolean;
}

/** Sin programa por defecto: el programa viene del proyecto (Excel importado) o lo arma el usuario. */
export function asignacionInicial(ots: OT[], programadas: string[] = []): Asignacion[] {
  return ots.map((o) => ({
    id: o.id,
    estado: programadas.includes(o.id) ? 'Programada' : o.lista ? 'Diferida' : 'Retenida',
    fecha: o.fechaVentana,
    inicio: minToHhmm(o.desde),
    motivo: programadas.includes(o.id) ? '' : o.lista ? 'Lista; sin programar' : faltantes(o).join(', ') + ' pendiente(s)',
    accion: programadas.includes(o.id) ? '' : o.lista ? 'Reevaluar en la próxima semana' : 'Completar preparación antes de programar',
  }));
}

export function faltantes(o: OT): string[] {
  const f: string[] = [];
  if (!o.materiales) f.push('Materiales');
  if (!o.permisos) f.push('Permisos');
  if (!o.alcanceListo) f.push('Alcance');
  return f;
}

export function validarPrograma(ots: OT[], cap: CapacidadDia[], asignaciones: Asignacion[]): ValidacionPrograma {
  const problemas: Problema[] = [];
  const programadas = asignaciones
    .filter((a) => a.estado === 'Programada')
    .map((a) => {
      const ot = ots.find((o) => o.id === a.id)!;
      const inicio = hhmmToMin(a.inicio) ?? ot.desde;
      return { ot, asig: a, inicio, fin: inicio + ot.duracion * 60, HH: ot.tecnicos * ot.duracion };
    })
    .filter((p) => p.ot);

  for (const p of programadas) {
    const { ot, asig } = p;
    if (!ot.lista) problemas.push({ tipo: 'Preparación', mensaje: `${ot.id}: falta ${faltantes(ot).join(', ')}`, OTs: [ot.id] });
    if (asig.fecha !== ot.fechaVentana) problemas.push({ tipo: 'Fecha', mensaje: `${ot.id}: programada el ${asig.fecha}, su ventana es el ${ot.fechaVentana}`, OTs: [ot.id] });
    if (p.inicio < ot.desde || p.fin > ot.hasta)
      problemas.push({ tipo: 'Ventana', mensaje: `${ot.id}: ${minToHhmm(p.inicio)}-${minToHhmm(p.fin)} fuera de la ventana ${minToHhmm(ot.desde)}-${minToHhmm(ot.hasta)}`, OTs: [ot.id] });
    if (asig.fecha > ot.fechaLimite) problemas.push({ tipo: 'Plazo', mensaje: `${ot.id}: fecha ${asig.fecha} posterior al límite ${ot.fechaLimite}`, OTs: [ot.id] });
    const c = cap.find((x) => x.fecha === asig.fecha && x.Especialidad === ot.Especialidad);
    if (!c) problemas.push({ tipo: 'Turno', mensaje: `${ot.id}: sin capacidad declarada de ${ot.Especialidad} el ${asig.fecha}`, OTs: [ot.id] });
    else if (p.inicio < c.turnoDesde || p.fin > c.turnoHasta)
      problemas.push({ tipo: 'Turno', mensaje: `${ot.id}: ${minToHhmm(p.inicio)}-${minToHhmm(p.fin)} fuera del turno ${minToHhmm(c.turnoDesde)}-${minToHhmm(c.turnoHasta)}`, OTs: [ot.id] });
    if (Math.abs(p.HH - ot.HH_pendientes) > 1e-9)
      problemas.push({ tipo: 'HH', mensaje: `${ot.id}: técnicos × duración = ${p.HH} HH no coincide con HH_pendientes = ${ot.HH_pendientes}`, OTs: [ot.id] });
  }

  const porDia: ValidacionPrograma['porDia'] = [];
  const claves = new Set([...cap.map((c) => `${c.fecha}|${c.Especialidad}`), ...programadas.map((p) => `${p.asig.fecha}|${p.ot.Especialidad}`)]);
  for (const k of [...claves].sort()) {
    const [fecha, esp] = k.split('|');
    const c = cap.find((x) => x.fecha === fecha && x.Especialidad === esp);
    const del = programadas.filter((p) => p.asig.fecha === fecha && p.ot.Especialidad === esp);
    const HH = del.reduce((s, p) => s + p.HH, 0);
    // Concurrencia por barrido de intervalos [inicio, fin)
    const evs = del.flatMap((p) => [
      { t: p.inicio, d: p.ot.tecnicos, id: p.ot.id },
      { t: p.fin, d: -p.ot.tecnicos, id: p.ot.id },
    ]).sort((a, b) => a.t - b.t || a.d - b.d);
    let cur = 0;
    let pico = 0;
    const activos = new Set<string>();
    let culpables: string[] = [];
    for (const e of evs) {
      cur += e.d;
      if (e.d > 0) activos.add(e.id);
      else activos.delete(e.id);
      if (cur > pico) {
        pico = cur;
        culpables = [...activos];
      }
    }
    const capHH = c?.capacidadHH ?? 0;
    const maxT = c?.maxTecnicos ?? 0;
    if (HH > capHH + 1e-9) problemas.push({ tipo: 'Capacidad HH', mensaje: `${fecha} ${esp}: ${HH} HH programadas > ${capHH} HH netas`, OTs: del.map((p) => p.ot.id) });
    if (pico > maxT) problemas.push({ tipo: 'Técnicos simultáneos', mensaje: `${fecha} ${esp}: pico de ${pico} técnicos > máximo ${maxT}`, OTs: culpables });
    porDia.push({ fecha, Especialidad: esp, HH, capacidad: capHH, picoTecnicos: pico, maxTecnicos: maxT });
  }

  return { programadas, problemas, porDia, HHtotal: programadas.reduce((s, p) => s + p.HH, 0), factible: problemas.length === 0 };
}

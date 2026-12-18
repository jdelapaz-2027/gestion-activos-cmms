// Recorrido de decisión RCM II (estructura estándar de Moubray).
// IMPORTANTE: contrastar con el Diagrama_RCM_II.pdf del curso antes de usar en la entrega.

export interface NodoRCM {
  id: string;
  pregunta: string;
  si: string; // id siguiente o salida
  no: string;
}

export interface SalidaRCM {
  id: string;
  texto: string;
  tipo: 'tarea' | 'defecto';
}

export const NODOS: Record<string, NodoRCM> = {
  H: { id: 'H', pregunta: '¿La pérdida de función causada por este modo será evidente para los operadores en condiciones normales?', si: 'S', no: 'H1' },
  S: { id: 'S', pregunta: '¿El modo causa una pérdida de función u otro daño que podría lesionar o matar a alguien, o infringir una norma ambiental?', si: 'S1', no: 'O' },
  O: { id: 'O', pregunta: '¿El modo tiene un efecto adverso directo sobre la capacidad operacional (producción, calidad, servicio o costos operacionales además de la reparación)?', si: 'O1', no: 'N1' },
  H1: { id: 'H1', pregunta: '(Oculta) ¿Es técnicamente factible y vale la pena una tarea a condición?', si: 'X_H1', no: 'H2' },
  H2: { id: 'H2', pregunta: '(Oculta) ¿Es técnicamente factible y vale la pena una tarea de reacondicionamiento cíclico?', si: 'X_H2', no: 'H3' },
  H3: { id: 'H3', pregunta: '(Oculta) ¿Es técnicamente factible y vale la pena una tarea de sustitución cíclica?', si: 'X_H3', no: 'H4' },
  H4: { id: 'H4', pregunta: '(Oculta) ¿Es técnicamente factible y vale la pena una tarea de búsqueda de fallas?', si: 'X_H4', no: 'H5' },
  H5: { id: 'H5', pregunta: '¿La falla múltiple podría afectar la seguridad o el medio ambiente?', si: 'X_RED_OBL', no: 'X_NINGUNO' },
  S1: { id: 'S1', pregunta: '(Seguridad/ambiente) ¿Es técnicamente factible y vale la pena una tarea a condición?', si: 'X_S1', no: 'S2' },
  S2: { id: 'S2', pregunta: '(Seguridad/ambiente) ¿Es técnicamente factible y vale la pena un reacondicionamiento cíclico?', si: 'X_S2', no: 'S3' },
  S3: { id: 'S3', pregunta: '(Seguridad/ambiente) ¿Es técnicamente factible y vale la pena una sustitución cíclica?', si: 'X_S3', no: 'S4' },
  S4: { id: 'S4', pregunta: '(Seguridad/ambiente) ¿Es técnicamente factible y vale la pena una combinación de tareas?', si: 'X_S4', no: 'X_RED_OBL' },
  O1: { id: 'O1', pregunta: '(Operacional) ¿Es técnicamente factible y vale la pena una tarea a condición?', si: 'X_O1', no: 'O2' },
  O2: { id: 'O2', pregunta: '(Operacional) ¿Es técnicamente factible y vale la pena un reacondicionamiento cíclico?', si: 'X_O2', no: 'O3' },
  O3: { id: 'O3', pregunta: '(Operacional) ¿Es técnicamente factible y vale la pena una sustitución cíclica?', si: 'X_O3', no: 'X_NINGUNO_RED' },
  N1: { id: 'N1', pregunta: '(No operacional) ¿Es técnicamente factible y vale la pena una tarea a condición?', si: 'X_N1', no: 'N2' },
  N2: { id: 'N2', pregunta: '(No operacional) ¿Es técnicamente factible y vale la pena un reacondicionamiento cíclico?', si: 'X_N2', no: 'N3' },
  N3: { id: 'N3', pregunta: '(No operacional) ¿Es técnicamente factible y vale la pena una sustitución cíclica?', si: 'X_N3', no: 'X_NINGUNO_RED' },
};

export const SALIDAS: Record<string, SalidaRCM> = {
  X_H1: { id: 'X_H1', texto: 'Tarea a condición (falla oculta)', tipo: 'tarea' },
  X_H2: { id: 'X_H2', texto: 'Tarea de reacondicionamiento cíclico (falla oculta)', tipo: 'tarea' },
  X_H3: { id: 'X_H3', texto: 'Tarea de sustitución cíclica (falla oculta)', tipo: 'tarea' },
  X_H4: { id: 'X_H4', texto: 'Tarea de búsqueda de fallas', tipo: 'tarea' },
  X_S1: { id: 'X_S1', texto: 'Tarea a condición', tipo: 'tarea' },
  X_S2: { id: 'X_S2', texto: 'Tarea de reacondicionamiento cíclico', tipo: 'tarea' },
  X_S3: { id: 'X_S3', texto: 'Tarea de sustitución cíclica', tipo: 'tarea' },
  X_S4: { id: 'X_S4', texto: 'Combinación de tareas', tipo: 'tarea' },
  X_O1: { id: 'X_O1', texto: 'Tarea a condición', tipo: 'tarea' },
  X_O2: { id: 'X_O2', texto: 'Tarea de reacondicionamiento cíclico', tipo: 'tarea' },
  X_O3: { id: 'X_O3', texto: 'Tarea de sustitución cíclica', tipo: 'tarea' },
  X_N1: { id: 'X_N1', texto: 'Tarea a condición', tipo: 'tarea' },
  X_N2: { id: 'X_N2', texto: 'Tarea de reacondicionamiento cíclico', tipo: 'tarea' },
  X_N3: { id: 'X_N3', texto: 'Tarea de sustitución cíclica', tipo: 'tarea' },
  X_RED_OBL: { id: 'X_RED_OBL', texto: 'Acción por defecto: rediseño obligatorio (escalar)', tipo: 'defecto' },
  X_NINGUNO: { id: 'X_NINGUNO', texto: 'Acción por defecto: ningún mantenimiento programado', tipo: 'defecto' },
  X_NINGUNO_RED: { id: 'X_NINGUNO_RED', texto: 'Acción por defecto: ningún mantenimiento programado (el rediseño puede ser deseable)', tipo: 'defecto' },
};

export type Respuestas = Record<string, { r: 'Sí' | 'No'; evidencia: string }>;

/** Recorre el árbol con las respuestas registradas. Devuelve la ruta y la salida (o la pregunta pendiente). */
export function recorrer(resp: Respuestas): { ruta: { nodo: NodoRCM; r: 'Sí' | 'No'; evidencia: string }[]; pendiente: NodoRCM | null; salida: SalidaRCM | null; consecuencia: string | null } {
  const ruta: { nodo: NodoRCM; r: 'Sí' | 'No'; evidencia: string }[] = [];
  let id = 'H';
  for (let guard = 0; guard < 30; guard++) {
    if (SALIDAS[id]) return { ruta, pendiente: null, salida: SALIDAS[id], consecuencia: consecuenciaDe(ruta) };
    const nodo = NODOS[id];
    const a = resp[id];
    if (!a) return { ruta, pendiente: nodo, salida: null, consecuencia: consecuenciaDe(ruta) };
    ruta.push({ nodo, r: a.r, evidencia: a.evidencia });
    id = a.r === 'Sí' ? nodo.si : nodo.no;
  }
  return { ruta, pendiente: null, salida: null, consecuencia: null };
}

function consecuenciaDe(ruta: { nodo: NodoRCM; r: 'Sí' | 'No' }[]): string | null {
  const g = (id: string) => ruta.find((x) => x.nodo.id === id)?.r;
  if (g('H') === 'No') return 'Falla oculta';
  if (g('S') === 'Sí') return 'Seguridad / ambiente';
  if (g('O') === 'Sí') return 'Operacional';
  if (g('O') === 'No') return 'No operacional';
  return null;
}

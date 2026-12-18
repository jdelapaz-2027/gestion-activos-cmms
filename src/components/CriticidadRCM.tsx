import { useState } from 'react';
import type { Ctx } from './ctx';
import { Card, Field, Missing, Table, Tag } from './ui';
import { ESCALA_TXT } from '../core/criticality';
import { fichaVacia, type FichaFMECA, type EstadoValidacion } from '../core/project';
import { recorrer, NODOS } from '../core/rcm';

const ESTADOS: EstadoValidacion[] = ['Dato de fuente', 'Decisión del equipo', 'Supuesto pendiente de validación', 'Validado'];

export function CriticidadRCM({ c }: { c: Ctx }) {
  const { res, p, setP } = c;
  const [selId, setSelId] = useState<string>(p.fmeca[0]?.id ?? '');
  if (!res.criticidad.length) return <Missing need="01_Maestro_activos.csv" />;
  const tone = (cl: string | null) => (cl === 'Crítico' ? 'bad' : cl === 'Alto' ? 'warn' : cl === 'Medio' ? 'info' : 'neutral');

  const crearPar = (equipo: string) => {
    const m = res.criticidad.find((e) => e.Equipo === equipo)!;
    const n = p.fmeca.length;
    const mk = (i: number): FichaFMECA => ({
      ...fichaVacia(`FMECA-${String(n + i).padStart(2, '0')}`, equipo),
      funcion: m.Funcion,
      estandar: m.Estandar,
      modo: i === 1 ? m.Modo_escenario : '',
      fuente: i === 1 ? '01_Maestro_activos.csv (función, estándar, modo de escenario); completar efecto y decisiones' : 'Completar con el modo elegido por el equipo',
      estado: 'Supuesto pendiente de validación',
    });
    const nuevas = [mk(1), mk(2)];
    setP((x) => ({ ...x, fmeca: [...x.fmeca, ...nuevas] }));
    setSelId(nuevas[0].id);
  };
  const upd = (id: string, patch: Partial<FichaFMECA>) => setP((x) => ({ ...x, fmeca: x.fmeca.map((f) => (f.id === id ? { ...f, ...patch } : f)) }));
  const sel = p.fmeca.find((f) => f.id === selId);

  return (
    <div className="grid">
      <Card title="Matriz de criticidad de escenarios" scope={`Seis pilotos · CSV 01 + eventos confirmados 2025 del CSV 03 · alcance fijo. ${ESCALA_TXT}`}>
        {!c.src['03'] && <Missing need="03_Fallas_confirmadas.csv para la frecuencia" />}
        <Table
          rows={res.criticidad}
          csvName="criticidad_escenarios.csv"
          cols={[
            { key: 'Equipo', label: 'Equipo' },
            { key: 'Tipo_equipo', label: 'Tipo' },
            { key: 'Modo_escenario', label: 'Modo de escenario' },
            { key: 'eventos', label: 'Eventos', num: true },
            { key: 'frecuencia', label: 'Frecuencia 1-5', num: true },
            { key: 'S', label: 'Seguridad', num: true },
            { key: 'A', label: 'Ambiente', num: true },
            { key: 'P', label: 'Producción', num: true },
            { key: 'consecuenciaMax', label: 'Consecuencia máx.', num: true },
            { key: 'riesgo', label: 'Riesgo', num: true },
            { key: 'clase', label: 'Clase', render: (r) => <Tag tone={tone(r.clase)}>{r.clase ?? 'No estimable'}</Tag> },
            { key: 'escalar', label: 'Escalamiento', render: (r) => (r.escalar ? <Tag tone="bad">Sí · S o A = 5</Tag> : 'No'), value: (r) => (r.escalar ? 'Sí' : 'No') },
            { key: 'Criticidad_ABC', label: 'A/B/C original' },
          ]}
        />
      </Card>

      <Card
        title="FMECA y ruta RCM"
        scope="Dos modos de un mismo activo. Cada campo distingue dato de fuente, decisión del equipo o supuesto pendiente. Se guarda en el proyecto local."
        actions={
          <select value="" onChange={(e) => e.target.value && crearPar(e.target.value)}>
            <option value="">+ Crear dos fichas para…</option>
            {res.criticidad.map((e) => (
              <option key={e.Equipo}>{e.Equipo}</option>
            ))}
          </select>
        }
      >
        <div className="warn">
          El recorrido sigue la estructura estándar del diagrama de decisión RCM II (Moubray). Verifiquen que las preguntas y salidas coincidan con el <b>Diagrama_RCM_II.pdf</b> del curso. La plataforma no deduce tareas por el nombre del modo ni inventa intervalos P-F.
        </div>
        {p.fmeca.length === 0 ? (
          <p className="muted">Aún no hay fichas. Usa «Crear dos fichas para…» y completa los análisis validados de su Excel.</p>
        ) : (
          <>
            <div className="tabs">
              {p.fmeca.map((f) => (
                <button key={f.id} className={f.id === selId ? 'tab on' : 'tab'} onClick={() => setSelId(f.id)}>
                  {f.id} · {f.Equipo} · {f.modo || 'modo por definir'}
                </button>
              ))}
            </div>
            {sel && <FichaEditor f={sel} upd={(patch) => upd(sel.id, patch)} c={c} onDelete={() => setP((x) => ({ ...x, fmeca: x.fmeca.filter((y) => y.id !== sel.id) }))} />}
          </>
        )}
      </Card>
    </div>
  );
}

function FichaEditor({ f, upd, c, onDelete }: { f: FichaFMECA; upd: (p: Partial<FichaFMECA>) => void; c: Ctx; onDelete: () => void }) {
  const esc = c.res.criticidad.find((e) => e.Equipo === f.Equipo);
  const r = recorrer(f.rcm);
  const setResp = (id: string, val: 'Sí' | 'No' | '', ev?: string) => {
    const rcm = { ...f.rcm };
    if (val === '') delete rcm[id];
    else rcm[id] = { r: val, evidencia: ev ?? rcm[id]?.evidencia ?? '' };
    upd({ rcm });
  };
  const efectoSA = /seguridad|ambient|lesi|personal|descarga/i.test(f.efecto + ' ' + f.consecuencia);
  const incoherente = (r.consecuencia === 'No operacional' || r.consecuencia === 'Operacional') && (efectoSA || esc?.escalar);
  return (
    <div className="ficha">
      <div className="row between">
        <div>
          <Tag tone={f.estado === 'Validado' ? 'good' : f.estado === 'Supuesto pendiente de validación' ? 'warn' : 'info'}>{f.estado}</Tag> {esc?.escalar && <Tag tone="bad">Escenario con S o A = 5: escalamiento obligatorio</Tag>}
        </div>
        <div className="row gap">
          <select value={f.estado} onChange={(e) => upd({ estado: e.target.value as EstadoValidacion })}>
            {ESTADOS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button className="link danger" onClick={() => confirm(`¿Eliminar ${f.id}?`) && onDelete()}>
            Eliminar
          </button>
        </div>
      </div>
      <div className="form2">
        <Field label="Equipo" value={f.Equipo} onChange={(v) => upd({ Equipo: v })} />
        <Field label="ID único" value={f.id} onChange={() => {}} />
        <Field label="Función (fuente: CSV 01)" value={f.funcion} onChange={(v) => upd({ funcion: v })} area />
        <Field label="Estándar de desempeño (fuente: CSV 01)" value={f.estandar} onChange={(v) => upd({ estandar: v })} area />
        <Field label="Falla funcional" value={f.fallaFuncional} onChange={(v) => upd({ fallaFuncional: v })} area />
        <Field label="Modo de falla" value={f.modo} onChange={(v) => upd({ modo: v })} />
        <Field label="Efecto (qué pasa cuando ocurre)" value={f.efecto} onChange={(v) => upd({ efecto: v })} area />
        <Field label="Consecuencia" value={f.consecuencia} onChange={(v) => upd({ consecuencia: v })} area placeholder={esc?.Consecuencia_simulada} />
        <Field label="Controles actuales" value={f.controles} onChange={(v) => upd({ controles: v })} area />
        <Field label="Fuente" value={f.fuente} onChange={(v) => upd({ fuente: v })} area />
        <Field label="Incertidumbre" value={f.incertidumbre} onChange={(v) => upd({ incertidumbre: v })} area />
        <Field label="Datos faltantes y validación propuesta" value={f.datosFaltantes} onChange={(v) => upd({ datosFaltantes: v })} area />
      </div>

      <h4>Recorrido RCM</h4>
      <ol className="rcm">
        {r.ruta.map((s) => (
          <li key={s.nodo.id}>
            <div className="q">
              <b>{s.nodo.id}.</b> {s.nodo.pregunta}
            </div>
            <div className="row gap">
              <select value={s.r} onChange={(e) => setResp(s.nodo.id, e.target.value as 'Sí' | 'No' | '')}>
                <option value="">— borrar —</option>
                <option>Sí</option>
                <option>No</option>
              </select>
              <input className="grow" placeholder="Evidencia o antecedente que respalda la respuesta" value={s.evidencia} onChange={(e) => setResp(s.nodo.id, s.r, e.target.value)} />
            </div>
          </li>
        ))}
        {r.pendiente && (
          <li className="pending">
            <div className="q">
              <b>{r.pendiente.id}.</b> {r.pendiente.pregunta}
            </div>
            <div className="row gap">
              <button onClick={() => setResp(r.pendiente!.id, 'Sí')}>Sí</button>
              <button onClick={() => setResp(r.pendiente!.id, 'No')}>No</button>
            </div>
          </li>
        )}
      </ol>
      {r.consecuencia && (
        <p>
          Consecuencia RCM: <b>{r.consecuencia}</b>
        </p>
      )}
      {r.salida && (
        <p>
          Salida: <Tag tone={r.salida.tipo === 'defecto' ? 'warn' : 'good'}>{r.salida.texto}</Tag>
        </p>
      )}
      {incoherente && <p className="warn">Revisar coherencia: el efecto/escenario sugiere seguridad o ambiente, pero la ruta la clasificó como {r.consecuencia?.toLowerCase()}.</p>}
      <p className="muted">Preguntas totales del diagrama: {Object.keys(NODOS).length}. Las respuestas se guardan con su evidencia.</p>

      <h4>Acción, tarea y vínculo con OT</h4>
      <div className="form2">
        <Field label="Acción / tarea propuesta" value={f.tarea} onChange={(v) => upd({ tarea: v })} area />
        <Field label="Acción por defecto o escalamiento" value={f.accion} onChange={(v) => upd({ accion: v })} area />
        <Field label="Señal (si es a condición)" value={f.senal} onChange={(v) => upd({ senal: v })} />
        <Field label="Umbral y margen para detectar y actuar" value={f.umbral} onChange={(v) => upd({ umbral: v })} />
        <Field label="Intervalo" value={f.intervalo} onChange={(v) => upd({ intervalo: v })} />
        <label className="field">
          <span>¿Intervalo propuesto (no validado)?</span>
          <select value={f.intervaloPropuesto ? 'Sí' : 'No'} onChange={(e) => upd({ intervaloPropuesto: e.target.value === 'Sí' })}>
            <option>Sí</option>
            <option>No</option>
          </select>
        </label>
        <label className="field">
          <span>OT vinculada</span>
          <select value={f.ot} onChange={(e) => upd({ ot: e.target.value })}>
            <option value="">—</option>
            {c.res.cartera.map((o) => (
              <option key={o.id} value={o.id}>
                {o.id} · {o.Equipo} · {o.Alcance}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

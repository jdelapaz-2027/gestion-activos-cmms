import { useState } from 'react';
import type { Ctx } from './ctx';
import { Card, Field, Missing, Table, Tag, fmt, Plot, COLORS } from './ui';
import { asignacionInicial, validarPrograma, faltantes, type Asignacion, type EstadoOT } from '../core/planning';
import { minToHhmm } from '../core/parse';
import type { DetalleOT } from '../core/project';

export function Planificacion({ c }: { c: Ctx }) {
  const { res, p, setP } = c;
  const [otSel, setOtSel] = useState<string>('');
  if (!res.cartera.length || !res.capacidad.length) return <Missing need="04_Cartera_OT.csv y 05_Capacidad_semanal.csv" />;
  const refIds = ((c.referencia?.programa as { OT_simulada: string }[] | undefined) ?? []).map((x) => x.OT_simulada);
  const asig = p.asignaciones ?? asignacionInicial(res.cartera);
  const v = validarPrograma(res.cartera, res.capacidad, asig);
  const setA = (id: string, patch: Partial<Asignacion>) => setP((x) => ({ ...x, asignaciones: (x.asignaciones ?? asignacionInicial(res.cartera)).map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
  const conProblema = new Set(v.problemas.flatMap((pr) => pr.OTs));
  const dias = [...new Set(res.capacidad.map((x) => x.fecha))].sort();

  return (
    <div className="grid">
      <Card title="Backlog por especialidad" scope="HH pendientes (o listas) / capacidad neta semanal de la misma especialidad. Lista = materiales, permisos y alcance preparados. No se compensa una especialidad con otra.">
        <Table
          rows={res.backlog}
          csvName="backlog.csv"
          cols={[
            { key: 'Especialidad', label: 'Especialidad' },
            { key: 'HH_total', label: 'HH pendientes', num: true },
            { key: 'HH_listas', label: 'HH listas', num: true },
            { key: 'Capacidad_semanal_HH', label: 'Capacidad semanal HH', num: true },
            { key: 'Semanas_backlog', label: 'Backlog total (semanas)', num: true, render: (r) => fmt(r.Semanas_backlog, 2) },
            { key: 'Semanas_backlog_listo', label: 'Backlog listo (semanas)', num: true, render: (r) => fmt(r.Semanas_backlog_listo, 2) },
          ]}
        />
      </Card>

      <Card
        title="Programa semana 5-9 de enero de 2026"
        scope="Programa propuesto y editable. No genera registros de ejecución reales."
        actions={
          <div className="row gap">
            <button className="ghost" disabled={!refIds.length} onClick={() => setP((x) => ({ ...x, asignaciones: asignacionInicial(res.cartera, refIds) }))} title={refIds.length ? `Programa de la referencia: ${refIds.join(', ')}` : 'La referencia cargada no trae programa'}>
              Programa de la referencia
            </button>
            <button className="ghost" onClick={() => setP((x) => ({ ...x, asignaciones: asignacionInicial(res.cartera, res.cartera.map((o) => o.id)) }))}>
              Programar toda la cartera (prueba)
            </button>
          </div>
        }
      >
        <div className="row gap">
          {v.factible ? <Tag tone="good">Factible: sin conflictos</Tag> : <Tag tone="bad">{v.problemas.length} conflicto(s)</Tag>}
          <span>
            {v.programadas.length} OT programadas · {fmt(v.HHtotal, 0)} HH
          </span>
        </div>
        {v.problemas.length > 0 && (
          <ul className="problems">
            {v.problemas.map((pr, i) => (
              <li key={i}>
                <Tag tone="bad">{pr.tipo}</Tag> {pr.mensaje} <span className="muted">· OT: {pr.OTs.join(', ')}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>OT</th>
                <th>Equipo · alcance</th>
                <th>Esp.</th>
                <th className="num">Téc.</th>
                <th className="num">Dur. h</th>
                <th className="num">HH</th>
                <th>Ventana</th>
                <th>Límite</th>
                <th>Preparación</th>
                <th>Estado</th>
                <th>Fecha</th>
                <th>Inicio</th>
                <th>Motivo / acción para levantar la restricción</th>
              </tr>
            </thead>
            <tbody>
              {res.cartera.map((o) => {
                const a = asig.find((x) => x.id === o.id)!;
                const f = faltantes(o);
                return (
                  <tr key={o.id} className={conProblema.has(o.id) && a.estado === 'Programada' ? 'bad-row' : ''}>
                    <td>
                      <button className="link" onClick={() => setOtSel(o.id)}>
                        {o.id}
                      </button>
                    </td>
                    <td>
                      <b>{o.Equipo}</b>
                      <div className="muted small">{o.Alcance}</div>
                    </td>
                    <td>{o.Especialidad}</td>
                    <td className="num">{o.tecnicos}</td>
                    <td className="num">{o.duracion}</td>
                    <td className="num">{o.HH_pendientes}</td>
                    <td>
                      {o.fechaVentana} {minToHhmm(o.desde)}-{minToHhmm(o.hasta)}
                    </td>
                    <td>{o.fechaLimite}</td>
                    <td>{f.length ? <Tag tone="warn">Falta: {f.join(', ')}</Tag> : <Tag tone="good">Lista</Tag>}</td>
                    <td>
                      <select value={a.estado} onChange={(e) => setA(o.id, { estado: e.target.value as EstadoOT })}>
                        <option>Programada</option>
                        <option>Diferida</option>
                        <option>Retenida</option>
                      </select>
                    </td>
                    <td>
                      <select value={a.fecha} onChange={(e) => setA(o.id, { fecha: e.target.value })}>
                        {dias.map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input type="time" step={1800} value={a.inicio} onChange={(e) => setA(o.id, { inicio: e.target.value })} />
                    </td>
                    <td>
                      <input className="w-full" placeholder="Motivo" value={a.motivo} onChange={(e) => setA(o.id, { motivo: e.target.value })} />
                      <input className="w-full" placeholder="Acción" value={a.accion} onChange={(e) => setA(o.id, { accion: e.target.value })} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Uso de capacidad por día y especialidad" scope="HH netas y técnicos concurrentes se comprueban por separado (la concurrencia usa los intervalos de inicio y fin).">
        <Plot
          height={340}
          data={[
            { type: 'bar', name: 'HH programadas', x: v.porDia.map((d) => `${d.fecha.slice(5)} ${d.Especialidad.slice(0, 4)}.`), y: v.porDia.map((d) => d.HH), marker: { color: v.porDia.map((d) => (d.HH > d.capacidad ? '#c62828' : COLORS.s1)) }, hovertemplate: '%{x}<br>%{y} HH<extra></extra>' },
            { type: 'scatter', mode: 'markers', name: 'Capacidad neta HH', x: v.porDia.map((d) => `${d.fecha.slice(5)} ${d.Especialidad.slice(0, 4)}.`), y: v.porDia.map((d) => d.capacidad), marker: { symbol: 'line-ew-open', size: 22, color: COLORS.s2, line: { width: 3 } }, hovertemplate: '%{x}<br>capacidad %{y} HH<extra></extra>' },
          ]}
          layout={{ yaxis: { title: { text: 'HH' }, gridcolor: COLORS.grid }, xaxis: { tickangle: -45, type: 'category' }, margin: { l: 50, r: 20, t: 40, b: 90 } }}
        />
        <Table
          rows={v.porDia}
          csvName="capacidad_programa.csv"
          rowClass={(d) => (d.HH > d.capacidad || d.picoTecnicos > d.maxTecnicos ? 'bad-row' : '')}
          cols={[
            { key: 'fecha', label: 'Fecha' },
            { key: 'Especialidad', label: 'Especialidad' },
            { key: 'HH', label: 'HH programadas', num: true },
            { key: 'capacidad', label: 'Capacidad neta HH', num: true },
            { key: 'picoTecnicos', label: 'Pico técnicos', num: true },
            { key: 'maxTecnicos', label: 'Máx. simultáneos', num: true },
          ]}
        />
      </Card>
      {otSel && <DetalleOTCard c={c} id={otSel} onClose={() => setOtSel('')} />}
    </div>
  );
}

function DetalleOTCard({ c, id, onClose }: { c: Ctx; id: string; onClose: () => void }) {
  const { res, p, setP } = c;
  const o = res.cartera.find((x) => x.id === id)!;
  const d: DetalleOT = p.otDetalle[id] ?? { fmecaId: p.fmeca.find((f) => f.ot === id)?.id ?? '', alcance: o.Alcance, secuencia: '', competencias: '', materiales: '', permisos: '', aceptacion: '', responsable: '' };
  const upd = (patch: Partial<DetalleOT>) => setP((x) => ({ ...x, otDetalle: { ...x.otDetalle, [id]: { ...d, ...patch } } }));
  const fm = p.fmeca.find((f) => f.id === d.fmecaId);
  const esc = res.criticidad.find((e) => e.Equipo === o.Equipo);
  return (
    <Card title={`Detalle de ${o.id} · ${o.Equipo}`} scope={`${o.Especialidad} · ${o.tecnicos} técnicos × ${o.duracion} h = ${o.tecnicos * o.duracion} HH (cartera: ${o.HH_pendientes} HH)`} actions={<button className="link" onClick={onClose}>Cerrar</button>}>
      {esc?.escalar && <p className="warn">Escenario de seguridad o ambiente grave: el escalamiento se mantiene aunque la OT no esté lista.</p>}
      <div className="form2">
        <label className="field">
          <span>ID FMECA vinculado</span>
          <select value={d.fmecaId} onChange={(e) => upd({ fmecaId: e.target.value })}>
            <option value="">—</option>
            {p.fmeca.map((f) => (
              <option key={f.id} value={f.id}>
                {f.id} · {f.Equipo} · {f.modo}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span>Salida RCM vinculada</span>
          <div>{fm ? fm.tarea || fm.accion || 'Sin acción registrada' : '—'}</div>
        </div>
        <Field label="Alcance" value={d.alcance} onChange={(v) => upd({ alcance: v })} area />
        <Field label="Secuencia" value={d.secuencia} onChange={(v) => upd({ secuencia: v })} area />
        <Field label="Competencias" value={d.competencias} onChange={(v) => upd({ competencias: v })} />
        <Field label="Materiales" value={d.materiales} onChange={(v) => upd({ materiales: v })} placeholder={o.materiales ? 'Listos según cartera' : 'NO listos según cartera'} />
        <Field label="Permisos" value={d.permisos} onChange={(v) => upd({ permisos: v })} placeholder={o.permisos ? 'Listos según cartera' : 'NO listos según cartera'} />
        <Field label="Criterio de aceptación" value={d.aceptacion} onChange={(v) => upd({ aceptacion: v })} area />
        <Field label="Responsable" value={d.responsable} onChange={(v) => upd({ responsable: v })} />
      </div>
    </Card>
  );
}

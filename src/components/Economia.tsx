import { useState } from 'react';
import type { Ctx } from './ctx';
import { Card, Field, Missing, Table, Tag, fmt, fmtCLP } from './ui';
import { evaluar, type Supuestos } from '../core/economy';
import type { FichaSeguimiento } from '../core/project';

const LABELS: [keyof Supuestos, string, string][] = [
  ['rf', 'Reducción de frecuencia rf', 'fracción 0-1'],
  ['rd', 'Reducción de detención media rd', 'fracción 0-1'],
  ['s', 'Fracción productiva s', 'fracción 0-1'],
  ['m', 'Margen perdido m', 'CLP/h'],
  ['Ctrat', 'Costo anual del tratamiento', 'CLP/año'],
];

export function Economia({ c }: { c: Ctx }) {
  const { res, p, setP } = c;
  const [sel, setSel] = useState(0);
  if (!res.tratamientos.length) return <Missing need="06_Tratamientos.csv" />;
  const coh = res.cohorteGlobal?.cohorte ?? null;
  const key = (i: number) => `${res.tratamientos[i].Equipo}|${res.tratamientos[i].Modo_escenario}`;
  const resultados = res.tratamientos.map((t, i) => ({ ...evaluar(t, coh, p.supuestos[key(i)] ?? t.supuestos), editado: !!p.supuestos[key(i)] }));
  const r = resultados[sel];
  const t = res.tratamientos[sel];
  const s = r.supuestos;
  const setS = (k: keyof Supuestos, v: string) => {
    const num = v.trim() === '' ? null : Number(v.replace(',', '.'));
    setP((x) => ({ ...x, supuestos: { ...x.supuestos, [key(sel)]: { ...s, [k]: num === null || Number.isNaN(num) ? null : num } } }));
  };
  const restaurar = () => setP((x) => {
    const n = { ...x.supuestos };
    delete n[key(sel)];
    return { ...x, supuestos: n };
  });
  const esc = res.criticidad.find((e) => e.Equipo === r.Equipo);

  return (
    <div className="grid">
      <Card title="Evaluación económica por escenario" scope="H0 y C0: cohorte cerrada completa (sin filtros) del mismo equipo y modo · supuestos: CSV 06 · resultados estimados, no observados">
        <Table
          rows={resultados}
          csvName="evaluacion_economica.csv"
          onRowClick={(x) => setSel(resultados.indexOf(x))}
          rowClass={(x) => (x === r ? 'sel' : '')}
          cols={[
            { key: 'Equipo', label: 'Equipo' },
            { key: 'Modo_escenario', label: 'Modo' },
            { key: 'avisos', label: 'Avisos cerrados', num: true },
            { key: 'H0', label: 'H0 h/año', num: true, render: (x) => fmt(x.H0, 1) },
            { key: 'C0', label: 'C0 CLP/año', num: true, render: (x) => fmtCLP(x.C0) },
            { key: 'H1', label: 'H1 h/año', num: true, render: (x) => fmt(x.H1, 2) },
            { key: 'L0', label: 'L0 CLP/año', num: true, render: (x) => fmtCLP(x.L0) },
            { key: 'L1', label: 'L1 CLP/año', num: true, render: (x) => fmtCLP(x.L1) },
            { key: 'Ctrat', label: 'Tratamiento CLP/año', num: true, render: (x) => fmtCLP(x.supuestos.Ctrat), value: (x) => x.supuestos.Ctrat },
            { key: 'beneficio', label: 'Beneficio neto CLP/año', num: true, render: (x) => <b className={x.beneficio !== null && x.beneficio < 0 ? 'neg' : ''}>{fmtCLP(x.beneficio)}</b> },
            { key: 'editado', label: 'Supuestos', render: (x) => (x.editado ? <Tag tone="warn">Escenario editado</Tag> : <Tag>CSV 06</Tag>), value: (x) => (x.editado ? 'Editado' : 'CSV 06') },
          ]}
        />
      </Card>
      <Card title={`Detalle · ${r.Equipo} · ${r.Modo_escenario}`} scope={t.Accion} actions={<button className="ghost" onClick={restaurar} disabled={!p.supuestos[key(sel)]}>Restaurar originales</button>}>
        {esc?.escalar && <p className="warn">Escenario con seguridad o ambiente = 5: la revisión se mantiene aunque el beneficio sea negativo.</p>}
        <div className="cols2">
          <div>
            <h4>Supuestos (editables en copia de escenario)</h4>
            {LABELS.map(([k, l, u]) => (
              <label key={k} className="field inline">
                <span>
                  {l} <span className="muted">({u})</span>
                </span>
                <input value={s[k] ?? ''} placeholder="ausente" onChange={(e) => setS(k, e.target.value)} />
                <span className="muted small">CSV 06: {t.supuestos[k] ?? 'ausente'}</span>
              </label>
            ))}
            {r.errores.length > 0 && (
              <div className="warn">
                <b>No estimable:</b>
                <ul>
                  {r.errores.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div>
            <h4>Cálculo paso a paso</h4>
            <table className="steps">
              <tbody>
                <tr><td>H0</td><td>Σ detención de {r.avisos} avisos de la cohorte</td><td className="num">{fmt(r.H0, 2)} h/año</td></tr>
                <tr><td>C0</td><td>Σ costo total de esos avisos</td><td className="num">{fmtCLP(r.C0)}</td></tr>
                <tr><td>H1</td><td>H0 × (1 − rf) × (1 − rd)</td><td className="num">{fmt(r.H1, 4)} h/año</td></tr>
                <tr><td>L0</td><td>C0 + s × H0 × m</td><td className="num">{fmtCLP(r.L0)}</td></tr>
                <tr><td>L1</td><td>C0 × (1 − rf) + s × H1 × m</td><td className="num">{fmtCLP(r.L1)}</td></tr>
                <tr><td>Beneficio</td><td>L0 − L1 − Ctrat</td><td className="num"><b className={r.beneficio !== null && r.beneficio < 0 ? 'neg' : ''}>{fmtCLP(r.beneficio)}</b></td></tr>
              </tbody>
            </table>
            <p className="muted">Precisión completa en el cálculo; se redondea solo al presentar. C0 no incluye la pérdida productiva (s·H·m), para no duplicarla. Una reducción de frecuencia no implica la misma mejora porcentual de disponibilidad.</p>
            <details>
              <summary>Registros de respaldo de H0 y C0 ({r.registros.length})</summary>
              <Table rows={r.registros} max={20} cols={[{ key: 'OT', label: 'OT' }, { key: 'Aviso', label: 'Aviso' }, { key: 'Downtime_h', label: 'Detención h', num: true }, { key: 'Costo_total_CLP', label: 'Costo CLP', num: true }, { key: 'o', label: 'Origen', value: (x) => `${x.src.file}:${x.src.line}` }]} />
            </details>
          </div>
        </div>
      </Card>
      <Seguimiento c={c} />
    </div>
  );
}

function Seguimiento({ c }: { c: Ctx }) {
  const { p, setP } = c;
  const upd = (id: string, patch: Partial<FichaSeguimiento>) => setP((x) => ({ ...x, seguimiento: x.seguimiento.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  return (
    <Card title="Fichas de seguimiento" scope="Efecto (¿mejoró el modo?) y ejecución (¿se hizo lo programado?). La mejora es una estimación hasta que exista ejecución observada.">
      <div className="cols2">
        {p.seguimiento.map((s) => (
          <div key={s.id} className="ficha">
            <h4>
              {s.id} · {s.tipo}
            </h4>
            <Field label="Indicador" value={s.nombre} onChange={(v) => upd(s.id, { nombre: v })} placeholder={s.tipo === 'Efecto' ? 'p. ej. tasa de fallas del modo tratado' : 'p. ej. cumplimiento del programa'} />
            <Field label="Fórmula" value={s.formula} onChange={(v) => upd(s.id, { formula: v })} />
            <Field label="Fuente" value={s.fuente} onChange={(v) => upd(s.id, { fuente: v })} />
            <Field label="Unidad" value={s.unidad} onChange={(v) => upd(s.id, { unidad: v })} />
            <Field label="Línea base" value={s.lineaBase} onChange={(v) => upd(s.id, { lineaBase: v })} />
            <Field label="Meta" value={s.meta} onChange={(v) => upd(s.id, { meta: v })} />
            <Field label="Responsable" value={s.responsable} onChange={(v) => upd(s.id, { responsable: v })} />
            <Field label="Plazo" value={s.plazo} onChange={(v) => upd(s.id, { plazo: v })} />
            <Field label="Frecuencia de medición" value={s.frecuencia} onChange={(v) => upd(s.id, { frecuencia: v })} />
            <Field label="Acción ante desvío" value={s.accionDesvio} onChange={(v) => upd(s.id, { accionDesvio: v })} area />
            <Field label="Ejecución observada" value={s.ejecucionObservada} onChange={(v) => upd(s.id, { ejecucionObservada: v })} area />
          </div>
        ))}
      </div>
    </Card>
  );
}

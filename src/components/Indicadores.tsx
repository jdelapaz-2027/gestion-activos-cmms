import { useState } from 'react';
import type { Ctx } from './ctx';
import { Card, Missing, Table, Traza, fmt, fmtInt, fmtPct, Plot, COLORS } from './ui';
import { PERIODO } from '../core/indicators';

export function Indicadores({ c }: { c: Ctx }) {
  const { res, src } = c;
  const [sel, setSel] = useState<string>(res.indicadores[0]?.Equipo ?? '');
  if (!res.indicadores.length) return <Missing need="01_Maestro_activos.csv o 02_Parte_operacion.csv" />;
  const i = res.indicadores.find((x) => x.Equipo === sel) ?? res.indicadores[0];
  const k = res.cohorteGlobal;
  return (
    <div className="grid">
      <Card title="Dos poblaciones distintas" scope="Por qué los recuentos no coinciden">
        <p>
          <b>Cohorte del historial</b> (CSV 00): {k ? fmtInt(k.N) : '—'} avisos correctivos no planificados creados en 2025 y cerrados al corte. Sirve para Pareto, Jack Knife, H0 y C0.
          <br />
          <b>Eventos confirmados</b> (CSV 03): {fmtInt(res.indicadores.reduce((s, x) => s + (x.eventos ?? 0), 0))} eventos de los pilotos contados por ocurrencia en 2025, incluidos{' '}
          {fmtInt(res.indicadores.reduce((s, x) => s + x.eventosAbiertos, 0))} abiertos al corte. Sirven para tasa de fallas, MTBF y frecuencia de escenarios. Una OT cerrada del historial no sustituye el evento.
        </p>
        {!src['02'] && <Missing need="02_Parte_operacion.csv (exposición)" />}
        {!src['03'] && <Missing need="03_Fallas_confirmadas.csv (eventos)" />}
      </Card>
      <Card title="Indicadores por piloto" scope={`Seis pilotos · ${PERIODO.label} · alcance fijo`}>
        <Table
          rows={res.indicadores}
          csvName="indicadores_pilotos.csv"
          onRowClick={(r) => setSel(r.Equipo)}
          rowClass={(r) => (r.Equipo === i.Equipo ? 'sel' : '')}
          cols={[
            { key: 'Equipo', label: 'Equipo' },
            { key: 'Horas_requeridas', label: 'Horas requeridas', num: true, render: (r) => fmt(r.Horas_requeridas, 1) },
            { key: 'Horas_marcha', label: 'Horas de marcha', num: true, render: (r) => fmt(r.Horas_marcha, 1) },
            { key: 'Horas_indisponibles', label: 'Horas indisponibles', num: true, render: (r) => fmt(r.Horas_indisponibles, 1) },
            { key: 'eventos', label: 'Eventos confirmados', num: true, render: (r) => (r.eventos === null ? 'Sin fuente' : `${r.eventos}${r.eventosAbiertos ? ` (${r.eventosAbiertos} abiertos)` : ''}`) },
            { key: 'tasa', label: 'Tasa (fallas/1.000 h)', num: true, render: (r) => fmt(r.tasa.valor, 3), value: (r) => r.tasa.valor },
            { key: 'mtbf', label: 'MTBF (h)', num: true, render: (r) => fmt(r.mtbf.valor, 1), value: (r) => r.mtbf.valor },
            { key: 'disp', label: 'Disponibilidad', num: true, render: (r) => fmtPct(r.disponibilidad.valor, 2), value: (r) => r.disponibilidad.valor },
          ]}
        />
        <p className="muted">Haz clic en un equipo para ver su fórmula y sus registros de respaldo.</p>
      </Card>
      <Card title={`Trazabilidad · ${i.Equipo}`} scope={`${PERIODO.label} · ${i.meses} meses de operación · ${i.registrosFallas.length} eventos`}>
        <div className="cols3">
          <div>
            <h4>Tasa de fallas: {fmt(i.tasa.valor, 3)} fallas/1.000 h</h4>
            <Traza formula={i.tasa.formula} num={`${fmtInt(i.tasa.numerador)} eventos`} den={`${fmt(i.tasa.denominador, 1)} h de marcha`} poblacion={`Eventos confirmados de ${i.Equipo} (CSV 03)`} periodo={PERIODO.label} nota={i.tasa.nota} />
          </div>
          <div>
            <h4>MTBF: {fmt(i.mtbf.valor, 1)} h</h4>
            <Traza formula={i.mtbf.formula} num={`${fmt(i.mtbf.numerador, 1)} h de marcha`} den={`${fmtInt(i.mtbf.denominador)} eventos`} poblacion="Mismo equipo y período" periodo={PERIODO.label} nota={i.mtbf.nota} />
          </div>
          <div>
            <h4>Disponibilidad: {fmtPct(i.disponibilidad.valor, 2)}</h4>
            <Traza formula={i.disponibilidad.formula} num={`${fmt(i.disponibilidad.numerador, 1)} h indisponibles`} den={`${fmt(i.disponibilidad.denominador, 1)} h requeridas`} poblacion={`Parte de operación de ${i.Equipo} (CSV 02)`} periodo={PERIODO.label} nota={i.disponibilidad.nota} />
          </div>
        </div>
        {i.registrosOperacion.length > 0 && (
          <Plot
            height={300}
            data={[
              { type: 'bar', name: 'Horas indisponibles en ventana', x: i.registrosOperacion.map((r) => r.norm.Mes), y: i.registrosOperacion.map((r) => +r.norm.Horas_indisponibles_en_ventana), marker: { color: COLORS.s1 }, hovertemplate: '%{x}<br>%{y:,.1f} h<extra></extra>' },
            ]}
            layout={{ yaxis: { title: { text: 'h' }, gridcolor: COLORS.grid }, xaxis: { type: 'category' }, margin: { l: 60, r: 20, t: 50, b: 50 }, showlegend: false, bargap: 0.3 }}
          />
        )}
        <div className="cols2">
          <div>
            <h4>Registros de operación (CSV 02)</h4>
            <Table rows={i.registrosOperacion.map((r) => ({ linea: r.line, ...r.norm }))} cols={['linea', 'Mes', 'Horas_requeridas', 'Horas_marcha', 'Horas_indisponibles_en_ventana'].map((k) => ({ key: k, label: k === 'linea' ? 'Línea' : k, num: k !== 'Mes' }))} max={12} csvName={`operacion_${i.Equipo}.csv`} />
          </div>
          <div>
            <h4>Eventos confirmados (CSV 03)</h4>
            <Table rows={i.registrosFallas.map((r) => ({ linea: r.line, ...r.norm }))} cols={['linea', 'Aviso', 'Fecha_hora_ocurrencia', 'Modo_falla', 'Estado_al_corte'].map((k) => ({ key: k, label: k === 'linea' ? 'Línea' : k }))} max={30} csvName={`eventos_${i.Equipo}.csv`} />
          </div>
        </div>
      </Card>
    </div>
  );
}

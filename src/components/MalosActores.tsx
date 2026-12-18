import { useMemo, useState } from 'react';
import type { Ctx } from './ctx';
import { Card, Missing, MultiSelect, Plot, Table, Tag, fmt, fmtCLP, fmtInt, fmtPct, COLORS } from './ui';
import { pareto, CRITERIOS, CONVENCION_JK, jackKnife, resumenModos, type CriterioPareto } from '../core/pareto';
import { describeFiltro, buildCohort } from '../core/cohort';

export function MalosActores({ c }: { c: Ctx }) {
  const { res, p, setP } = c;
  const [modoSel, setModoSel] = useState<string>('');
  const [topN, setTopN] = useState<number>(0);
  if (!res.cohorte) return <Missing need="00_Descarga_CMMS.csv" />;
  const alcance = describeFiltro(p.filtro);
  const setF = (k: 'areas' | 'familias' | 'equipos', v: string[]) => setP((x) => ({ ...x, filtro: { ...x.filtro, [k]: v } }));

  return (
    <div className="grid">
      <Card title="Filtros" scope="Recalculan agregados, Pareto y cortes del Jack Knife sobre el mismo subconjunto. No afectan las fichas de pilotos, criticidad ni economía (alcance fijo).">
        <div className="row gap wrap">
          <MultiSelect label="Área" options={res.catalogo.areas} value={p.filtro.areas} onChange={(v) => setF('areas', v)} />
          <MultiSelect label="Familia" options={res.catalogo.familias} value={p.filtro.familias} onChange={(v) => setF('familias', v)} />
          <MultiSelect label="Equipo" options={res.catalogo.equipos} value={p.filtro.equipos} onChange={(v) => setF('equipos', v)} />
          <label className="field inline">
            <span>Modos visibles en Pareto</span>
            <select value={topN} onChange={(e) => setTopN(+e.target.value)}>
              <option value={0}>Todos</option>
              <option value={5}>5 primeros + Otros</option>
              <option value={10}>10 primeros + Otros</option>
            </select>
          </label>
        </div>
        <p className="muted">
          Alcance: <b>{alcance}</b> · N = {fmtInt(res.cohorte.N)} avisos · D = {fmt(res.cohorte.D, 1)} h · Q = {res.cohorte.Q} modos
          {res.cohorte.conflictos.length > 0 && <Tag tone="warn"> {res.cohorte.conflictos.length} avisos con modos incompatibles</Tag>}
        </p>
      </Card>
      {(['Avisos', 'Detencion_h', 'Costo_CLP'] as CriterioPareto[]).map((cr) => (
        <ParetoCard key={cr} criterio={cr} c={c} topN={topN} onSel={setModoSel} />
      ))}
      <JackKnifeCard c={c} onSel={setModoSel} />
      <BombasCard c={c} />
      <Card title="Tabla completa por modo" scope={alcance}>
        <Table
          rows={[...res.jk!.puntos].sort((a, b) => b.Avisos - a.Avisos || a.Modo_falla.localeCompare(b.Modo_falla, 'es'))}
          csvName="resumen_modos.csv"
          onRowClick={(r) => setModoSel(r.Modo_falla)}
          rowClass={(r) => (r.Modo_falla === modoSel ? 'sel' : '')}
          cols={[
            { key: 'Modo_falla', label: 'Modo de falla' },
            { key: 'Avisos', label: 'Avisos', num: true },
            { key: 'Detencion_h', label: 'Detención h', num: true, render: (r) => fmt(r.Detencion_h, 1) },
            { key: 'Costo_CLP', label: 'Costo CLP', num: true, render: (r) => fmtCLP(r.Costo_CLP) },
            { key: 'Detencion_media_h', label: 'Detención media h/aviso', num: true, render: (r) => fmt(r.Detencion_media_h, 2) },
            { key: 'cuadrante', label: 'Cuadrante Jack Knife' },
          ]}
        />
      </Card>
      {modoSel && <DetalleModo c={c} modo={modoSel} onClose={() => setModoSel('')} />}
    </div>
  );
}

function ParetoCard({ c, criterio, topN, onSel }: { c: Ctx; criterio: CriterioPareto; topN: number; onSel: (m: string) => void }) {
  const { res, p } = c;
  const { filas, total } = useMemo(() => pareto(res.modos, criterio), [res.modos, criterio]);
  const info = CRITERIOS[criterio];
  let vis = filas.map((f) => ({ label: f.Modo_falla, valor: f.valor, acc: f.acumuladoPct }));
  if (topN && filas.length > topN) {
    const resto = filas.slice(topN);
    vis = [...vis.slice(0, topN), { label: `Otros (${resto.length} modos)`, valor: resto.reduce((s, f) => s + f.valor, 0), acc: 1 }];
  }
  const fmtV = (v: number) => (criterio === 'Costo_CLP' ? fmtCLP(v) : criterio === 'Detencion_h' ? `${fmt(v, 1)} h` : `${fmtInt(v)} avisos`);
  const data = useMemo(
    () =>
      [
        { type: 'bar', name: info.label, x: vis.map((v) => v.label), y: vis.map((v) => v.valor), customdata: vis.map((v) => v.label), marker: { color: COLORS.s1 }, hovertext: vis.map((v) => `${v.label}<br>${fmtV(v.valor)}<br>Acumulado ${fmtPct(v.acc, 1)}`), hoverinfo: 'text' },
        { type: 'scatter', mode: 'lines+markers', name: '% acumulado (eje derecho)', x: vis.map((v) => v.label), y: vis.map((v) => v.acc * 100), yaxis: 'y2', line: { color: COLORS.s2, width: 2 }, marker: { size: 8, color: COLORS.s2 }, hovertemplate: '%{x}<br>%{y:.1f} % acumulado<extra></extra>' },
      ] as Plotly.Data[],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filas, topN],
  );
  const layout = useMemo(
    () => ({
            xaxis: { tickangle: -35, automargin: true, type: 'category' as const },
      yaxis: { title: { text: info.unidad }, gridcolor: COLORS.grid, rangemode: 'tozero' as const },
      yaxis2: { title: { text: '% acumulado' }, overlaying: 'y' as const, side: 'right' as const, range: [0, 105], tickmode: 'array' as const, tickvals: [0, 20, 40, 60, 80, 100], ticksuffix: ' %', showgrid: false },
      bargap: 0.25,
    }),
    [info, p.filtro],
  );
  return (
    <Card title={`Pareto · ${info.label}`} scope={`${describeFiltro(p.filtro)} · total ${fmtV(total)} · el acumulado usa el total de la población completa${topN ? '; la cola se agrupa en «Otros»' : ''}`}>
      <Plot data={data} layout={layout} onClick={(m) => !m.startsWith('Otros') && onSel(m)} />
    </Card>
  );
}

const LOGTICKS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

function JackKnifeCard({ c, onSel }: { c: Ctx; onSel: (m: string) => void }) {
  const { res, p } = c;
  const jk = res.jk!;
  const pts = jk.puntos.filter((x) => x.representable);
  const allX = pts.map((x) => x.Avisos);
  const allY = pts.map((x) => x.Detencion_media_h!);
  const lo = (a: number[], cut: number | null) => Math.min(...a, cut ?? Infinity) / 1.6;
  const hi = (a: number[], cut: number | null) => Math.max(...a, cut ?? 0) * 1.6;
  const xr = [lo(allX, jk.corteN), hi(allX, jk.corteN)];
  const yr = [lo(allY, jk.corteD), hi(allY, jk.corteD)];
  const data = useMemo(
    () =>
      [
        {
          type: 'scatter',
          mode: 'markers+text',
          name: 'Modos de falla',
          x: allX,
          y: allY,
          text: pts.map((x) => x.Modo_falla),
          customdata: pts.map((x) => x.Modo_falla),
          textposition: 'top center',
          textfont: { size: 10, color: COLORS.axis },
          marker: { size: 11, color: COLORS.s1, line: { color: '#ffffff', width: 2 } },
          hovertemplate: '<b>%{text}</b><br>%{x} avisos<br>%{y:.2f} h/aviso<extra></extra>',
        },
        { type: 'scatter', mode: 'lines', name: `N/Q = ${fmt(jk.corteN, 2)} avisos`, x: [jk.corteN, jk.corteN], y: yr, line: { color: COLORS.neutral, dash: 'dash', width: 1.5 }, hoverinfo: 'skip' },
        { type: 'scatter', mode: 'lines', name: `D/N = ${fmt(jk.corteD, 2)} h/aviso`, x: xr, y: [jk.corteD, jk.corteD], line: { color: COLORS.s2, dash: 'dot', width: 1.5 }, hoverinfo: 'skip' },
      ] as Plotly.Data[],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [jk],
  );
  const layout = useMemo(
    () => ({
            xaxis: { type: 'log' as const, title: { text: 'Frecuencia (avisos, escala log)' }, range: xr.map(Math.log10), gridcolor: COLORS.grid, tickmode: 'array' as const, tickvals: LOGTICKS, ticktext: LOGTICKS.map((v) => v.toLocaleString('es-CL')) },
      yaxis: { type: 'log' as const, title: { text: 'Detención media (h/aviso, escala log)' }, range: yr.map(Math.log10), gridcolor: COLORS.grid, tickmode: 'array' as const, tickvals: LOGTICKS, ticktext: LOGTICKS.map((v) => v.toLocaleString('es-CL')) },
      margin: { l: 70, r: 30, t: 50, b: 60 },
      annotations: [
        { x: Math.log10(xr[1]), y: Math.log10(yr[1]), xanchor: 'right' as const, yanchor: 'top' as const, text: 'Frecuente y prolongado', showarrow: false, font: { color: COLORS.axis } },
        { x: Math.log10(xr[0]), y: Math.log10(yr[1]), xanchor: 'left' as const, yanchor: 'top' as const, text: 'Prolongado', showarrow: false, font: { color: COLORS.axis } },
        { x: Math.log10(xr[1]), y: Math.log10(yr[0]), xanchor: 'right' as const, yanchor: 'bottom' as const, text: 'Frecuente', showarrow: false, font: { color: COLORS.axis } },
        { x: Math.log10(xr[0]), y: Math.log10(yr[0]), xanchor: 'left' as const, yanchor: 'bottom' as const, text: 'Bajo ambos cortes', showarrow: false, font: { color: COLORS.axis } },
      ],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [jk, p.filtro],
  );
  return (
    <Card title="Jack Knife" scope={`${describeFiltro(p.filtro)} · N = ${jk.N}, Q = ${jk.Q}, D = ${fmt(jk.D, 1)} h · ${CONVENCION_JK}`}>
      <Plot data={data} layout={layout} height={520} onClick={onSel} />
      {jk.noRepresentables.length > 0 && <p className="warn">No representables en escala logarítmica (detención media 0): {jk.noRepresentables.map((x) => x.Modo_falla).join(', ')}. Su detalle está en la tabla.</p>}
    </Card>
  );
}

function BombasCard({ c }: { c: Ctx }) {
  const { res } = c;
  if (!res.calidad || !res.catalogo.familias.includes('Bomba centrífuga')) return null;
  const k = buildCohort(res.calidad.tratados, { areas: [], familias: ['Bomba centrífuga'], equipos: [] });
  const jk = jackKnife(resumenModos(k.cohorte));
  const g = res.cohorteGlobal!;
  return (
    <Card title="Contraste: Bomba centrífuga vs planta" scope="Los cortes de bombas se calculan solo sobre bombas">
      <Table
        rows={[
          { pob: 'Planta completa', N: g.N, Q: g.Q, D: g.D, cN: g.Q ? g.N / g.Q : null, cD: g.N ? g.D / g.N : null },
          { pob: 'Familia Bomba centrífuga', N: jk.N, Q: jk.Q, D: jk.D, cN: jk.corteN, cD: jk.corteD },
        ]}
        cols={[
          { key: 'pob', label: 'Población' },
          { key: 'N', label: 'N avisos', num: true },
          { key: 'Q', label: 'Q modos', num: true },
          { key: 'D', label: 'D h', num: true, render: (r) => fmt(r.D, 1) },
          { key: 'cN', label: 'Corte N/Q', num: true, render: (r) => fmt(r.cN, 3) },
          { key: 'cD', label: 'Corte D/N h', num: true, render: (r) => fmt(r.cD, 4) },
        ]}
      />
      <Table rows={[...jk.puntos].sort((a, b) => b.Avisos - a.Avisos)} cols={[{ key: 'Modo_falla', label: 'Modo (bombas)' }, { key: 'Avisos', label: 'Avisos', num: true }, { key: 'Detencion_media_h', label: 'h/aviso', num: true, render: (r) => fmt(r.Detencion_media_h, 2) }, { key: 'cuadrante', label: 'Cuadrante (cortes de bombas)' }]} />
    </Card>
  );
}

function DetalleModo({ c, modo, onClose }: { c: Ctx; modo: string; onClose: () => void }) {
  const rows = c.res.cohorte!.cohorte.filter((r) => r.Modo_falla === modo);
  return (
    <Card title={`OT y avisos del modo: ${modo}`} scope={describeFiltro(c.p.filtro)} actions={<button className="link" onClick={onClose}>Cerrar</button>}>
      <Table
        rows={rows}
        csvName={`ot_${modo.replace(/\s+/g, '_')}.csv`}
        cols={[
          { key: 'OT', label: 'OT' },
          { key: 'Aviso', label: 'Aviso' },
          { key: 'Equipo', label: 'Equipo' },
          { key: 'Area', label: 'Área' },
          { key: 'Downtime_h', label: 'Detención h', num: true },
          { key: 'Costo_total_CLP', label: 'Costo CLP', num: true, render: (r) => fmtCLP(r.Costo_total_CLP) },
          { key: 'linea', label: 'Origen', value: (r) => `${r.src.file}:${r.src.line}` },
        ]}
      />
    </Card>
  );
}

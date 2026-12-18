import type { Ctx } from './ctx';
import { Card, Kpi, Missing, Tag, fmt, fmtCLP, fmtInt, fmtPct } from './ui';
import { describeFiltro, COHORT_RULE } from '../core/cohort';
import { pareto } from '../core/pareto';
import { evaluar } from '../core/economy';
import { asignacionInicial, validarPrograma } from '../core/planning';

export function Resumen({ c }: { c: Ctx }) {
  const { res, p } = c;
  if (!res.calidad) return <Missing need="00_Descarga_CMMS.csv" />;
  const k = res.cohorte!;
  const lider = (cr: 'Avisos' | 'Detencion_h' | 'Costo_CLP') => pareto(res.modos, cr).filas[0]?.Modo_falla ?? '—';

  // Recomendación: escenario de mayor riesgo (desempate: escalamiento, luego eventos)
  const esc = [...res.criticidad].filter((e) => e.riesgo !== null).sort((a, b) => b.riesgo! - a.riesgo! || Number(b.escalar) - Number(a.escalar) || b.eventos - a.eventos);
  const mayor = esc[0];
  // Si el equipo ya eligió un activo en el FMECA, la recomendación sigue esa decisión; si no, el escenario de mayor riesgo.
  const elegido = p.fmeca.length ? esc.find((e) => e.Equipo === p.fmeca[0].Equipo) : undefined;
  const top = elegido ?? mayor;
  const trat = top && res.tratamientos.find((t) => t.Equipo === top.Equipo && t.Modo_escenario === top.Modo_escenario);
  const eco = trat && res.cohorteGlobal ? evaluar(trat, res.cohorteGlobal.cohorte, p.supuestos[`${trat.Equipo}|${trat.Modo_escenario}`] ?? trat.supuestos) : null;
  const asig = p.asignaciones ?? asignacionInicial(res.cartera);
  const val = res.cartera.length ? validarPrograma(res.cartera, res.capacidad, asig) : null;
  const otsTop = top ? res.cartera.filter((o) => o.Equipo === top.Equipo) : [];
  const seg = p.seguimiento.find((s) => s.tipo === 'Efecto');

  return (
    <div className="grid">
      <div className="banner">
        <b>Estado:</b> {res.loteAplicado ? 'base + lote 07' : 'caso base'} · {describeFiltro(p.filtro)} ·{' '}
        <Tag tone="warn">El programa es una propuesta: no hay ejecución real registrada</Tag>
      </div>
      <Card title="Cohorte histórica cerrada" scope={describeFiltro(p.filtro)}>
        <div className="kpis">
          <Kpi label="Registros tratados" value={fmtInt(res.calidad.conteos.tratados)} sub={`de ${fmtInt(res.calidad.conteos.brutos)} recibidos`} onClick={() => c.ir('Datos')} />
          <Kpi label="Avisos de la cohorte (N)" value={fmtInt(k.N)} sub={`${fmtInt(k.filas)} filas`} />
          <Kpi label="Detención total (D)" value={`${fmt(k.D, 1)} h`} />
          <Kpi label="Costo total" value={fmtCLP(k.C)} />
          <Kpi label="Modos (Q)" value={fmtInt(k.Q)} />
          <Kpi label="Pendientes al corte" value={fmtInt(k.pendientes.length)} sub="candidatos no cerrados" />
        </div>
        <p className="rule">{COHORT_RULE}</p>
      </Card>

      <Card title="¿Qué problema destaca?" scope={describeFiltro(p.filtro)}>
        <div className="kpis">
          <Kpi label="Líder por frecuencia" value={lider('Avisos')} onClick={() => c.ir('Malos-actores')} />
          <Kpi label="Líder por detención" value={lider('Detencion_h')} onClick={() => c.ir('Malos-actores')} />
          <Kpi label="Líder por costo" value={lider('Costo_CLP')} onClick={() => c.ir('Malos-actores')} />
          <Kpi label="Cortes Jack Knife" value={`${fmt(res.jk?.corteN, 2)} avisos · ${fmt(res.jk?.corteD, 2)} h`} sub="N/Q · D/N" />
        </div>
        <p className="muted">La prioridad depende del criterio: un modo frecuente no es necesariamente el más largo ni el más costoso.</p>
      </Card>

      <Card title="Recomendación propuesta" scope="Seis pilotos · alcance fijo (no cambia con los filtros generales) · validar con el equipo">
        {!top ? (
          <Missing need="01_Maestro_activos.csv y 03_Fallas_confirmadas.csv" />
        ) : (
          <div className="reco">
            <div>
              <h4>Qué activo intervenir</h4>
              <p>
                <b>{top.Equipo}</b> ({top.Tipo_equipo}) · modo <b>{top.Modo_escenario}</b>
              </p>
              <p>
                Riesgo {top.riesgo} = frecuencia {top.frecuencia} × consecuencia {top.consecuenciaMax} → <Tag tone={top.clase === 'Crítico' ? 'bad' : 'warn'}>{top.clase}</Tag> {top.escalar && <Tag tone="bad">Escalar: S o A = 5</Tag>}
              </p>
              <p className="muted">{top.eventos} eventos confirmados en 2025 (CSV 03). {elegido ? 'Activo elegido por el equipo en el FMECA.' : 'Escenario de mayor riesgo de la matriz.'}</p>
              {elegido && mayor && mayor !== elegido && (
                <p className="muted">
                  Mayor riesgo de la matriz: {mayor.Equipo} · {mayor.Modo_escenario} (riesgo {mayor.riesgo}, {mayor.clase}); ver su OT en Planificación.
                </p>
              )}
            </div>
            <div>
              <h4>Fundamento económico (estimación)</h4>
              {eco ? (
                <>
                  <p>{eco.Accion}</p>
                  <p>
                    Beneficio neto anual estimado: <b className={eco.beneficio !== null && eco.beneficio < 0 ? 'neg' : ''}>{fmtCLP(eco.beneficio)}</b>
                  </p>
                  {eco.beneficio !== null && eco.beneficio < 0 && <p className="muted">Beneficio negativo: la revisión de seguridad o ambiente se mantiene si corresponde escalar.</p>}
                </>
              ) : (
                <p className="muted">Sin tratamiento evaluable para este escenario.</p>
              )}
            </div>
            <div>
              <h4>Restricción</h4>
              {otsTop.length ? (
                otsTop.map((o) => {
                  const a = asig.find((x) => x.id === o.id);
                  return (
                    <p key={o.id}>
                      {o.id}: {a?.estado ?? '—'} {a?.motivo && <span className="muted">· {a.motivo}</span>}
                    </p>
                  );
                })
              ) : (
                <p className="muted">Sin OT en cartera para este equipo.</p>
              )}
              {val && <p className="muted">Programa: {val.programadas.length} OT, {fmt(val.HHtotal, 0)} HH, {val.factible ? 'sin conflictos' : `${val.problemas.length} conflicto(s)`}.</p>}
            </div>
            <div>
              <h4>Cómo se verificará</h4>
              {seg && seg.nombre ? (
                <p>
                  {seg.nombre}: {seg.formula} · meta {seg.meta} · {seg.frecuencia}
                </p>
              ) : (
                <p className="muted">
                  Completa la ficha de seguimiento de efecto en <a href="#Economia">Economía</a>.
                </p>
              )}
            </div>
          </div>
        )}
      </Card>

      {res.indicadores.length > 0 && (
        <Card title="Pilotos: confiabilidad y disponibilidad" scope="CSV 02 y 03 · año 2025 · eventos confirmados por ocurrencia (incluye abiertos)">
          <div className="kpis">
            {res.indicadores.map((i) => (
              <Kpi key={i.Equipo} label={i.Equipo} value={fmtPct(i.disponibilidad.valor, 2)} sub={`${fmtInt(i.eventos)} fallas · MTBF ${fmt(i.mtbf.valor, 1)} h`} onClick={() => c.ir('Indicadores')} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

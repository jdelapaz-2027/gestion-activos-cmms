import { useState } from 'react';
import type { Ctx } from './ctx';
import { SOURCES, SOURCE_KEYS } from '../core/sources';
import { Card, Kpi, Table, Tag, fmtInt } from './ui';
import type { Observacion } from '../core/quality';
import type { RawRow } from '../core/parse';

export function Datos({ c, onCargarCaso, onCargarArchivos, onLote }: { c: Ctx; onCargarCaso: () => void; onCargarArchivos: (f: FileList) => void; onLote: (v: boolean) => void }) {
  const { src, res, p } = c;
  const q = res.calidad;
  const [cat, setCat] = useState<string>('');
  const obs = q ? (cat ? q.observaciones.filter((o) => o.categoria === cat) : q.observaciones) : [];
  const cats = q ? [...new Set(q.observaciones.map((o) => o.categoria))] : [];
  const [ver, setVer] = useState<RawRow | null>(null);

  return (
    <div className="grid">
      <Card title="Fuentes de datos" scope="Los cálculos se ejecutan en este navegador; los archivos no se envían a ningún servidor.">
        <div className="row gap">
          <button onClick={onCargarCaso}>Cargar datos publicados del caso</button>
          <label className="button">
            Cargar mis CSV
            <input type="file" accept=".csv" multiple hidden onChange={(e) => e.target.files && onCargarArchivos(e.target.files)} />
          </label>
          <span className="muted">Selecciona los ocho archivos a la vez (00_… a 07_…). Se reconocen por el prefijo del nombre.</span>
        </div>
        <Table
          rows={SOURCE_KEYS.map((k) => ({ k, s: src[k] }))}
          cols={[
            { key: 'k', label: 'Fuente', render: (r) => SOURCES[r.k].name },
            { key: 'estado', label: 'Estado', render: (r) => (r.s ? r.s.missingColumns.length ? <Tag tone="warn">Faltan columnas: {r.s.missingColumns.join(', ')}</Tag> : <Tag tone="good">Disponible</Tag> : <Tag tone="bad">Falta</Tag>), value: (r) => (r.s ? 'Disponible' : 'Falta') },
            { key: 'filas', label: 'Filas', num: true, render: (r) => (r.s ? fmtInt(r.s.rows.length) : '—'), value: (r) => r.s?.rows.length ?? '' },
            { key: 'arch', label: 'Archivo cargado', value: (r) => r.s?.file ?? '' },
            { key: 'hash', label: 'Versión (hash)', value: (r) => r.s?.hash ?? '' },
            { key: 'uso', label: 'Funciones que la requieren', value: (r) => SOURCES[r.k].uso },
          ]}
        />
      </Card>

      <Card title="Lote de prueba 07" scope="Se agrega al historial en una copia de trabajo. No modifica operación, fallas confirmadas ni cartera.">
        <div className="row gap">
          {res.loteAplicado ? <Tag tone="info">Estado: base + lote</Tag> : <Tag>Estado: base</Tag>}
          <button disabled={!src['07'] || !src['00'] || p.aplicarLote} onClick={() => onLote(true)}>
            Agregar lote de prueba
          </button>
          <button className="ghost" disabled={!p.aplicarLote} onClick={() => onLote(false)}>
            Volver al caso base
          </button>
          <button className="ghost" disabled={!p.aplicarLote} onClick={() => onLote(true)} title="Reaplicar no debe volver a sumar los registros">
            Reaplicar lote
          </button>
        </div>
        {src['07'] && <LoteDetalle c={c} />}
      </Card>

      {q && (
        <Card title="Control de calidad del historial" scope={`Historial ${res.loteAplicado ? '+ lote 07' : 'base'} · reglas P01`}>
          <div className="kpis">
            <Kpi label="Registros recibidos" value={fmtInt(q.conteos.brutos)} />
            <Kpi label="Duplicados exactos retirados" value={fmtInt(q.conteos.duplicados_exactos)} onClick={() => setCat('Duplicado exacto')} />
            <Kpi label="Excluidos: fin < inicio" value={fmtInt(q.conteos.excluidos_cronologia)} onClick={() => setCat('Excluida: fin anterior a inicio')} />
            <Kpi label="Registros tratados" value={fmtInt(q.conteos.tratados)} />
            <Kpi label="Sin fecha de fin" value={fmtInt(q.conteos.sin_fecha_fin)} sub="se conservan" onClick={() => setCat('Sin fecha de fin')} />
            <Kpi label="Inicio = fin" value={fmtInt(q.conteos.inicio_fin_iguales)} sub="se conservan" onClick={() => setCat('Inicio igual a fin')} />
            <Kpi label="Detención > duración OT" value={fmtInt(q.conteos.detencion_mayor_duracion)} sub="horas registradas conservadas" onClick={() => setCat('Detención mayor que duración')} />
          </div>
          <ul className="rules">
            <li>Se quita solo el apóstrofe inicial; los internos de las descripciones se mantienen. OT, Aviso y Equipo se tratan como texto.</li>
            <li>Fechas del historial DD-MM-AAAA HH:mm; adjuntos en ISO. Un vacío es ausencia: no se convierte en cero.</li>
            <li>Duplicado exacto: todos los campos de negocio iguales (sin archivo ni línea). Una misma OT con datos distintos se marca para revisión, no se elimina.</li>
            <li>Las categorías de observación pueden cruzarse y no deben sumarse como filas distintas.</li>
          </ul>
          <div className="row gap">
            <label className="field inline">
              <span>Categoría</span>
              <select value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="">Todas</option>
                {cats.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <Table<Observacion>
            rows={obs}
            csvName="observaciones_calidad.csv"
            onRowClick={(o) => setVer(q.originales.find((r) => r.file === o.archivo && r.line === o.linea) ?? null)}
            cols={[
              { key: 'archivo', label: 'Archivo' },
              { key: 'linea', label: 'Línea', num: true },
              { key: 'OT', label: 'OT' },
              { key: 'Aviso', label: 'Aviso' },
              { key: 'categoria', label: 'Motivo' },
              { key: 'detalle', label: 'Detalle' },
              { key: 'afecta', label: 'Cálculo afectado / tratamiento' },
            ]}
          />
          {ver && (
            <div className="detail">
              <div className="row between">
                <b>
                  Registro original · {ver.file} línea {ver.line}
                </b>
                <button className="link" onClick={() => setVer(null)}>
                  Cerrar
                </button>
              </div>
              <div className="kv">
                {Object.entries(ver.orig).map(([k, v]) => (
                  <div key={k}>
                    <span>{k}</span>
                    <code>{v || '∅'}</code>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function LoteDetalle({ c }: { c: Ctx }) {
  const { src, conLote } = c;
  const filas = src['07']!.rows.map((r) => {
    const n = r.norm;
    const dup = conLote.calidad!.duplicados.some((d) => d === r);
    const enCoh = conLote.cohorteGlobal!.cohorte.some((h) => h.src === r);
    const enPend = conLote.cohorteGlobal!.pendientes.some((h) => h.src === r);
    let efecto = 'Fuera de la cohorte correctiva';
    if (dup) efecto = 'Copia exacta: se retira y se cuenta una vez';
    else if (enCoh) efecto = `Suma a la cohorte: +1 aviso, +${n.Downtime_h} h, +$${Number(n.Costo_total_CLP).toLocaleString('es-CL')}`;
    else if (enPend) efecto = 'Correctivo no cerrado al corte: +1 pendiente';
    else if (n.Tipo_mantenimiento === 'Preventivo') efecto = `Preventiva: fuera de la cohorte correctiva (costo preventivo +$${Number(n.Costo_total_CLP).toLocaleString('es-CL')})`;
    return { linea: r.line, OT: n.OT, Aviso: n.Aviso || '∅', Equipo: n.Equipo, Tipo: n.Tipo_mantenimiento, Estado: n.Estado, Detencion: n.Downtime_h, Costo: n.Costo_total_CLP, efecto };
  });
  return (
    <>
      <p className="muted">Efecto de cada registro (calculado por el motor, compáralo con la predicción del grupo antes de agregarlo):</p>
      <Table rows={filas} csvName="lote_07_efectos.csv" cols={[{ key: 'linea', label: 'Línea', num: true }, { key: 'OT', label: 'OT' }, { key: 'Aviso', label: 'Aviso' }, { key: 'Equipo', label: 'Equipo' }, { key: 'Tipo', label: 'Tipo' }, { key: 'Estado', label: 'Estado' }, { key: 'Detencion', label: 'Detención h', num: true }, { key: 'Costo', label: 'Costo CLP', num: true }, { key: 'efecto', label: 'Efecto' }]} />
      <p className="muted">El equipo del lote está fuera de los seis pilotos: los indicadores de confiabilidad (CSV 02 y 03) no cambian.</p>
    </>
  );
}

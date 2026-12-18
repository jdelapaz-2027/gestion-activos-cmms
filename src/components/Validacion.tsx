import type { Ctx } from './ctx';
import { Card, Table, Tag, fmt } from './ui';
import { controlesGenerales } from '../core/engine';
import { pareto } from '../core/pareto';
import { evaluar } from '../core/economy';
import { asignacionInicial, validarPrograma } from '../core/planning';

interface Fila {
  prueba: string;
  version: string;
  poblacion: string;
  unidad: string;
  ref: number | string | null;
  app: number | string | null;
  dif: number | null;
  tol: number;
  ok: boolean | null;
}

function cmp(prueba: string, version: string, poblacion: string, unidad: string, ref: unknown, app: number | string | null, tol = 0): Fila {
  if (ref === undefined || ref === null) return { prueba, version, poblacion, unidad, ref: null, app, dif: null, tol, ok: null };
  if (typeof ref === 'string' || typeof app === 'string') return { prueba, version, poblacion, unidad, ref: String(ref), app, dif: null, tol, ok: String(ref) === String(app) };
  const dif = app === null ? null : (app as number) - (ref as number);
  return { prueba, version, poblacion, unidad, ref: ref as number, app, dif, tol, ok: dif !== null && Math.abs(dif) <= tol };
}

const tolDe = (k: string) => (k.includes('CLP') ? 1 : k.includes('_h') ? 1e-6 : 0);
const unidadDe = (k: string) => (k.includes('CLP') ? 'CLP' : k.includes('_h') ? 'h' : 'registros');

export function Validacion({ c }: { c: Ctx }) {
  const { base, conLote, referencia: R, src } = c;
  const v00 = src['00']?.hash ?? '—';
  const v07 = src['07']?.hash ?? '—';
  const filas: Fila[] = [];
  if (R) {
    const rb = (R.base ?? {}) as Record<string, number>;
    const rl = (R.base_mas_lote ?? {}) as Record<string, number>;
    const cb = controlesGenerales(base);
    const cl = controlesGenerales(conLote);
    for (const k of Object.keys(rb)) filas.push(cmp(`Base · ${k}`, `00:${v00}`, 'Historial base', unidadDe(k), rb[k], cb[k], tolDe(k)));
    for (const k of Object.keys(rl)) filas.push(cmp(`Base + lote · ${k}`, `00:${v00} + 07:${v07}`, 'Historial + lote 07', unidadDe(k), rl[k], cl[k], tolDe(k)));
    const inc = (R.incidencias_base_tratada ?? {}) as Record<string, number>;
    const q = base.calidad?.conteos as Record<string, number> | undefined;
    for (const k of Object.keys(inc)) filas.push(cmp(`Incidencia · ${k}`, `00:${v00}`, 'Base tratada', 'registros', inc[k], q?.[k] ?? null));
    const lp = (R.lideres_pareto ?? {}) as Record<string, string>;
    for (const k of Object.keys(lp)) filas.push(cmp(`Líder Pareto · ${k}`, `00:${v00}`, 'Cohorte base, todas las áreas', 'modo', lp[k], pareto(base.modos, k as 'Avisos').filas[0]?.Modo_falla ?? null));
    filas.push(cmp('Corte Jack Knife N/Q', `00:${v00}`, 'Cohorte base', 'avisos', R.corte_Jack_Knife_N, base.jk?.corteN ?? null, 1e-6));
    filas.push(cmp('Corte Jack Knife D/N', `00:${v00}`, 'Cohorte base', 'h/aviso', R.corte_Jack_Knife_h_por_falla, base.jk?.corteD ?? null, 1e-6));
    for (const e of (R.pilotos ?? []) as Record<string, number & string>[]) {
      const i = base.indicadores.find((x) => x.Equipo === e.Equipo);
      const pob = `${e.Equipo} · CSV 02/03 · 2025`;
      const v = `02:${src['02']?.hash ?? '—'} 03:${src['03']?.hash ?? '—'}`;
      filas.push(cmp(`Fallas confirmadas ${e.Equipo}`, v, pob, 'eventos', e.Fallas_confirmadas, i?.eventos ?? null));
      filas.push(cmp(`Tasa ${e.Equipo}`, v, pob, 'fallas/1.000 h', e.Tasa_por_1000_h, i?.tasa.valor ?? null, 1e-9));
      filas.push(cmp(`MTBF ${e.Equipo}`, v, pob, 'h', e.MTBF_h, i?.mtbf.valor ?? null, 1e-6));
      filas.push(cmp(`Disponibilidad ${e.Equipo}`, v, pob, 'fracción', e.Disponibilidad_fraccion, i?.disponibilidad.valor ?? null, 1e-9));
    }
    for (const e of (R.criticidad ?? []) as Record<string, number & string>[]) {
      const x = base.criticidad.find((y) => y.Equipo === e.Equipo);
      filas.push(cmp(`Riesgo ${e.Equipo} · ${e.Modo_escenario}`, `01/03`, 'Escenario piloto', 'puntos', e.Riesgo, x?.riesgo ?? null));
      filas.push(cmp(`Clase ${e.Equipo}`, `01/03`, 'Escenario piloto', 'clase', e.Clase, x?.clase ?? null));
      filas.push(cmp(`Escalar ${e.Equipo}`, `01`, 'Escenario piloto', 'Sí/No', e.Escalar_S_o_A_5, x ? (x.escalar ? 'Sí' : 'No') : null));
    }
    for (const e of (R.economia ?? []) as Record<string, number & string>[]) {
      const t = base.tratamientos.find((y) => y.Equipo === e.Equipo && y.Modo_escenario === e.Modo_escenario);
      const r = t && base.cohorteGlobal ? evaluar(t, base.cohorteGlobal.cohorte) : null;
      filas.push(cmp(`H0 ${e.Equipo}`, `00/06`, 'Cohorte base del escenario', 'h/año', e.H0_h, r?.H0 ?? null, 1e-6));
      filas.push(cmp(`C0 ${e.Equipo}`, `00/06`, 'Cohorte base del escenario', 'CLP/año', e.C0_CLP, r?.C0 ?? null, 1));
      filas.push(cmp(`Beneficio ${e.Equipo}`, `00/06 (supuestos originales)`, 'Cohorte base del escenario', 'CLP/año', e.Beneficio_neto_anual_CLP, r?.beneficio ?? null, 1));
    }
    for (const e of (R.backlog ?? []) as Record<string, number & string>[]) {
      const b = base.backlog.find((y) => y.Especialidad === e.Especialidad);
      filas.push(cmp(`HH totales ${e.Especialidad}`, '04', 'Cartera', 'HH', e.HH_total, b?.HH_total ?? null));
      filas.push(cmp(`HH listas ${e.Especialidad}`, '04', 'Cartera', 'HH', e.HH_listas, b?.HH_listas ?? null));
      filas.push(cmp(`Capacidad semanal ${e.Especialidad}`, '05', 'Semana 5-9 ene 2026', 'HH', e.Capacidad_semanal_HH, b?.Capacidad_semanal_HH ?? null));
    }
    if (Array.isArray(R.programa) && base.cartera.length) {
      const ids = (R.programa as { OT_simulada: string }[]).map((x) => x.OT_simulada);
      const v = validarPrograma(base.cartera, base.capacidad, asignacionInicial(base.cartera, ids));
      filas.push(cmp('Programa de referencia: conflictos', '04/05', ids.join(', '), 'conflictos', 0, v.problemas.length));
    }
  }
  const ok = filas.filter((f) => f.ok === true).length;
  const fail = filas.filter((f) => f.ok === false).length;

  const cargar = (file: File) => {
    file.text().then((t) => {
      try {
        c.setReferencia(JSON.parse(t), file.name);
      } catch {
        alert('El archivo no es un JSON válido');
      }
    });
  };

  return (
    <div className="grid">
      <Card
        title="Tabla de concordancia"
        scope="Se compara antes de redondear. Conteos y decisiones: igualdad exacta. Sumas y cortes: 0,000001. Dinero: 1 CLP. Los valores de referencia están separados del cálculo de la aplicación."
        actions={
          <label className="button ghost">
            Cargar referencia JSON
            <input type="file" accept=".json" hidden onChange={(e) => e.target.files?.[0] && cargar(e.target.files[0])} />
          </label>
        }
      >
        <p>
          Referencia: <b>{c.referenciaNombre || 'ninguna'}</b> · {R ? <>{ok} pruebas coinciden, {fail ? <Tag tone="bad">{fail} difieren</Tag> : <Tag tone="good">0 difieren</Tag>}</> : 'Carga un JSON con el formato de Resultados_esperados.json (por ejemplo, los valores de su Excel validado).'}
        </p>
        <Table
          rows={filas}
          csvName="concordancia.csv"
          max={200}
          rowClass={(f) => (f.ok === false ? 'bad-row' : '')}
          cols={[
            { key: 'prueba', label: 'Prueba' },
            { key: 'version', label: 'Versión de fuente' },
            { key: 'poblacion', label: 'Población / filtro' },
            { key: 'unidad', label: 'Unidad' },
            { key: 'ref', label: 'Valor referencia', num: true, render: (f) => (typeof f.ref === 'number' ? fmt(f.ref, Number.isInteger(f.ref) ? 0 : 6) : f.ref ?? '—') },
            { key: 'app', label: 'Valor plataforma', num: true, render: (f) => (typeof f.app === 'number' ? fmt(f.app, Number.isInteger(f.app) ? 0 : 6) : f.app ?? '—') },
            { key: 'dif', label: 'Diferencia', num: true, render: (f) => (f.dif === null ? '—' : f.dif.toExponential(2)) },
            { key: 'tol', label: 'Tolerancia', num: true },
            { key: 'ok', label: 'Resultado', render: (f) => (f.ok === null ? <Tag>Sin referencia</Tag> : f.ok ? <Tag tone="good">Coincide</Tag> : <Tag tone="bad">Difiere</Tag>), value: (f) => (f.ok === null ? 'Sin referencia' : f.ok ? 'Coincide' : 'Difiere') },
          ]}
        />
      </Card>
      <Card title="Cómo depurar una diferencia (P09)" scope="Revisar en este orden">
        <ol>
          <li>Archivo y versión (hash en Datos)</li>
          <li>Tipos (apóstrofes, fechas, números como texto)</li>
          <li>Exclusiones y duplicados</li>
          <li>Población y corte</li>
          <li>Unión de claves (Equipo, Aviso, modo)</li>
          <li>Agregación (avisos distintos vs filas)</li>
          <li>Denominador</li>
          <li>Presentación y redondeo</li>
        </ol>
        <p className="muted">Diferencia conocida con el Excel del grupo: «tratados» y las cifras que dependen de él. El Excel conserva las 106 OT con fin anterior a inicio y la plataforma las excluye, como indica la guía (P01). No afecta la cohorte, porque son preventivas o predictivas.</p>
      </Card>
    </div>
  );
}

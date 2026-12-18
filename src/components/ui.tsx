import { useEffect, useRef, useState, type ReactNode } from 'react';
import Plotly from 'plotly.js-basic-dist-min';

const nf = (d: number) => new Intl.NumberFormat('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });

/** Formato de presentación (el cálculo conserva precisión completa). */
export function fmt(v: number | null | undefined, dec = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return 'No estimable';
  return nf(dec).format(v);
}
export const fmtInt = (v: number | null | undefined) => fmt(v, 0);
export const fmtCLP = (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? 'No estimable' : (v < 0 ? '−$' : '$') + nf(0).format(Math.abs(v)));
export const fmtPct = (v: number | null | undefined, dec = 2) => (v === null || v === undefined ? 'No estimable' : nf(dec).format(v * 100) + ' %');

export const COLORS = { s1: '#257de0', s2: '#f47230', s3: '#00b894', grid: '#e6e6e6', axis: '#666666', text: '#191919', neutral: '#8a8a8a' };

export function Plot({ data, layout, height = 380, onClick }: { data: Plotly.Data[]; layout: Partial<Plotly.Layout>; height?: number; onClick?: (label: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const base: Partial<Plotly.Layout> = {
      height,
      margin: { l: 60, r: 60, t: 40, b: 110 },
      font: { family: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif', size: 12, color: COLORS.text },
      paper_bgcolor: '#ffffff',
      plot_bgcolor: '#ffffff',
      hoverlabel: { bgcolor: '#ffffff', bordercolor: '#cccccc', font: { color: COLORS.text } },
      separators: ',.',
      showlegend: true,
      legend: { orientation: 'h', y: 1.02, yanchor: 'bottom', x: 0 },
    };
    Plotly.react(el, data, { ...base, ...layout }, { responsive: true, displaylogo: false, locale: 'es' });
    const handler = (ev: { points: { x?: unknown; text?: unknown; customdata?: unknown }[] }) => {
      const p = ev.points?.[0];
      if (p && onClick) onClick(String(p.customdata ?? p.x ?? ''));
    };
    const anyEl = el as unknown as { on?: (e: string, h: typeof handler) => void; removeAllListeners?: (e: string) => void };
    anyEl.removeAllListeners?.('plotly_click');
    anyEl.on?.('plotly_click', handler);
  }, [data, layout, height, onClick]);
  useEffect(() => {
    const el = ref.current;
    return () => {
      if (el) Plotly.purge(el);
    };
  }, []);
  return <div ref={ref} className="plot" />;
}

export function downloadText(name: string, text: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([mime.startsWith('text/csv') ? '\uFEFF' + text : text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\r\n');
}

export interface Col<T> {
  key: string;
  label: string;
  render?: (r: T) => ReactNode;
  value?: (r: T) => unknown; // valor para CSV
  num?: boolean;
}

export function Table<T>({ rows, cols, csvName, max = 50, rowClass, onRowClick }: { rows: T[]; cols: Col<T>[]; csvName?: string; max?: number; rowClass?: (r: T) => string; onRowClick?: (r: T) => void }) {
  const [limit, setLimit] = useState(max);
  const [q, setQ] = useState('');
  const val = (r: T, c: Col<T>) => (c.value ? c.value(r) : (r as Record<string, unknown>)[c.key]);
  const filtradas = q ? rows.filter((r) => cols.some((c) => String(val(r, c) ?? '').toLowerCase().includes(q.toLowerCase()))) : rows;
  return (
    <div className="table-wrap">
      <div className="table-tools">
        <span className="muted">{filtradas.length.toLocaleString('es-CL')} filas</span>
        {rows.length > 10 && <input placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />}
        {csvName && (
          <button className="ghost" onClick={() => downloadText(csvName, toCsv(filtradas.map((r) => Object.fromEntries(cols.map((c) => [c.label, val(r, c)])))))}>
            Descargar CSV
          </button>
        )}
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.key} className={c.num ? 'num' : ''}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtradas.slice(0, limit).map((r, i) => (
              <tr key={i} className={(rowClass?.(r) ?? '') + (onRowClick ? ' clickable' : '')} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                {cols.map((c) => (
                  <td key={c.key} className={c.num ? 'num' : ''}>
                    {c.render ? c.render(r) : String(val(r, c) ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtradas.length > limit && (
        <button className="ghost" onClick={() => setLimit(limit + 200)}>
          Mostrar más ({filtradas.length - limit} restantes)
        </button>
      )}
    </div>
  );
}

export function Card({ title, children, scope, actions }: { title: ReactNode; children: ReactNode; scope?: string; actions?: ReactNode }) {
  return (
    <section className="card">
      <header className="card-h">
        <div>
          <h3>{title}</h3>
          {scope && <div className="scope">{scope}</div>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function Kpi({ label, value, sub, onClick }: { label: string; value: ReactNode; sub?: ReactNode; onClick?: () => void }) {
  return (
    <div className={'kpi' + (onClick ? ' clickable' : '')} onClick={onClick}>
      <div className="kpi-l">{label}</div>
      <div className="kpi-v">{value}</div>
      {sub && <div className="kpi-s">{sub}</div>}
    </div>
  );
}

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'info' }) {
  return <span className={`tag tag-${tone}`}>{children}</span>;
}

export function Missing({ need }: { need: string }) {
  return (
    <div className="missing">
      ⚠ Esta sección requiere <b>{need}</b>. Cárgalo en <a href="#Datos">Datos</a>; no se muestran valores inventados.
    </div>
  );
}

/** Detalle de un indicador: fórmula, numerador, denominador, población, período. */
export function Traza({ formula, num, den, poblacion, periodo, nota }: { formula: string; num: ReactNode; den: ReactNode; poblacion: string; periodo: string; nota?: string }) {
  return (
    <dl className="traza">
      <dt>Fórmula</dt>
      <dd>{formula}</dd>
      <dt>Numerador</dt>
      <dd>{num}</dd>
      <dt>Denominador</dt>
      <dd>{den}</dd>
      <dt>Población</dt>
      <dd>{poblacion}</dd>
      <dt>Período</dt>
      <dd>{periodo}</dd>
      {nota && (
        <>
          <dt>Nota</dt>
          <dd>{nota}</dd>
        </>
      )}
    </dl>
  );
}

export function Field({ label, value, onChange, area, placeholder }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; placeholder?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {area ? <textarea value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} rows={2} /> : <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}

export function MultiSelect({ label, options, value, onChange }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <label className="field ms">
      <span>{label}</span>
      <select multiple value={value} onChange={(e) => onChange([...e.target.selectedOptions].map((o) => o.value))} size={Math.min(5, options.length + 0)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      {value.length > 0 && (
        <button className="link" onClick={() => onChange([])}>
          Quitar ({value.length})
        </button>
      )}
    </label>
  );
}

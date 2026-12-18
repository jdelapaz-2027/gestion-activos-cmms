import { useCallback, useEffect, useMemo, useState } from 'react';
import { SOURCES, SOURCE_KEYS, keyFromFilename, loadSource, type SourceSet } from './core/sources';
import { runEngine } from './core/engine';
import { proyectoVacio, validarProyecto, type Proyecto } from './core/project';
import { describeFiltro } from './core/cohort';
import type { Ctx } from './components/ctx';
import { downloadText } from './components/ui';
import { Resumen } from './components/Resumen';
import { Datos } from './components/Datos';
import { Indicadores } from './components/Indicadores';
import { MalosActores } from './components/MalosActores';
import { CriticidadRCM } from './components/CriticidadRCM';
import { Planificacion } from './components/Planificacion';
import { Economia } from './components/Economia';
import { Validacion } from './components/Validacion';

const VISTAS: [string, string][] = [
  ['Resumen', 'Resumen'],
  ['Datos', 'Datos'],
  ['Indicadores', 'Indicadores'],
  ['Malos-actores', 'Malos actores'],
  ['Criticidad-RCM', 'Criticidad y RCM'],
  ['Planificacion', 'Planificación'],
  ['Economia', 'Economía'],
  ['Validacion', 'Validación'],
];

const LS_KEY = 'gestion-activos-proyecto-v2';

function vistaDeHash(): string {
  const h = decodeURIComponent(location.hash.replace('#', ''));
  return VISTAS.some(([id]) => id === h) ? h : 'Resumen';
}

export default function App() {
  const [src, setSrc] = useState<SourceSet>({});
  const [vista, setVista] = useState(vistaDeHash());
  const [tieneLocal] = useState<boolean>(() => {
    try {
      return !!localStorage.getItem(LS_KEY);
    } catch {
      return false;
    }
  });
  const [p, setPState] = useState<Proyecto>(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const v = validarProyecto(JSON.parse(raw));
        if (v.ok) return v.proyecto;
      }
    } catch {
      /* almacenamiento no disponible */
    }
    return proyectoVacio();
  });

  /** Proyecto publicado junto a los datos (decisiones importadas desde el Excel del grupo). */
  const cargarProyectoInicial = useCallback(async () => {
    try {
      const r = await fetch('./data/proyecto_inicial.json');
      if (!r.ok) return false;
      const v = validarProyecto(await r.json());
      if (v.ok) {
        setPState(v.proyecto);
        return true;
      }
    } catch {
      /* sin proyecto inicial */
    }
    return false;
  }, []);
  const [referencia, setRef] = useState<Record<string, unknown> | null>(null);
  const [referenciaNombre, setRefNombre] = useState('');
  const [msg, setMsg] = useState('');
  const [cargando, setCargando] = useState(false);

  const setP = useCallback((fn: (p: Proyecto) => Proyecto) => setPState((x) => fn(x)), []);

  useEffect(() => {
    const on = () => setVista(vistaDeHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(p));
    } catch {
      /* sin almacenamiento local: usar Guardar proyecto */
    }
  }, [p]);

  const ir = useCallback((v: string) => {
    location.hash = v;
  }, []);

  const cargarCaso = useCallback(async () => {
    setCargando(true);
    try {
      const s: SourceSet = {};
      for (const k of SOURCE_KEYS) {
        const name = SOURCES[k].name;
        const r = await fetch(`./data/${name}`);
        if (r.ok) s[k] = loadSource(k, await r.text(), name);
      }
      setSrc(s);
      setP((x) => ({ ...x, aplicarLote: false }));
      try {
        const r = await fetch('./referencia/referencia.json');
        if (r.ok) {
          const j = await r.json();
          setRef(j);
          setRefNombre(String(j.caso ?? 'referencia.json'));
        }
      } catch {
        /* sin referencia */
      }
      setMsg(`Caso cargado: ${Object.keys(s).length} de 8 archivos.`);
    } finally {
      setCargando(false);
    }
  }, [setP]);

  useEffect(() => {
    cargarCaso();
    if (!tieneLocal) cargarProyectoInicial();
  }, [cargarCaso, cargarProyectoInicial, tieneLocal]);

  const cargarArchivos = async (files: FileList) => {
    const s: SourceSet = {};
    const ignorados: string[] = [];
    for (const f of Array.from(files)) {
      const k = keyFromFilename(f.name);
      if (!k) {
        ignorados.push(f.name);
        continue;
      }
      s[k] = loadSource(k, await f.text(), f.name);
    }
    setSrc(s);
    setRef(null);
    setRefNombre('');
    setP((x) => ({ ...x, aplicarLote: false, asignaciones: null }));
    const faltan = SOURCE_KEYS.filter((k) => !s[k]).map((k) => SOURCES[k].name);
    setMsg(`${Object.keys(s).length} archivos cargados.${faltan.length ? ' Faltan: ' + faltan.join(', ') + '.' : ''}${ignorados.length ? ' Ignorados: ' + ignorados.join(', ') : ''}`);
    ir('Datos');
  };

  const res = useMemo(() => runEngine(src, { aplicarLote: p.aplicarLote, filtro: p.filtro }), [src, p.aplicarLote, p.filtro]);
  const base = useMemo(() => runEngine(src, { aplicarLote: false }), [src]);
  const conLote = useMemo(() => runEngine(src, { aplicarLote: true }), [src]);

  const guardar = () => {
    const out: Proyecto = { ...p, guardado: new Date().toISOString(), fuentes: SOURCE_KEYS.filter((k) => src[k]).map((k) => ({ archivo: src[k]!.file, hash: src[k]!.hash, filas: src[k]!.rows.length })) };
    downloadText(`proyecto_gestion_activos_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 2), 'application/json');
  };
  const abrir = (f: File) =>
    f.text().then((t) => {
      try {
        const v = validarProyecto(JSON.parse(t));
        if (!v.ok) return alert('No se pudo abrir el proyecto:\n' + v.errores.join('\n'));
        setPState(v.proyecto);
        const dif = v.proyecto.fuentes.filter((x) => !SOURCE_KEYS.some((k) => src[k]?.hash === x.hash));
        setMsg(`Proyecto abierto (${v.proyecto.fmeca.length} fichas FMECA).${dif.length ? ' Atención: fuentes distintas a las cargadas: ' + dif.map((d) => d.archivo).join(', ') : ''}`);
      } catch {
        alert('El archivo no es un JSON válido');
      }
    });
  const restaurar = () => {
    if (!confirm('¿Restaurar el caso? Se reemplazan las decisiones, supuestos editados y programa locales por el proyecto publicado (guarda antes si los necesitas).')) return;
    setPState(proyectoVacio());
    cargarCaso();
    cargarProyectoInicial();
  };

  const c: Ctx = { src, res, base, conLote, p, setP, referencia, setReferencia: (r, n) => { setRef(r); setRefNombre(n); }, referenciaNombre, ir };

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <div className="logo">GA</div>
          <div>
            <h1>Gestión de Activos · Plataforma CMMS</h1>
            <div className="muted small">ACT010-B · Del Excel a una plataforma digital</div>
          </div>
        </div>
        <div className="row gap">
          <button className="ghost" onClick={guardar}>Guardar proyecto</button>
          <label className="button ghost">
            Abrir proyecto
            <input type="file" accept=".json" hidden onChange={(e) => e.target.files?.[0] && abrir(e.target.files[0])} />
          </label>
          <button className="ghost" onClick={restaurar}>Restaurar caso</button>
        </div>
      </header>
      <nav className="nav">
        {VISTAS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className={vista === id ? 'on' : ''}>
            {label}
          </a>
        ))}
      </nav>
      <div className="status">
        <span>{cargando ? 'Cargando…' : msg}</span>
        <span>
          {res.loteAplicado ? 'Base + lote 07' : 'Caso base'} · {describeFiltro(p.filtro)} · <b>Programa: propuesta, sin ejecución real</b>
        </span>
      </div>
      <main>
        {vista === 'Resumen' && <Resumen c={c} />}
        {vista === 'Datos' && <Datos c={c} onCargarCaso={cargarCaso} onCargarArchivos={cargarArchivos} onLote={(v) => setP((x) => ({ ...x, aplicarLote: v }))} />}
        {vista === 'Indicadores' && <Indicadores c={c} />}
        {vista === 'Malos-actores' && <MalosActores c={c} />}
        {vista === 'Criticidad-RCM' && <CriticidadRCM c={c} />}
        {vista === 'Planificacion' && <Planificacion c={c} />}
        {vista === 'Economia' && <Economia c={c} />}
        {vista === 'Validacion' && <Validacion c={c} />}
      </main>
      <footer className="foot muted small">Datos simulados del curso. Los cálculos se ejecutan localmente en el navegador. Las mejoras económicas son estimaciones.</footer>
    </div>
  );
}

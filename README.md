# Gestión de Activos · Plataforma CMMS (ACT010-B)

Aplicación web estática (React + TypeScript + Vite) que carga los ocho CSV del caso, reproduce las reglas comprobadas en Excel y presenta calidad de datos, indicadores, Pareto, Jack Knife, criticidad, FMECA/RCM, backlog, programa, economía y validación. Todo el cálculo se ejecuta en el navegador: no hay servidor de cálculo y los archivos propios no salen del computador.

- **Repositorio:** código, CSV del caso, pruebas y sitio compilado (`docs/`).
- **Aplicación publicada:** `https://<usuario>.github.io/<repositorio>/` (después de activar Pages).
- **Versión evaluada:** indicar el commit o etiqueta entregada (p. ej. `v1.0`).

## Requisitos

- Node.js LTS (probado con Node 22) y npm
- Git

## Instalación y ejecución local

```bash
npm install
npm run dev        # abre http://localhost:5173
npm test           # pruebas del motor (Vitest)
npm run build      # genera el sitio estático en docs/
npx vite preview --outDir docs   # revisar el sitio generado
```

## Estructura

```
src/core/          motor: lectura, reglas y cálculos (funciones puras, sin interfaz)
  parse.ts         CSV con Papa Parse, apóstrofe inicial, fechas DD-MM-AAAA e ISO, vacíos ≠ cero
  quality.ts       duplicados exactos, cronología invertida, observaciones (P01)
  cohort.ts        cohorte cerrada 2025, pendientes y filtros (P02)
  indicators.ts    tasa de fallas, MTBF y disponibilidad desde CSV 02 y 03 (P02)
  pareto.ts        resumen por modo, tres Pareto y Jack Knife (P03)
  criticality.ts   matriz de criticidad y escalamiento (P04)
  rcm.ts           recorrido de decisión RCM II (P04)
  planning.ts      backlog, programa, ventanas, HH y técnicos simultáneos (P05)
  economy.ts       H0, C0, H1, L0, L1 y beneficio neto (P06)
  project.ts       proyecto local exportable a JSON con versión de esquema (P07)
  engine.ts        orquestador y lote 07 en copia de trabajo (P08)
src/components/    vistas y gráficos (Plotly.js)
public/data/       los ocho CSV del caso del grupo y proyecto_inicial.json (decisiones importadas del Excel)
public/referencia/ referencia.json: valores del Excel del grupo para la vista Validación (separados del cálculo)
tests/             pruebas: caso del grupo contra su Excel y Caso 02 del profesor (tests/fixtures/caso02)
docs/              sitio generado para GitHub Pages (incluye .nojekyll)
```

## Reglas de datos implementadas

| Regla | Implementación |
|---|---|
| Apóstrofe inicial | Se quita solo el primer `'` de cada valor; los internos se conservan. |
| Identificadores | OT, Aviso y Equipo se tratan como texto. |
| Fechas | Historial `DD-MM-AAAA HH:mm`; adjuntos ISO `AAAA-MM-DD HH:mm`; mes `AAAA-MM`. |
| Vacíos | Ausencia (`null`), nunca cero. Un supuesto ausente muestra **No estimable**. |
| Duplicado exacto | Todos los campos de negocio iguales (sin archivo ni línea). Se cuenta una vez. |
| Misma OT con datos distintos | Se marca para revisión; no se elimina. |
| Fin anterior a inicio | Se excluye de la base tratada; se conserva fila y motivo. |
| Sin fin, inicio = fin, detención > duración | Se conservan con su observación. |
| Cohorte | Correctivo, Planificado = No, Aviso no vacío, creado en 2025, CERRADA y fin < 2026-01-01. N = avisos distintos. |
| Pendientes | Candidatos de la cohorte que no cumplen el cierre. |
| Indicadores de pilotos | CSV 02 (exposición) y CSV 03 (eventos por ocurrencia, incluye abiertos). |
| Jack Knife | Ejes log; cortes N/Q y D/N del mismo alcance; igualdad con el corte cuenta como superior. |
| Criticidad | Frecuencia 0→1, 1→2, 2→3, 3-4→4, ≥5→5; riesgo = F × máx(S, A, P); S o A = 5 escala. |
| Backlog | HH (o HH listas) / capacidad neta semanal de la misma especialidad. |
| Programa | Comprueba preparación, fecha, ventana, plazo, turno, HH, capacidad diaria y técnicos simultáneos (barrido de intervalos). |
| Economía | H1 = H0(1−rf)(1−rd); L0 = C0 + s·H0·m; L1 = C0(1−rf) + s·H1·m; B = L0 − L1 − Ctrat. Precisión completa. |
| Lote 07 | Se agrega al historial en una copia; reaplicarlo no vuelve a sumar registros. |

## Validación

`npm test` ejecuta 32 pruebas: 6 comparan el caso del grupo con los valores de su Excel (`tests/referencia/grupo/`) y 26 comparan el motor con los valores esperados del Caso 02 del profesor (`tests/referencia/caso02/`): controles base y base + lote, incidencias, indicadores de los seis pilotos, líderes de Pareto, cortes y cuadrantes del Jack Knife, criticidad, backlog, programa de referencia y economía. También prueba denominador cero, eventos abiertos, fuentes faltantes, cero válido frente a supuesto ausente y reaplicación del lote.

Tolerancias: conteos y decisiones exactos; sumas y cortes 0,000001; dinero 1 CLP.

**Diferencia conocida con el Excel del grupo:** el Excel conserva las 106 OT con fin anterior al inicio (1.587 tratados); la plataforma las excluye según la guía P01 (1.481). La cohorte, los indicadores, la criticidad, el backlog, el programa y la economía coinciden.

Para cambiar de caso: reemplazar los CSV de `public/data/` y crear un JSON de referencia con el formato de `public/referencia/caso02.json` usando los valores de su Excel validado (se puede cargar desde la vista Validación sin recompilar). En `tests/` agregar una carpeta de referencia equivalente.

## Publicar en GitHub Pages (main /docs)

1. `npm test` y `npm run build`.
2. Confirmar que existe `docs/.nojekyll` (se copia desde `public/`).
3. Subir el código y la carpeta `docs/` a `main`. **No** subir `node_modules/`, `.env` ni claves (ver `.gitignore`).
4. En GitHub: **Settings → Pages → Deploy from a branch → main → /docs → Save**.
5. Abrir la URL publicada y comprobar que se cargan el caso, los gráficos y las vistas (navegación por `#`).

Después de cada cambio: `npm run build`, commit y push de `docs/`.

## Limitaciones conocidas

- El recorrido RCM sigue la estructura estándar RCM II (Moubray); debe contrastarse con el `Diagrama_RCM_II.pdf` del curso.
- FMECA, rutas RCM, detalle de OT y fichas de seguimiento son decisiones del equipo: la plataforma entrega los formularios, no el análisis.
- El programa es una propuesta: no genera registros de ejecución.

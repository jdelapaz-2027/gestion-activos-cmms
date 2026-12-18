# Registro de uso de IA (P09)

**Grupo:** Javier de la Paz, Marco Galdames, Matías Herrera, Paula Ayancán y Sergio Leiva.
Herramienta usada: **Claude (Anthropic)**, asistente de IA, en sesiones del 7, 17 y 18 de diciembre de 2026.
Cada interacción distingue lo que propuso la IA de lo que comprobó y decidió el grupo. Responsable de las revisiones registradas: Javier de la Paz.

| Interacción | Tema | Integrante que la explica |
|---|---|---|
| 0 | Indicadores y Malos Actores | Javier de la Paz |
| 1 | Construcción de la plataforma | Sergio Leiva |
| 2 | Regla de las 106 OT (1.587 → 1.481) | Marco Galdames |
| 3 | Programa semanal factible | Matías Herrera |
| 4 | Ensayo del lote 07 | Paula Ayancán |
| 5 | Corrección en Decision_RCM | Marco Galdames |
| 6 | Columna Plataforma de Validacion_IA | Javier de la Paz |

La tercera columna indica qué integrante puede explicar cada interacción si el profesor lo pregunta: cada uno debe revisar la suya antes de la entrega (P09).

---

## Interacción 0 · Indicadores y Malos Actores (hojas del Excel)

| Campo | Registro |
|---|---|
| Herramienta y fecha | Claude · 07-12-2026 |
| Solicitud | Completar las secciones de Indicadores y Malos Actores del Excel siguiendo la guía del curso, a partir de los datos y tablas que el grupo ya había preparado. |
| Propuesta | Hojas Tipos_2025, Cohorte_2025, Tendencia_2025, tres Pareto (frecuencia, detención y costo), Jack Knife y Bombas_2025; selección de dos malos actores en bombas: Temperatura rodamiento alta (crónico, U-500-P-028) y Cavitación (agudo, U-600-P-009). |
| Comprobación | Los valores coinciden con los controles de la guía: 327 avisos de cohorte, 2.580,5 h y $511.950.484. Los equipos de los malos actores coinciden con los de peor tasa de falla en Indicadores (U-600-P-009: 2,36 y U-500-P-028: 2,18 fallas/1.000 h). Se repasó la lógica de los cuadrantes y los cortes N/Q y D/N. |
| Decisión del equipo | Aceptada; los malos actores seleccionados pasan a criticidad, FMECA y RCM. |
| Evidencia y autoría | Hojas Cohorte_2025, Malos_Actores y Bombas_2025 de EXCEL_FINAL_v4.xlsx; guía de repaso del Jack Knife. Responsable: Javier de la Paz. |

---

## Interacción 1 · Construcción del motor de la plataforma y validación con el Caso 02

| Campo | Registro |
|---|---|
| Herramienta y fecha | Claude · 17-12-2026 |
| Solicitud | Construir la plataforma React + TypeScript + Vite descrita en la guía (P00-P10) y probarla con el Caso 02 del profesor. |
| Propuesta | Motor de cálculo separado de la interfaz (`src/core/`) con las reglas de P01-P06, ocho vistas y 26 pruebas automáticas contra `Resultados_esperados.json` del Caso 02. |
| Comprobación | `npm test`: 26/26 pruebas. La vista Validación muestra 98/98 coincidencias con el Caso 02 (1.504 / 1.454 / 600 avisos / 3.044,7 h). Javier de la Paz abrió la plataforma publicada en GitHub Pages y comprobó que el Resumen mostrara los controles del Caso 02 (1.454 tratados de 1.504, 600 avisos, 3.044,7 h, $685.177.600, 17 modos y 90 pendientes) y los líderes de Pareto esperados. |
| Decisión del equipo | Aceptada como base de la plataforma y publicada en GitHub Pages (repositorio jdelapaz-2027/gestion-activos-cmms). |
| Evidencia y autoría | Commit «VERSION EN PRUEBAS» (17-12-2026); captura del Resumen publicado. Responsable de la revisión: Javier de la Paz. |

## Interacción 2 · Diferencia entre el Excel y la plataforma en «registros tratados»

| Campo | Registro |
|---|---|
| Herramienta y fecha | Claude · 18-12-2026 |
| Solicitud | Cargar los CSV del grupo en la plataforma y comparar sus resultados con el Excel validado. |
| Propuesta | Usar los valores del Excel como referencia en la vista Validación. La IA detectó que 78 de 79 controles coinciden y que «tratados» difiere: el Excel conserva las 106 OT con fecha de fin anterior a la de inicio (1.587) y la plataforma las excluye según la regla de P01 (1.481). |
| Comprobación | Las 106 OT corresponden a preventivas y predictivas, por lo que la cohorte (327 avisos, 2.580,5 h, $511.950.484) no cambia. Se verificó en Control_Datos!C9 y en la vista Datos de la plataforma (motivo «Excluida: fin anterior a inicio»). Javier de la Paz comprobó en la plataforma publicada que el Resumen mostrara 1.481 tratados de 1.587, 327 avisos, 2.580,5 h, $511.950.484, 42 modos y 55 pendientes, y los mismos líderes de Pareto y cortes del Excel (7,79 y 7,89). En CMMS_Tratado se confirmó que las 106 OT tienen Fecha_fin anterior a Fecha_inicio y que son 89 predictivas y 17 preventivas (ninguna correctiva). |
| Decisión del equipo | **Corregida en el Excel: se alinea a 1.481 registros tratados.** Motivo del grupo: más de 100 registros no cumplían el requisito cronológico (fecha de fin anterior a la de inicio), por lo que no correspondía asignarlos como tratados. Aplicación: Control_Datos!C5 y C9 pasan a fórmulas; las 106 OT quedan marcadas en CMMS_Tratado!AD (no se borran) y se retiran 81 de ellas de Tipos_2025 (1.025 → 944 OT cerradas 2025). Resultado: la vista Validación pasa de 78/79 a 80/80 coincidencias. |
| Evidencia y autoría | Commit «GRUPO 1 - ACTUALIZADO» (18-12-2026); captura del Resumen publicado; vista Validación (1 difiere); Validacion_IA!H5. Responsable: Javier de la Paz. |

## Interacción 3 · Programa semanal factible (5-9 de enero de 2026)

| Campo | Registro |
|---|---|
| Herramienta y fecha | Claude · 18-12-2026 |
| Solicitud | Completar el backlog, el programa de las 10 OT y los controles de ventana, HH y técnicos simultáneos según la pauta (págs. 10-13). |
| Propuesta | Programar TF-01, TF-04, TF-07 y TF-10 (24 HH). TF-02 queda diferida porque comparte la única ventana con TF-01 (16 HH frente a 12 de capacidad; 4 técnicos frente a un máximo de 2); se prioriza TF-01 por riesgo (20 frente a 12) y por plazo. Controles en Control_OT y Control_programa. |
| Comprobación | Control_programa: 0 saldos negativos y 0 excesos de técnicos. Prueba de detección: al programar TF-02 junto a TF-01, los controles marcan «Revisar» (16 HH > 12; 4 técnicos > 2). La plataforma confirma «Factible: sin conflictos». Cálculo manual de TF-10: 2 técnicos × 5 h (08:00-13:00) = 10 HH ≤ 12 HH de capacidad de Mecánica el 09-01, con 2 técnicos ≤ máximo 2 y dentro de la ventana 08:00-14:00; coincide con Control_OT fila 8 («Cumple» en todos los controles). |
| Decisión del equipo | Aceptada. Se programa TF-01 sobre TF-02 porque comparten la única ventana y no caben juntas (16 HH > 12; 4 técnicos > 2); TF-01 tiene mayor riesgo (20 frente a 12) y fecha límite más cercana. TF-02 queda diferida, con la alternativa del 08-01 sujeta a autorización de Operación. |
| Evidencia y autoría | EXCEL_FINAL_v4.xlsx: Programa!A10:K21, Control_OT, Control_programa. Responsable: Javier de la Paz. |

## Interacción 4 · Ensayo del lote 07 en una copia del Excel

| Campo | Registro |
|---|---|
| Herramienta y fecha | Claude · 18-12-2026 |
| Solicitud | Ensayar la actualización con el CSV 07 en una copia del libro y completar Validacion_IA!E31:E37. |
| Propuesta | Agregar las 4 filas del lote con el mismo procedimiento del libro (CMMS_Original, CMMS_Tratado ordenado por OT con marcas Z/AA, y las copias filtradas Tipos_2025 y Cohorte_2025) y calcular los controles con fórmulas en una hoja Ensayo_lote. |
| Comprobación | Las mismas fórmulas aplicadas a la base reproducen Control_Datos (1.587 / 0 / 327 / 55 / 2.580,5 h / $511.950.484). Con el lote se obtienen 1.591 / 1 / 328 / 56 / 2.586,5 h / $513.150.484 y la tasa del piloto no cambia: coincide con la predicción y con la plataforma. En la copia se verificó que la OT 4509001 aparece dos veces en CMMS_Tratado y la segunda queda marcada REPETIDO (columna Z), por lo que la cohorte suma un solo aviso (328). |
| Decisión del equipo | Aceptada: el resultado coincide con la predicción del grupo y con la plataforma. |
| Evidencia y autoría | EXCEL_FINAL_copia_lote07.xlsx (hoja Ensayo_lote); EXCEL_FINAL_v4.xlsx, Validacion_IA!E31:E37. Responsable: Javier de la Paz. |

## Interacción 5 · Error detectado en la hoja Decision_RCM

| Campo | Registro |
|---|---|
| Herramienta y fecha | Claude · 18-12-2026 |
| Solicitud | Revisar el Excel contra la pauta e indicar qué faltaba. |
| Propuesta | La IA detectó que en Decision_RCM la fila 12 (M-01) tenía el texto corrido: I12 contenía el criterio del termograma, que pertenece a M-02 (fila 13), y el control estaba en J12. Propuso un texto de control para M-01 y un estado de validación. |
| Comprobación | Se leyó Decision_RCM!I12 y se confirmó que el control corresponde a la fuga del sello de M-01 (aislar, contener, avisar a Prevención de Riesgos y escalar a Confiabilidad), coherente con el efecto del FMECA (Criticidad_FMECA fila 16). El texto anterior era el criterio de termografía de M-02. |
| Decisión del equipo | Aceptada la corrección de I12:J12. |
| Evidencia y autoría | EXCEL_FINAL_v4.xlsx, Decision_RCM!I12:J12 (comentario «Corregido»). Responsable: Javier de la Paz. |

## Interacción 6 · Columna Plataforma de Validacion_IA

| Campo | Registro |
|---|---|
| Herramienta y fecha | Claude · 18-12-2026 |
| Solicitud | Completar la columna E (Plataforma), la diferencia y el resultado de Validacion_IA (filas 5-20) con los valores de la aplicación publicada. |
| Propuesta | Copiar los valores de la vista Validación de la plataforma y calcular la diferencia con `=E−D`, comparando antes de redondear con la tolerancia declarada. |
| Comprobación | Javier de la Paz completó la columna y detectó, por el error #¡VALOR!, que cuatro valores quedaron guardados como texto; además, con 4 decimales la diferencia de la disponibilidad (1,9E-05) superaba la tolerancia de 0,000001. Se corrigió usando 6 decimales: las 16 filas quedan dentro de la tolerancia (diferencias ≤ 3,4E-07). |
| Decisión del equipo | Corregida y aceptada: valores numéricos con 6 decimales; textos comparados por igualdad exacta. |
| Evidencia y autoría | EXCEL_FINAL_v4.xlsx, Validacion_IA!E5:H20; captura de la vista Validación (80/80). Responsable: Javier de la Paz. |

---

### Nota sobre las comprobaciones

Las comprobaciones de las interacciones 2 a 5 se prepararon con apoyo de la IA (resultados verificados sobre los archivos del trabajo) y fueron confirmadas por Javier de la Paz antes de la entrega. Cada integrante debe poder explicar al menos una de estas decisiones (P09).

### Uso declarado de IA en textos

Los textos con la nota «Borrador propuesto con IA» del Excel (Malos_Actores, Criticidad_FMECA, Programa, OT_Detalle, Economia y Tablero) fueron redactados por la IA a partir de los datos del caso y revisados por el grupo y aceptados como redacción del trabajo.

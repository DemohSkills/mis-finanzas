# Di.Mi.Trip Pulse Finance — Guía para Claude

## Qué es
PWA de finanzas personales (single-page app). Funciona offline. Publicada con GitHub Pages en el repo `finanzas/`.

## Estructura
- `index.html` — toda la lógica (HTML + CSS + JS, sin dependencias externas salvo Chart.js lazy-loaded)
- `sw.js` — service worker para cache offline
- `manifest.json` — metadatos de PWA
- `icon-any-192.png`, `icon-any-512.png` (purpose any) e `icon-maskable-192.png`, `icon-maskable-512.png` (purpose maskable)
- `PENDIENTES.md` — estado, pendientes y reglas (leer al empezar)
- `tests/` — tests Playwright

## Claves de localStorage
| Clave | Contenido |
|---|---|
| `finanzas-v1` | estado principal: `{ iniciales, gastos, items, patrimonioCargado }` |
| `finanzas-v1-snaps` | snapshots diarios de patrimonio |
| `finanzas-v1-cats` | categorías de gasto personalizadas |
| `finanzas-v1-cats-income` | categorías de ingreso personalizadas |
| `finanzas-v1-cats-ganancia` | `{ categoría: boolean }` — overrides de «Cuenta como ganancia»; sin override rigen las 4 por defecto (Sueldo/Honorarios, Rendimientos, Ingresos extras, Otros ingresos). `proposito` sueldo-delux/otro-trabajo cuenta siempre y el resto de propósitos nunca. Backup: `catsGanancia` |
| `finanzas-v1-rules` | reglas de auto-categorización `[{patron, categoria, subcategoria?}]` (categoría de gasto o de ingreso) |
| `finanzas-v1-apikey` | API key de Claude Haiku (solo en el dispositivo) |
| `finanzas-v1-backup-date` | fecha ISO del último backup exportado |
| `finanzas-v1-ticker-mode` | velocidad de la cinta: `'v1'`/`'v2'`/`'v3'`/`'pause'` (migra legados `'1x'`/`'2x'`/`'scroll'`→`'v1'`, `'3x'`→`'v2'`, `'fixed'`→`'pause'`) |
| `finanzas-v1-vt-plegado` | boolean — cuadro de variaciones plegado (`true`) o desplegado (`false`, default) |
| `finanzas-v1-gc-modo` | `'dia'` (default, "Al mismo día") o `'mes'` ("Mes completo") — modo de la comparativa de gastos en la pestaña Gastos |
| `finanzas-v1-det-det-ev-cGC_e`, `finanzas-v1-det-det-ev-cIC_e`, `finanzas-v1-det-det-ev-cG_e` | boolean — estado abierto/plegado de las copias de las tarjetas de Gastos dentro de Evolución (default plegadas = `false`). Ids de las copias: sufijo `_e` (ej. `cGC_e`, `gcBrow_e`); se dibujan solo al abrirlas |
| `finanzas-v1-mig-rend-1` | flag de migración one-shot: ingresos "Ingresos extras" con 'rendimiento' en descripción → 'Rendimientos' |
| `finanzas-v1-usd-aviso` | `{ silenciadoComprar, silenciadoPagar, silenciadoEmergente: 'YYYY-MM-DD' o null, proxEmergente: ISO o null }` — avisos de USD MEP de la Visa en Inicio (`silenciadoEmergente` silencia solo el emergente del día; los valores viejos sin ese campo siguen válidos) |
| `finanzas-v1-usd-ref` | `{ cotizacion: number, fecha: 'YYYY-MM-DD' }` — dólar de referencia (Configuración); solo precarga la cotización de "Ya compré los USD", nunca se aplica solo. Va en el backup (campo `usdRef`) |
| `finanzas-v1-tema` | `'auto'` (default) / `'claro'` / `'oscuro'` / `'negro'` / `'neon-azul'` / `'neon-turquesa'` / `'neon-violeta'` — tema de la app; un valor desconocido cae en `'auto'`. Los neón: fondo `#060914` (también `theme-color`), brillo ESTÁTICO (regla fija: sin animaciones continuas, por batería; solo reacciona a `:active`); el turquesa usa `--ok` lima (`#b6ff5c`) para no confundir saldos positivos con el acento. Lista única `TEMAS_VALIDOS` en index.html |
| `finanzas-v1-pin` | PIN de acceso (string de dígitos) |
| `finanzas-v1-ocultar` | boolean — modo ojo (montos ocultos) |
| `finanzas-v1-mi-nombre-banco` | string — cómo figura el nombre del usuario en los bancos (para detectar transferencias propias) |
| `finanzas-v1-backup-meta` | `{ ts: ISO, method }` — cuándo y cómo se exportó el último backup |
| `finanzas-v1-backup-snooze` | ISO — el aviso de backup queda pospuesto hasta esa fecha/hora |
| `finanzas-v1-chart-vals` | boolean — mostrar valores sobre los gráficos |
| `finanzas-v1-chart-vis-<id>` | boolean — gráfico `<id>` oculto (`true`) o visible |
| `finanzas-v1-comp-sort` | `'venc'` (default) / `'entidad'` / `'monto'` — orden de la lista de compromisos |
| `finanzas-v1-det-<id>` | boolean — sección plegable `<id>` abierta o plegada (las copias de Gastos en Evolución usan `finanzas-v1-det-det-ev-…`, ver fila anterior) |
| `finanzas-v1-pat-chart` | `{ rango: '7'/'30'/'90'/'all', mm: 3/5/10/20/50/100/200, verP: boolean, verMM: boolean }` — preferencias del gráfico «Patrimonio neto» (default `'30'`, 3, true, true); valores inválidos caen al default |
| `finanzas-v1-var-per` | `1` (default) / `7` / `30` / `90` — período en días del cuadro de variaciones |
| `finanzas-v1-pregunta-dia` | fecha y hora ISO de la próxima aparición de «¿Gastaste algo hoy?» (ahora + `PREGUNTA_DIA_HORAS` = 3). Un valor viejo `YYYY-MM-DD` cuenta como vencido |

## «¿Gastaste algo hoy?» (cada 3 horas)
- `programarPreguntaDia()` se llama desde `initApp` y desde `visibilitychange` (junto a `evaluarAvisosUsd`, solo desbloqueada); si venció la marca, muestra `#overlayPreguntaDia`. Si hay otra `.overlay` visible, el micrófono activo, la tarjeta de voz o la app en segundo plano, reintenta cada 300 ms: nunca dos ventanas juntas.
- Los 4 botones, «✕ Más tarde» y Escape posponen 3 horas. Dictar y Adjuntar hacen `.click()` sobre `#btnVoz` / `#btnCaptura` en el mismo gesto. «Cargar a mano» no resetea un movimiento nuevo a medio cargar (con monto).
- Lista los movimientos de hoy sin `soloHistorial`, hasta 5 filas + «y N más». Las dos patas de una transferencia (`transferId`) son una fila «⇄ Origen → Destino», sin signo y en `--muted`; sin par: «⇄ Transferencia · medio».
- Tests: `pregunta-dia.spec.js`. Los demás specs importan `./_fixtures` en lugar de `@playwright/test`: deja la próxima aparición en el año 9999 al tocar el PIN. Todo spec nuevo que desbloquee debe usar `./_fixtures`.

## Borradores de gastos
- `estado.borradores = [{id, creado, fecha, monto, medio, categoria, nota}]` vive dentro de `finanzas-v1` (sin clave nueva de localStorage); viaja en el backup (`estado.borradores`) y `cargar()` lo migra a `[]`.
- Un borrador NO es un gasto: no entra en `estado.gastos`, saldos, totales, gráficos, historial ni búsqueda.
- Cruce: `_cruzarBorradores(candidatos, medio)` se llama tras la deduplicación en los importadores (Santander/MP desde `_deduplicarImp`; Visa dentro de `_visaArmarCandidatos`). Un borrador cruza con un candidato gasto no duplicado (ni agrupable) si coincide el medio, el importe (dif < 0,01) y la fecha está a ±5 días; si hay varios, gana la fecha más cercana. Cada borrador se usa una sola vez y cada candidato toma como máximo uno; el candidato toma su categoría (pisa a las reglas) y queda `c.deBorrador = id`.
- El preview NO consume: es idempotente y se recalcula. Los borradores se eliminan recién al confirmar la importación y solo los de movimientos efectivamente importados. Al confirmar, el registro del lote (`estado.importaciones[medio].borradoresUsados`) guarda una copia completa de los borradores consumidos; deshacer la importación (Santander/MP y Visa) los devuelve a `estado.borradores` sin duplicar por id.

## Borradores con cuotas (versión mínima)
- Campo opcional `b.cuotas` (entero 2–60) en el borrador; `b.monto` sigue siendo el TOTAL de la compra. `_cuotasDeBorrador(b)` devuelve el entero o 0; si no hay campo pero la nota termina en ` · N cuotas` (borradores viejos) usa ese N. La lista muestra ` · N cuotas` derivado del campo (sin duplicar si la nota ya lo trae). Carga manual: input `#borrCuotas` (vacío = pago único, valor inválido → alert); dictado: guarda `cuotas` y la nota ya no lleva sufijo.
- Cruce (solo Visa, porque Santander/MP no tienen columna de cuotas): un borrador con cuotas M cruza únicamente con un candidato con `c.cuota` `{n:1, m:M}`, mismo medio, fecha ±5 días e importe con `|c.monto − monto/M| ≤ max(2,00; 1 % de monto/M)`; gana la fecha más cercana; uso único. La vista previa dice «📝 cruzó con borrador: <cat> (cuota 1/M)» (`c.deBorradorCuotas`).
- Un borrador sin cuotas nunca cruza con candidatos de un plan (`c.cuota.m > 1`); con filas sin cuota o «1 de 1» sigue igual (importe exacto, ±5 días).
- Las cuotas 2..N NO se cruzan todavía: siguen como siempre (pendiente: que hereden la categoría de la cuota 1). Deshacer restaura el objeto completo, `cuotas` incluido.

## Editar borradores
- Formulario dentro de `<details id="det-borr-manual">` («✍️ Carga manual», cerrado al iniciar, estado no persistido); ✎ lo abre; guardar/cancelar no lo cierran. Botón ✎ (`.borr-edit`) en cada fila de `renderBorradores`: `editarBorrador(id)` carga el borrador en `#formBorrador` (abre la sección, scroll al formulario). Estado de edición en la variable `_borrEditId` (no se persiste); el botón de guardar pasa a «Guardar cambios», aparece `#btnCancelarBorrador` y la fila lleva `.borr-editando`.
- `anotarBorrador` con `_borrEditId` actualiza el MISMO objeto (id y `creado` no cambian; `cuotas` se agrega o se quita) con las mismas validaciones. Si el borrador deja de existir (borrado, consumido por una importación), `renderBorradores` llama `_salirEdicionBorrador()` y el formulario vuelve a modo normal. No toca `_cruzarBorradores` ni saldos.

## Dictado en modo borrador
- Si el transcript coincide con `/\bborrador(es)?\b/i` (código, no IA) y el modelo devuelve tipo `gasto`, `parsearVoz` muestra `mostrarConfirmBorradorVoz` ("¿Confirmás este borrador?") en lugar del panel de movimiento; con tipo `ingreso` o sin la palabra, el flujo es el de siempre.
- El prompt de Haiku pide además `cuotas` (entero, 0 si no hay) y `dias_atras` (0 hoy, 1 ayer…); si faltan se asumen 0. Fecha del borrador = hoy menos `dias_atras`.
- El medio que devuelve el modelo se valida con `_medioValido` (exacto, luego coincidencia parcial, si no `MEDIOS[0]`) y se puede cambiar en el select de Cuenta. Monto ≤ 0 o inválido: no se muestra el panel ni se guarda.
- Al guardar: `estado.borradores.push({id, creado, fecha, monto, medio, categoria, nota})`; no toca `estado.gastos` ni saldos. Con `cuotas>1` se guarda `b.cuotas` (la nota no lleva sufijo) y el panel avisa que cruza con la primera cuota del resumen (ver «Borradores con cuotas»).

- Tarjeta unificada (`mostrarConfirmVoz(monto, medio, desc, tipo, catIA, {cuotas, fecha})`, sin `mostrarConfirmBorradorVoz`): selector `.vc-tipos` de 3 botones (Gasto/Ingreso/Borrador, el activo con `.primary`). Tipo inicial: borrador si hay palabra «borrador» y la IA no dice ingreso; si no, el tipo de la IA. Cambiar de tipo redibuja conservando monto (`#vozBorrMonto`), cuenta (`#vozBorrMedio`), fecha (`#vozFecha`, input date), descripción/nota (`#vozDesc`) y categoría si existe en la nueva lista (si no: regla → categoría de la IA → Otros/Varios). No guarda con monto ≤ 0 ni fecha inválida/futura (mensaje en `#vozMsg`). Gasto/ingreso entran en `estado.gastos` con la fecha elegida; borrador en `estado.borradores`.
- Fecha hablada: el prompt incluye la fecha de hoy y pide `fecha` (YYYY-MM-DD, vacía si no hay); `_fechaVoz(fecha, dias_atras)` la valida (formato real, no futura, no anterior a 5 años); si falla usa `dias_atras`, y si no, hoy. La lista de borradores se ordena por fecha desc y, a igual fecha, `creado` desc.
## Resumen de cuenta Santander en PDF
- `_impProcesarPDFCuenta(lineas)` (lo usan el «+» y el `<input>` de Configuración) manda a `parseSantanderPDF` o a MP; de ahí en adelante es el mismo camino que el Excel (`_impProcesarBanco` + `_categorizarSant`).
- Solo «Movimientos en pesos» (hasta «Saldo total»); dólares y las páginas de tarjeta/préstamos se ignoran. Fila: `dd/mm/aa [comprobante] concepto importe(s) saldo`; las líneas siguientes son el detalle (también tras un salto de página, salteando el pie). `ref` = comprobante, o vacío. Si un saldo no cierra o falta «Saldo total», se rechaza todo. Tests: `santander-pdf.spec.js`.

## Importador Mastercard MP (PDF)
- Botón «📥 Importar Mastercard MP (PDF)» en Configuración. Lee el PDF con `_cargarPDFJS` + `_extraerLineasPDF` (los mismos del importador de Santander/MP) y `parseMastercardMP(lineas, hoyStr)` arma `{cierre, vencimiento, minimo, totalPesos, consol, movs, impuestos, omitidasUsd, difSuma, avisoPagos}`. Medio de los gastos: `Mastercard MP`.
- Formato: el «DETALLE DE MOVIMIENTOS» trae «Composición del saldo del periodo anterior» (se ignora), «Consumos» (filas `d/mmm Descripción [N de M] Operación $ pesos US$ dólares` hasta «Subtotal», sin importar el subtítulo), «Impuestos e intereses» (gasto con categoría `Impuestos e Intereses`) y «Pagos anticipados»/«Ajustes y reembolsos» (se ignoran; si el Consolidado los trae ≠ 0, aviso en el preview). Los totales se leen del bloque «Consolidado» (los del encabezado a veces vienen sin coma).
- Año: las filas no lo traen. Año del cierre = año actual, salvo que el mes de cierre esté a más de 2 meses en el futuro respecto de hoy (entonces el año anterior); una fecha de fila posterior al cierre resta un año; vencimiento < cierre suma un año.
- La fecha de cada fila es la de la compra original, también en cuotas 2..N. Fecha del gasto: la de compra si es pago único o cuota 1; la fecha de cierre si cuota n>1 (como Visa). Consumos solo en USD se omiten (se cuentan en el preview).
- La «Operación» CAMBIA todos los meses para la misma compra: NO vincula cuotas; solo forma parte del `ref` (`fecha|desc|n/m|importe|operación`) que detecta reimportar el mismo PDF. El gasto guarda `cuota {n,m}` y `plan {desc, fecha de compra, m}`.
- Categoría: reglas existentes (`_categorizarVisa`); si cuota n>1 y sin regla, hereda la de un gasto ya importado del mismo plan (descripción normalizada + fecha original + m) con cuota anterior de importe parecido (≤ max(2,00; 1 %), gana el más cercano) y el preview marca «↺ categoría heredada»; si no, queda para revisar. Dos planes con igual descripción y fecha se distinguen por importe.
- Verificación: consumos (pesos) + impuestos vs «Total a pagar» del Consolidado; diferencia > $1 → aviso amarillo (igual se puede importar), si no «✓ Suma verificada».
- Cruce con borradores, deduplicación (`_deduplicarVisaImp`), «conciliado hasta» y deshacer: igual que Visa. Saldos: los gastos entran como gastos normales (`soloHistorial:false`) del medio, como en Visa; el saldo de la deuda se ajusta a mano con «Ajustar saldo». Compromiso `resumen` de `Mastercard MP`: se actualiza (monto, cierre, proxVenc, pagoMinimo) o se crea si no existe; deshacer lo restaura o lo quita.

## Configuración (vista-config)
- 13 secciones `<details class="cfg-section" id="cfg-…" data-cfg="cfg-…">` (fotos: `id="detFotos"`, `data-cfg="cfg-fotos"`) en este orden: apariencia, informe, importar (título «🏦 Importar resúmenes»), backup, usdref, reglas, cats-gastos, cats-ingresos, recat, pin, nombre, apikey, fotos. Todas plegadas cada vez que se ENTRA a la vista (`mostrarVista`), estado no persistido; `renderConfig` nunca cambia `open`.
- Para llevar al usuario a un ajuste: `abrirCfg('cfg-xxx',{foco:'idInput'})` (abre la sección, scroll y foco); nunca solo `mostrarVista('config')`.

## Cobro semanal (Meli Extra)
- `estado.cobrosSemanales = [{id, nombre, persona, medioCobro, entradas:[{id,fecha,monto,tipo:'dia'|'desafio'}], cobradas:[{desde,hasta,bruto,neto,retencion,fechaCobro,movId}]}]` (dentro de `finanzas-v1`, va en el backup, `cargar()` lo migra a []). Las semanas se calculan (`cwSemanas`, lunes a domingo); no se guardan semanas vacías.
- Estado: en curso (hoy ≤ domingo), cerrada (pasó el domingo, no cobrada), cobrada (está en `cobradas`); cobro estimado = domingo + 3; chip «atrasada» si hoy > estimado. Bruto = suma de entradas (días + desafíos).
- «Te debe» = brutos de semanas no cobradas (`cwDebeTotal`): suma a `totales()` (Total activos), a Cobros pendientes de Patrimonio (grupo siempre visible, tarjeta `details[data-cw-id]` + botón «+ Cobro semanal») y a la tarjeta de persona en Vínculos (persona = `persona` o `nombre`).
- «Cobré»: UN ingreso en `medioCobro` por lo DEPOSITADO (categoría Sueldo/Honorarios, campos `retencion` y `bruto`); sin gasto por la retención ni otra cuenta. Deshacer último cobro borra ese ingreso (por `movId`). Ganancia bruta del mes cuenta monto + `retencion` (línea «incluye $X de retenciones»); los saldos solo ven lo depositado.
- Importar luego el resumen de Mercado Pago no duplica el depósito: `_deduplicarImp` empareja por medio, tipo, importe y ±3 días.

## Reglas fijas
- Nunca poner datos reales (saldos, nombres, claves) en el código
- No tocar la API key ni el PIN salvo que se pida explícitamente
- No romper datos existentes en localStorage — siempre migrar con valores por defecto
- Trabajar y commitear SOLO en la rama `trabajo-nocturno`. Agregar archivos por nombre (nunca `git add -A`). NUNCA hacer push ni merge a `main`: publicar lo hace el usuario después de la revisión (ver "Flujo de publicación" en `PENDIENTES.md`).
- Al cerrar cada tarea: añadir una línea fechada en `HISTORIAL.md` bajo "Cronología" con qué se cambió y por qué. Sin datos personales (el repo es público). Incluir `HISTORIAL.md` en el mismo commit.

## Ahorro de contexto (leer antes de tocar código)
- `index.html` pesa ~340 KB (~6100 líneas). NO lo leas completo: cada lectura completa consume decenas de miles de tokens.
- Para ubicar algo: `grep -n "nombreFuncion" index.html` y leé solo ese tramo con `Read` (offset/limit). No hay mapa fijo (las líneas cambian). Para ubicar secciones: `grep -n "^// [A-Z]" index.html`; el CSS termina en el primer `</style>` y el JS principal empieza en el segundo `<script>`.
- Hacé ediciones puntuales (`Edit`), no reescribas el archivo entero.
- Una tarea por conversación. Para probar lógica, extraé la función y corrala con `node`; evitá el navegador con capturas salvo que se pida. Los tests Playwright (`npx playwright test`) sí se corren antes de cada commit.
- No leas `HISTORIAL.md` completo: para registrar un cambio solo agregá la entrada nueva al final del archivo, sin releer el resto.
- Al empezar una tarea, leé `PENDIENTES.md` (estado, pendientes y reglas); al cerrarla, actualizalo con un Edit puntual.

## Gráficos neón
- `mkChart` es el único punto de creación de gráficos. Con tema `neon-*` (`_esNeon()`) llama a `_neonizar(cfg,id)` y agrega el plugin `neonGrafico` (degradés recreados en `beforeDraw` con la geometría actual; brillo `shadowBlur` solo en líneas, en `beforeDatasetDraw`/`afterDatasetDraw`). El gráfico queda marcado con `chart.$neon` y `canvas.dataset.neon='1'`; en los demás temas no se toca nada.
- Solo `cP` y `cG`/`cG_e` toman el tono del tema (`--neon-a`); el resto conserva sus colores con significado (rojo deuda/gasto, verde ingreso, paletas por categoría/entidad).
- Pulido neón (2026-11-02): `.ev-sep` y `.imp-fijo-tag` usan `--neon-1`/`--neon-2` y `--ok` (con brillo estático); `.tk-row` ya lo cubría la regla neón (`--ok`/`--danger`); aros `.avd-arco`/`.avd-seg` con `drop-shadow`. En `_neonizar`, la curva «actual» de la comparativa (`cGCurva`/`cGCurva_e`, la de `#fb923c`) toma el tono del tema; la anterior queda en `#94a3b8` (= `--muted`). Paletas por categoría/entidad (`PALETA_GASTOS`, `S7`, `AVD_COLORES`, líneas de `cD`) conservan sus colores: no se mapean a neón sin decisión de color.
- `aplicarTema` recrea los gráficos (Evolución y Gastos) y descarta las copias `_e` plegadas para que se redibujen al abrirlas.

## Cuentas
- `MEDIOS`: Banco Santander, Mercado Pago, Astropay, Visa Santander, Mastercard MP, Efectivo, American Express, **Reservas MP**.
- **Reservas MP** es un ACTIVO aparte (dinero reservado en Mercado Pago, arranca en $0; `cargar()` la migra a 0). Está en `MEDIOS_CUENTA` (Transferir / Pagar tarjeta) y en el grupo ACTIVOS de `renderSaldos` (fila de una línea, clase `.saldo-activo`). Suma a Activos y patrimonio, pero **NO entra en `MEDIOS_NO_TARJETA`**: no cuenta en «Disponible hoy» (ni en «Con total Visa») porque no es gastable hoy. Los importadores no la tocan (integración con el resumen de MP: pendiente).

## Propósito de las transferencias recibidas
- Los ingresos de categoría `Transferencia recibida` (y no `transferencia:true`) pueden tener `proposito`: `sueldo-delux` / `otro-trabajo` / `reembolso` / `prestamo` / `familia` / `otro`. Sin valor = sin clasificar. Por ahora NO afecta saldos, totales ni gráficos.
- `estado.reglasRemitente = [{clave, proposito}]` (clave = descripción sin el prefijo «transferencia recibida», sin tildes y en minúsculas; viaja en el backup dentro de `estado`, `cargar()` lo migra a `[]`). `sueldo-delux` y `otro-trabajo` nunca crean regla (los terceros cambian cada mes): lo impone `_guardarReglaRemitente`.
- Sugerencia (`_sugerirProposito`): regla del remitente → si la descripción contiene el último apellido de «Mi nombre en los bancos» → `familia` → nada. La sugerencia NO se guarda: el movimiento queda sin propósito hasta «Guardar» en el modal `#clasifModal` (`abrirClasifTransf(ids?)`), que se abre al final de `_confirmarImpBanco` con las transferencias recibidas nuevas, y desde el aviso `#avisoTransf` de Movimientos (todas las sin clasificar + las ya clasificadas en un desplegable, para cambiarlas).
- «Recordar a esta persona»: tildada sola para familia/préstamo, oculta para sueldo-delux/otro-trabajo. «Marcar todas como Sueldo Delux» solo toca filas sin sugerencia y sin propósito.

## Reservas en el importador de Mercado Pago (cuenta)
- `_REGLAS_MP` (al principio, antes de las genéricas): textos «reserva por gastos», «reserva programada», «dinero reservado» → `reserva:'enviar'` (MP gasto + contraparte ingreso en Reservas MP); «dinero retirado» → `reserva:'retirar'` (MP ingreso + contraparte gasto en Reservas MP). Categoría `Transferencia entre cuentas`, `transferencia:true` y mismo `transferId` en ambos lados, mismo `lote` (deshacer revierte todo). No cuentan en totales (`!g.transferencia`) ni van a «para revisar». La vista previa las muestra como «↔ Reservas MP» con monto neutro.
- Rendimientos al retirar: `_reservaRendPlan(cands)` recorre las reservas nuevas en orden cronológico con el saldo de Reservas MP a esa fecha (existentes + las del mismo lote ya procesadas); si es menor que el retiro, `c._rend` = diferencia. Al confirmar se crea antes de la transferencia un ingreso `Rendimientos` en `Reservas MP` («Rendimientos de reservas (al retirar)»), que SÍ cuenta como ingreso; la vista previa muestra «+$X rendimientos de reserva». Idempotencia: la contraparte de MP se deduplica por `ref` / fecha + importe + medio como el resto.

## Dictado de días trabajados (modo Trabajo)
- `mostrarConfirmVoz` suma el tipo `trabajo` («🛠 Trabajo») solo si hay `estado.cobrosSemanales`. `parsearVoz` llama antes a `_trabajoVoz(transcript)`: si el texto (sin tildes) trae una palabra del `nombre`/`persona` de un cobro (≥3 letras, sin «extra/semanal/cobro…») y un verbo de trabajo (trabaj, labur, hice, gané, entreg, repart) abre este modo con ese cobro; «desafío» → Desafío. Sin coincidencia de nombre no abre (el botón queda a mano).
- Tarjeta: Cobro, Es un (Día/Desafío), Monto, Fecha; sin Cuenta/Categoría/Descripción. Muestra «Semana dd/mm al dd/mm: hoy llevás $X → quedaría en $Y» de la semana de la fecha y aviso amarillo si ya hay entradas `dia` ese día (no bloquea). «Sumar a la semana» usa `cwValidarEntrada` + `cwNuevaEntrada` (las mismas que «+ Sumar»); no toca gastos ni saldos.

## Cobro semanal: historial y resumen
- `cobradas[]` admite `historial:true` (sin `movId`; `neto`/`retencion` pueden ser `null`): semana informativa cargada con «Cargar semanas anteriores». No crea ingreso ni toca cuentas, Total activos o ganancia del mes. «Deshacer último cobro» la ignora; se borra de a una desde la lista. «📊 Resumen» (`cwResumen`) suma pendientes + cobradas (con historial); el promedio de retención usa solo semanas con neto. Estado del resumen: `finanzas-v1-det-cw-res-<id>` (default plegado).

## A pagar (orden por vencimiento)
- Cuotas con `pendientes>1` se proyectan en cada mes siguiente (`_compProyHtml`, solo «Editar»); los fijos aparecen en todos los meses mostrados (desde el actual hasta el mayor entre la última cuota proyectada y +5 meses, tope 48). Desde el 4.º mes los grupos arrancan plegados y sin «Pagué». Vistas entidad/monto y `compromisosMes` no cambian.

## Reparto de cobro
- En `guardarCobre`, si bruto > `it.monto` y hay otros ítems de la misma `persona` (grupo Cobros pendientes, activo, monto>0, nombre sin «peaje») se abre `#repartoModal` (`abrirReparto`/`confirmarReparto`). Reparto por defecto: primero el ítem cobrado, el sobrante a los siguientes en orden de tarjeta. `_aplicarCobro` crea UN ingreso y una entrada `historial` por ítem con `repartoId` común; `deshacerUltimoCobre` con `repartoId` revierte todas las partes. Pendiente: importación (no hecha).

## Reparto desde la clasificación (Sueldo Delux)
- Al guardar en `#clasifModal` una transferencia que pasa a `sueldo-delux` (solo si antes no lo era) y sin `g.repartido`, `_clasifGuardar` arma una cola (`_clasifCola`, por fecha asc) y `_clasifSiguiente` abre el cuadro de `abrirReparto` con `deImport:true` (ítems de `_repartoDelux()`: persona /delux/, Cobros pendientes, monto>0, sin peaje). Monto y cuenta = los del movimiento; NO se crea ingreso.
- `_aplicarRepartoImport`: baja cada ítem y agrega historial `{accion:'cobre', monto, gastoId, deImport:true, repartoId?}`; marca `g.repartido=true`. Botones: Confirmar / «No repartir» (sigue sin tocar ítems) / Cancelar (revierte ítems y flags de la sesión y vuelve a la clasificación sin guardar; nada se persiste hasta `_clasifFinalizar`).
- `deshacerUltimoCobre` con `deImport`: restaura montos, NO borra el movimiento y quita `repartido`. Reclasificar a otro propósito no toca ítems; la fila avisa que el reparto sigue vigente.

## Botones ✕/✎ compactos del Cobro semanal
- `.cw-h-del`, `.cw-h-quitar`, `.cw-e-del`, `.cw-e-ed` (y `.cw-h-ed`): 22 px de alto, borde fino; el área tocable de 36 px es un `::after` transparente. En `.cw-cobrow` la fecha va arriba y el dato (`.cw-dato-t`) debajo.
- `cobradas[].estimado:true` (solo historial con `neto`): el depositado fue calculado, no real. Se muestra con «~»; `cwResumen` devuelve `estimadas`. Editar con ✎ (`cwEditarHistorial`/`cwGuardarEdHistorial`, modal `#cwHistEdModal`) permite reemplazarlo por el real.

## Micrófono flotante y padding inferior
- `#fabVoz` apila dos botones de 56 px: `#btnCaptura` («+», verde) arriba de `#btnVoz`. `main` lleva `padding-bottom: calc(160px + env(safe-area-inset-bottom))` para que el final de cada pestaña quede sobre ambos. Excepción: Inicio (90 px) por su presupuesto de altura en `inicio-compacto.spec.js`. Con la tarjeta de voz abierta (`#voiceConfirm`) el «+» se oculta.

## Ganancia del mes: comparación «vs mes anterior»
- `_ganCmpValida(ym)`: solo se dibuja `#ganCmp` si el movimiento más antiguo de `estado.gastos` es ≤ día 7 del mes anterior (si no, el mes anterior está incompleto: se oculta sin mensaje).

## Informe: cobro semanal
- `buildInformeHTML` agrega, por cada cobro semanal con `cwDebe(cs) > 0`, una línea «<nombre> (te debe)» al grupo Cobros pendientes y a la tabla «Cobros pendientes» (sin tocar `estado.items`), y una fila `.inf-tot-activos` «Total activos» igual a `totales().activos`.

## A pagar: detalle del resumen y cuotas incluidas
- Ciclo de un resumen (`_cicloResumen`): fechas en (`cierreAnterior`, `cierre`]. `comp.cierreAnterior` se guarda junto a `cierre` en los importadores Visa y Mastercard MP (el cierre previo; deshacer lo restaura) y al editar el cierre hacia una fecha posterior. Si falta o no es menor que `cierre`, el fallback es `addMeses(cierre, -1)`. Sin `cierre` no hay ciclo (ni detalle ni exclusión).
- Detalle plegable (`details.comp-detalle` en `_compRowHtml`, siempre plegado, sin persistir): gastos (`tipo==='gasto'`, no transferencia) con `medio === entidad` dentro del ciclo (`_gastosDeResumen`) + cuotas incluidas. Puede no coincidir con `c.monto` (el resumen incluye intereses/ajustes y las cuotas 2..N entran con fecha de cierre); es informativo.
- Cuota incluida (`_cuotaResumen`): `tipo==='cuota'`, sin `itemNombre`, con `(medioPago||entidad)` igual a la entidad de un resumen con pendientes y `proxVenc` dentro de su ciclo. No se lista como fila propia ni suma a «Cuotas» del mes, ni en `compromisosMes` (solo su 1.ª ocurrencia) ni en el informe; sus pendientes posteriores siguen proyectándose.
- Pagar el resumen: en `_ejecutarTransf`, cuando el pagado del ciclo alcanza `c.monto`, `_descontarCuotasResumen` baja un pendiente (y avanza `proxVenc` un mes) a cada cuota incluida; un pago parcial no las toca. Deshacer la transferencia no las restaura.

## Subcategoría de gastos e Informe por categorías
- `g.subcategoria` (string opcional, en `tipo==='gasto'` y también en ingresos no transferencia; ausente = sin subcategoría, nunca string vacío). Se escribe solo desde `#form` (campo `#subcategoria`); los importadores no la tocan. Etiqueta `.subcat-tag` en las dos listas de Movimientos (`_subcatTagHtml`) abre `empezarEdicion(id,{foco:'subcategoria'})`.
- `#form`: chips `#subcatSug` (hasta 5 de la misma categoría, por frecuencia) y sugerencia `_subcatSugerir`: gasto más reciente con la misma descripción normalizada (`_normT`) que tenga subcategoría; se precarga con aviso `#subcatAviso`, se retira si cambia la descripción y deja de actuar apenas el usuario toca el campo (`_subcatTocado`). No se guarda sola.
- Informe: `buildInformeHTML(opts.categorias)` filtra `movBase` y el detalle por categoría (cuentas y patrimonio no). Con exactamente 1 categoría agrega `.inf-sec-desglose` (grupos `details.inf-grp`: subcategoría, o descripción igual/similar con «(por descripción)»). Estado `_infCats` (no persistido). El detalle `compacto` es `details.inf-todos` «Todos los movimientos (N)» plegado; `beforeprint` abre los `details` de `#informePrint`. Casillas `#infPrResumen/#infPrDesglose/#infPrTodos` → clases `no-pr-*` en `#informePrint` que ocultan secciones solo al imprimir.

## Fijos en dólares
- `compromiso.moneda` (solo tipo `fijo`): `'USD'` o ausente (= ARS; nunca se guarda `'ARS'`). Select `#fijoMoneda` en `#fijoModal`. Las filas muestran `US$ N`; `rChartF` excluye los no-ARS del gráfico/badge y su nota informa cantidad y total en USD. El modal «Pagué» y los demás totales de fijos (A pagar, informe, compromisos del mes) NO distinguen moneda todavía: un fijo en USD se suma como pesos allí.

## Dividir una compra en categorías
- `g.grupoDivision` (string opcional, mismo valor en todas las partes de una compra dividida). Cada parte es un gasto normal e independiente (misma `fecha`/`medio`/`descripcion`, su `categoria`/`monto`, sin `subcategoria`), así que totales, Informe y CSV las ven como gastos sueltos.
- `#form`: `#btnDividir` (dentro de `#divBox`, visible solo con `tipo==='gasto'`) activa `_divModo`: oculta categoría y subcategoría y muestra filas `.div-fila` (mín. 2; la suma debe igualar `#monto`, si no `alert` y no guarda). Al guardar crea N gastos con un `grupoDivision` nuevo; si se editaba un grupo (`_divEditGrupo`) o un gasto suelto, lo reemplaza.
- `renderHistorial` arma `divGrupos` (con todas las partes de `estado.gastos`, aunque la búsqueda encuentre solo una) y `_appendDivDiv` dibuja UNA fila `.gasto-div` por grupo en las dos ramas. `empezarEdicionDivision(grupo)` / `borrarDivision(grupo)`. Un grupo con una sola parte (huérfano) se muestra como gasto normal.

## Pantalla de PIN y retoques visuales
- `#pinScr .pin-box` es una columna flex de alto completo: `.pin-top` (`flex:1 1 auto`, centra el logo en el espacio libre; solo el logo `.pin-logo`: ícono de velas de 132 px, «Di-Mi-Trip», «Pulse Finance» y una línea de tendencia dorada `#eab308` sutil) y `.pin-bottom` (título, subtítulo, puntos —con poco margen—, error, teclado y aviso) pegado al borde inferior. No hay `.pin-spacer`. Con `max-height:720px` el logo se achica (88 px) para que el teclado entre completo; `#pinScr` hace scroll vertical como red de seguridad. Sirve para ingresar, crear y confirmar (mismo HTML).
- `html{background:var(--bg)}` (todos los temas): evita ver el fondo por defecto del navegador en el notch/barra inferior o con rebote de scroll.
- Tarjeta de fijos (`rChartF`): las etiquetas del eje Y llevan el nombre completo y se recortan con «…» en `ticks.callback` solo si superan el 45 % del ancho del gráfico (medido con `measureText`).
- `.tk-btn` (velocidad de la cinta): padding horizontal 14 px.

## Recategorizar movimientos (solo gastos)
- Sección `#cfg-recat` («↻ Recategorizar movimientos», entre «Categorías de ingresos» y «PIN»). Flujo en 2 pantallas dentro de la misma sección (`#recatPaso1/2`, estado en `_recat = {ids, sel}`, no persistido): (1) filtro (categoría actual obligatoria, subcategoría actual «Todas» por defecto, desde/hasta opcionales, inclusivos) → (2) pantalla única: cada fila (`.recat-fila`, `data-id`) lleva checkbox `.recat-chk`, badge `.recat-medio` con la cuenta, fecha, subcategoría, monto y su propio `<select class="recat-dest">` (`getCats()`, «— no mover —» por defecto; elegir uno marca la fila sin tildar). Barra `.recat-barra`: «N tildados» (`#recatNTild`) + `#recatMoverA` + `#btnRecatAplicar` (solo habilitados con ≥1 tildado; Aplicar solo PRELLENA el select de las filas tildadas, no guarda). `#btnRecatGuardar` («Guardar cambios») se habilita con ≥1 fila con destino distinto de su categoría actual (`_recatPendientes`); `recatConfirmar` fija `categoria` y BORRA `subcategoria` de cada una, `guardar()` + `render()`, mensaje «✓ N gastos recategorizados.» y vuelve al paso 1. No hay paso 3 ni «+ Crear categoría» aquí.
- Solo entran gastos (`tipo==='gasto'`, sin `transferencia`); ingresos y transferencias no. No cambia saldos ni crea claves de localStorage nuevas. Las categorías de origen incluyen las que aparezcan en gastos aunque ya no estén en `getCats()`.
- «🏷 Categorías de gastos» (`renderCfgCats`): cada categoría es un `.cat-blk` con chip, botón `.recat-btn` («↻ Recategorizar» → `abrirRecat(cat)`, categoría preseleccionada) y sus subcategorías (`recatSubcats`, únicas y no vacías, en `.cat-sub`).

## Swipe entre pestañas
- `document` escucha `touchstart`/`touchmove`/`touchend`/`touchcancel`, todos passive (nunca `preventDefault`: no bloquean el scroll ni el tooltip de Chart.js). El gesto arranca en CUALQUIER punto de la pantalla (ya no hay `SWIPE_BORDE`), con un solo dedo; `touchmove` solo anota el último punto/tiempo y sin `.overlay` visible (PIN, modales). Cuenta como swipe si |dx| ≥ 60 px (`SWIPE_MIN`) y |dx| ≥ 1,5·|dy| (el scroll vertical no se toca) y la velocidad |dx| ÷ (tiempo de `touchend` − `touchstart`, `e.timeStamp`) ≥ 0,5 px/ms (`SWIPE_VEL`): un golpe rápido cambia de pestaña, un arrastre lento (gráficos, scroll) no. Izquierda = pestaña siguiente, derecha = anterior, en el orden de `.tabs button`; en los extremos no hace nada. `swipeCambiar(dir)` llama a `mostrarVista` y anima la vista con `.sw-izq`/`.sw-der` (una sola vez, 0,22 s; sin animación con `prefers-reduced-motion`). Tests en `swipe-pestanas.spec.js`.

## Préstamos: seguimiento contra un fondo
- Solo ítems del grupo «Préstamos con personas». Campos opcionales del ítem (dentro de `finanzas-v1`, sin clave nueva): `refInicial` (valor del fondo al prestar), `escala` (informativa; si falta `refInicial` y hay escala, `refInicial = monto ÷ escala`), `montoOriginal` (monto al cargar la referencia; no se pisa al editar), `refActual` y `refFecha` (última actualización). Quitar la referencia en el formulario borra los cinco. Sin `refInicial` el préstamo funciona exactamente como antes.
- Formulario `#formItem`: `#itemRefBox` (`#itemRefInicial`, `#itemEscala`) visible solo con grupo «Préstamos con personas» (`_itemRefVis`).
- Botón «📈 Fondo» (junto a «± Ajustar», en Patrimonio y Vínculos) abre `#fondoModal`: el usuario carga a mano el valor de hoy; `_fondoSugerida(it, hoy) = montoOriginal × hoy / refInicial` y se muestra la diferencia contra el monto actual. No hay tasa ni cálculo automático. Devoluciones/préstamos adicionales NO alteran `montoOriginal` (se siguen cargando con ± Ajustar).
- Aplicar (`guardarFondo`): fija `monto` a la sugerida y agrega al historial `{accion:'interes', monto:<diferencia con signo>, medio:'', gastoId:null, refValor, refAnterior, fechaRefAnterior}`. NO crea gasto/ingreso ni toca cuentas (el interés no mueve plata). «Deshacer último» (`deshacerUltimoAjuste`) revierte el monto y restaura `refActual`/`refFecha`. El detalle muestra «📈 Fondo: inicial X · última: Y (fecha)» (`_fondoInfoHtml`). Tests en `prestamo-fondo.spec.js`.


## Gráfico «Patrimonio neto» (cP): rango, media móvil y chips
- `rChartP` arma `#pCtl` (botones `.p-rango` 7 días/30 días/90 días/ALL + chips `.p-chip`) y el chart con 2 datasets: [0] Patrimonio neto, [1] «Media móvil (N períodos)» (`keepColor`: `_neonizar` no le pisa el amarillo). Opciones: `interaction:{mode:'index',intersect:false}`; el Δ del tooltip solo en la serie 0. Sin texto de ayuda visible: la interacción vive en los chips.
- `_pFiltrarRango(data, rango)`: últimos N días contados hacia atrás desde el último snap, con ambos extremos (7 → hasta 8 puntos); `'all'` o poca historia = todo. El badge de variación se calcula sobre el rango visible. Default `'30'`.
- `_pMediaMovil(vals, p)` sobre el rango visible; si `p` > puntos devuelve `null` y el dataset 1 queda con todos `null` (no se dibuja, sin error). `_pSigPeriodo`: ciclo 3,5,10,20,50,100,200 → 3 (se toca el texto «Media móvil (N períodos)»).
- La rayita de cada chip (`.p-chip-sw`) oculta/muestra el dataset (`setDatasetVisibility`, no lo borra). Preferencias en `finanzas-v1-pat-chart` (ver tabla). Tests: `patrimonio-grafico.spec.js`.
- Relleno de arranque (solo visual): `_pMMRelleno(vals,mm,p)` reemplaza los `null` iniciales de la media por una recta desde `vals[0]` hasta el primer valor real (`mm[p-1]`); `_pMMAlfa(i,p)` da la opacidad del segmento (0,15 en el primero → 1 al llegar al dato real) y el dataset la aplica con `segment.borderColor` por `p0DataIndex`. `dataset.mmDesde` = índice del primer valor real (0 si no hay media); el tooltip oculta la serie 1 antes de ese índice. Sin media (período > puntos) o con la serie apagada no se dibuja nada. Sin `borderDash`, sin markers.

## Snapshots de patrimonio: relleno de huecos
- `guardarSnap` (antes de guardar el de hoy) llama a `_snapsHuecos(snaps, hoy)`: si hay un snapshot previo, genera uno por cada día sin snapshot entre el último existente (exclusive) y ayer (inclusive), con `estimado:true` (se muestran «(estimada)» en Configuración › Fotos). Sin snapshot previo no rellena nada; nunca pisa uno existente; tope `SNAP_RELLENO_MAX` = 400 días (igual que los snapshots conservados).
- Saldos de MEDIOS a cada fecha: `_saldosMediosEn(fechas)` (un solo recorrido sobre los gastos ordenados por fecha; mismo criterio que `saldoDe`: sin `soloHistorial`, gasto resta, ingreso suma, pero con `fecha ≤ día`). `totalesMediosA(fecha)` es la parte de `totales()` que viene de `MEDIOS` a esa fecha. `saldoDe` y `totales()` no cambian (siguen siendo el saldo de HOY).
- **LIMITACIÓN CONOCIDA Y ACEPTADA**: `estado.items` (créditos, préstamos, Patrimonio/Vínculos) y `cwDebeTotal()` se suman con su valor ACTUAL en cada día rellenado; no hay registro para reconstruir su historia. Solo la parte de cuentas y tarjetas es retroactiva. Tests: `snapshots-huecos.spec.js`.

## Filas de ítems: layout y ✎ en Vínculos
- Fila de ítem (Patrimonio `filaItem` → `.item`; Vínculos `li` de `.persona`): `flex-wrap:wrap` con dos grupos: `.it-main`/`.vinc-main` (nombre + monto, `flex:1 1 auto`, el monto `nowrap`) y `.it-acc`/`.vinc-acc` (botones, `margin-left:auto`). Si los botones no caben al lado, saltan enteros a una 2.ª línea; el nombre solo parte por palabras (`overflow-wrap:break-word`, nunca `anywhere`). Los selectores de descendiente (`.item .edit`, `.vinc-nom`, `button.mini`) siguen válidos; evitá selectores de hijo directo.
- Vínculos: cada ítem lleva `button.edit` (✎) → `editarItem(it.id)`. Los demás botones se buscan con `button.mini` (el de ajuste/cobré es `button.mini:not(.fondo-btn)`), no con `querySelector('button')`. Tests: `vinculos-editar-layout.spec.js` (360/390/412 px).

## Movimientos: panel de filtros («⚙ Filtros»)
- `#btnFiltrosMov` (junto a `#busqMov`) abre/cierra `<details id="det-filtro-mov">` (plegado por defecto; memoria vía `initDet`, clave `finanzas-v1-det-det-filtro-mov`). Los filtros elegidos NO se persisten (solo el plegado). Estado: `_fm` (aplicado) y `_fmD` (borrador del panel); forma `{cats:[], subs:{cat:[sub]}, per:''|'mes'|'ant'|'3m', desde:'', hasta:''}`. Chips en `#fmCats` (`getCats()` + categorías de `estado.gastos` fuera de lista; `getCatsIncome()` en una segunda fila «Ingresos»), subcategorías en `#fmSubs` con el criterio de `recatSubcats(cat)`, períodos en `#fmPer` (selección única), `#fmDesde`/`#fmHasta` (usar fechas deselecciona el período y viceversa).
- Nada se aplica hasta «Aplicar» (`#fmAplicar`: valida desde ≤ hasta, copia `_fmD`→`_fm`, `renderHistorial`, cierra); «Limpiar» (`#fmLimpiar`) vacía panel, filtro aplicado y `#busqMov`. `#fmBadge` en el botón cuenta categorías + 1 si hay período/fechas.
- Lógica pura: `_rangoPeriodo(per, hoyStr)` (meses calendario con ambos extremos; «Últimos 3 meses» = mes actual + 2 previos), `_fmPred(f)` (null sin filtros; categoría OR entre las elegidas; si una categoría tiene subcategorías elegidas, sus gastos deben coincidir con alguna; rango inclusivo), `filtrarMovimientos(q, lista, f)` combina texto y panel en AND. `renderHistorial` entra en modo búsqueda (`buscando`) con texto o panel activo. Tests: `filtros-movimientos.spec.js`.

## Dictado de cobros (modo Cobro)
- `mostrarConfirmVoz` suma el tipo `cobro` («🤝 Cobro») si hay ítems de Cobros pendientes con saldo (`_cobrosPendVoz`). `parsearVoz` llama a `_cobroVoz(transcript)` (sin IA) solo cuando la IA dijo `ingreso` y no matcheó trabajo: verbo de pago (pagó/devolvió/canceló/saldó/transfirió…) + palabra de `nombre`/`persona`. Un solo ítem → preseleccionado (`opts.itemId`); varios → sin preselección (desplegable `#vozItem` vacío, «Elegí quién te pagó.» al guardar).
- Confirmar arma el ctx de `guardarCobre` (neto = bruto, sin retención, nota vacía): con `monto > it.monto` y hermanos (`_repartoHermanos`) cierra la tarjeta y abre `abrirReparto`; si no, `_aplicarCobro(ctx,[{it,parte}])` (ingreso + descuento en un paso; parcial permitido). Tests: `voz-cobro.spec.js`.

## Dictado de gastos fijos (modo Pagar fijo)
- `mostrarConfirmVoz` suma el tipo `fijo` («🧾 Pagar fijo») si hay fijos activos del mes sin pagar (`_fijosPagablesVoz(mes)`: `_fijoMesCorresponde` y `_fijoEstadoMes !== 'pagado'`). `parsearVoz` llama a `_fijoVoz(transcript, descripcionIA)` (sin IA) solo con tipo ≠ ingreso y sin match de trabajo: un único fijo activo cuyo `_fijoCoincide` acierta con el dictado o con la descripción de la IA y sin pagar en `hoy().slice(0,7)`; ambiguo o ya pagado → null (gasto normal). Opts: `fijoId`, `fijoMes`.
- Tarjeta: nombre del fijo como texto fijo `#vozFijoNom` si vino detectado (si se elige el modo a mano, selector `#vozFijo`), monto/cuenta/fecha editables, sin categoría ni descripción (la categoría es siempre `fijo.categoria`). Confirmar llama a `_registrarPagoFijo(f, mes, {monto, medio, fecha, nota, actualizarEstim})`, la misma que usa `btnConfirmarFijoPago`: UN gasto en `estado.gastos` + `f.pagos[mes]={fecha,monto,gastoId}`. Tests: `voz-fijo.spec.js`.

## Reglas de categorización con subcategoría; subcategoría en ingresos
- Regla: `{patron, categoria, subcategoria?}`; `#reglaCat` lista `<optgroup>` Gastos/Ingresos (sin «crear nueva») y `#reglaSubcat` es opcional. `aplicarRegla(desc, lista?)` devuelve `{categoria, subcategoria}` o null; con `lista` solo valen reglas de esas categorías. `_subDeRegla(catInfo, cat)` da la subcategoría solo si la categoría final sigue siendo la de la regla (`catInfo.subDe`).
- Formulario: `_aplicarReglaForm` (descripción y cambio de tipo; gasto o ingreso, filtra por el tipo del formulario) fija categoría y subcategoría (aviso «Sugerida por una regla»; no pisa lo que el usuario tocó). `_subcatChips`/`_subcatSugerir` filtran por `$('tipo').value`.
- Voz: la regla (filtrada por gasto/ingreso según el tipo de la tarjeta) elige la categoría; al guardar gasto/ingreso se agrega `subcategoria` solo si la categoría elegida es la de la regla. El borrador no lleva subcategoría.
- Importadores: Santander/MP aplican la regla (categoría + subcategoría, tipo según la lista de ingresos); Visa/Mastercard solo reglas de categorías de GASTO (un «ypf» de ingreso no pisa compras de tarjeta). Cambiar la categoría en la vista previa descarta la subcategoría. Tests: `reglas-subcategoria.spec.js`.

## Botón «+»: capturas y archivos de resumen
- `#btnCaptura` → `#capFile` (`multiple`, SIN `accept` —NO volver a ponerlo: en Android dejaba los .xls/.pdf en gris, incluso con los MIME types explícitos— y SIN `capture`: en el celular forzaría la cámara y no dejaría elegir capturas). Lo que se elija se filtra en código: extensión `.xls/.xlsx/.pdf` = resumen (el contenido decide de quién es), tipo `image/*` = captura, otra cosa = «No reconozco este archivo…». No exige nada antes de elegir: la API key (`finanzas-v1-apikey`) solo se pide para imágenes y el cobro «Meli Extra» solo para capturas de Meli.
- Archivos (`.xls/.xlsx/.pdf`, de a uno y sin mezclar con imágenes; no usan IA): `_impDetectarArchivo` mira el contenido — PDF: encabezado «Caja de Ahorro en pesos Cuenta Corriente en pesos Saldo en cuenta» = cuenta Santander, «RESUMEN DE CUENTA EN PESOS» = Mercado Pago, si no «DETALLE DE MOVIMIENTOS» = Mastercard MP (ese orden: MP trae las dos); Excel: columna C «Sucursal origen» = Santander, columna A «Fecha de cierre» + «Visa» = Visa. Abre el mismo modal que Configuración y llama a `_impProcesar{Santander,MP,Visa,Mc}`, que son también los que usan los `<input>` de Configuración (no duplicar esa lógica). Sin firma conocida: «No reconozco este archivo…».
- Imágenes: una llamada por imagen a `claude-haiku-4-5` (`_capPrompt()`); la respuesta trae `tipo`: `meli` / `santander` / `mp` / `visa` / `no_reconocido`. Sin `tipo` válido no se carga nada. Una imagen que falla se informa y no frena las demás; una misma tanda puede mezclar Meli y bancos.
- Foto de banco/MP/Visa → SOLO `estado.borradores` (`{id,creado,fecha,monto,medio,categoria,nota}`, `medio` según `CAP_MEDIOS`); nunca gastos, saldos ni `cs.entradas`. Filas editables (fecha, descripción, categoría de `getCats()`, monto). Quedan destildadas: ingresos (monto sin signo «-»), fecha ilegible, compra en cuotas, más de 60 días, ya hay un borrador o gasto con igual medio/fecha/importe, o repetida en OTRA imagen del lote (dos iguales en la misma imagen son compras distintas). Limitación: la foto no guarda `cuotas`; si se tilda igual una compra en cuotas, ese borrador no cruza con el plan.
- Meli Extra (cobro semanal llamado exactamente así; si no existe, avisa y no crea nada): devuelve `{semana, dias:[{fecha_texto,dia_semana,monto}], desafios:[{id_desafio,monto}]}` sin el «Total acumulado». El año se resuelve en código (`_capFecha`: actual, o el anterior si quedaría en el futuro). Un desafío no tiene fecha en pantalla: toma el último día de su captura, o el fin de semana del encabezado, o hoy; editable en `#capModal`. Duplicados (destildados, se pueden forzar): días por fecha; desafíos por `idDesafio` (campo opcional de la entrada), y si falta, por mismo monto en la misma semana. Más de 60 días (`CAP_DIAS_VIEJA`) también destildada. Confirmar usa `cwValidarEntrada` + `cwNuevaEntrada`.
- Tests: `captura-meli.spec.js`, `captura-resumenes.spec.js` (dobles de SheetJS y pdf.js).

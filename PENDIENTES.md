# PENDIENTES — Di-Mi-Trip Pulse Finance

> Archivo de traspaso entre conversaciones. Leerlo ENTERO al empezar; al cerrar cada tarea, actualizarlo
> con un `Edit` puntual (mover el ítem a "Hecho" o agregar uno nuevo), sin releer `HISTORIAL.md`.
> El repo es PÚBLICO: nada de montos, nombres de personas, claves ni datos bancarios en este archivo.

## Estado actual (2026-11-02)
- Rama de trabajo: `trabajo-nocturno`. Publicado en `main`: commit `af1827e` (2026-11-02); `trabajo-nocturno` solo lo supera en commits de documentación.
- Tests (Playwright): 1272 en verde (2026-11-04), incluye `prestamo-fondo.spec.js` (5) y `patrimonio-grafico.spec.js` (14).

## Hecho (publicado)
- Comparativa de gastos (mes anterior vs actual vs próximos), con modo "Al mismo día / Mes completo" y tarjeta "Salida mínima de plata este mes". (`525ec61`, `858154f`, `9086c27`)
- Pestaña Gastos reordenada: Comparativa → Ingresos vs compromisos del mes → Gastos por mes (con ranking de categorías). (`2de8a5b`)
- Evolución reorganizada: Activos vs Deudas rediseñado (neto, barras, cobertura, dona de deuda), Gastos financieros fijos leídos de compromisos, Rendimientos y Fijos reubicados, separador de color y copias plegables de los gráficos de gastos. (`3895706`, `a4c9d83`)
- Icono nuevo (pulso + "Di-Mi-Trip"), PNG any + maskable, nombre corto "Di-Mi-Trip", caché del service worker `finanzas-v2`. (`4467b13`)
- Limpieza de documentación: borrados `icon-192.svg` e `icon-512.svg` (sin uso) y actualizado `CLAUDE.md` (íconos PNG, tamaño de `index.html`, flujo sin push a main, mapa de secciones).
- Estados de los USD del resumen de la Visa: falta comprar / comprados (con cotización MEP y costo en pesos opcionales, modal "Ya compré los USD") / pagados. Sin avisos, sin tocar totales ni gastos.

- Costo de los dólares MEP por el débito real del Santander: categoría nueva "En dólares" (gasto normal) y regla en el importador (débito con "titulos publicos" → "En dólares", sin revisar). Se sacó el botón "Ya pagué los USD" de "falta comprar": hay que pasar por "Ya compré los USD". (`6e88516`)
- Avisos en Inicio por los USD MEP de la Visa: banner "falta comprar" (días de mercado, amarillo/rojo/vencido) con emergente a pantalla completa lun–vie 11 a 16 hs repetido cada 30 min, y banner "comprados, falta pagarlos" (sin emergente). Constantes `USD_*` junto a `BACKUP_SNOOZE_K`. (`44b9f4d`)
- Modal «Ya compré los USD»: el costo en pesos es editable (último campo editado gana). Tipear pesos deriva la cotización exacta (pesos ÷ USD, hasta 6 decimales visibles, guardada sin redondear); USD/cotización siguen derivando pesos. Hecho 2026-11-02.
- Retoques de los avisos de USD: "Hoy no hay mercado" silencia solo el emergente del día (campo `silenciadoEmergente`; el banner sigue) y el aviso de pagar vencido ya no repite la fecha. Tabla de claves de localStorage de `CLAUDE.md` completa.
- Color de la barra de estado (meta `theme-color`) aplicado al arrancar según el tema guardado y, con tema auto, siguiendo `prefers-color-scheme`; función única `_themeColorPara` en el script inline del `<head>`. Tests en `tests/theme-color.spec.js`.
- Temas «Neón azul», «Neón turquesa» y «Neón violeta» (`neon-azul`/`neon-turquesa`/`neon-violeta`): solo estilo (variables + `html[data-theme^="neon"]`), botones en Configuración, ciclo con «Pulse» (toast con nombre legible), `theme-color` `#060914`, tema guardado desconocido → auto. Tests en `tests/temas-neon.spec.js`.

- Propósito de las transferencias recibidas: campo `proposito`, `reglasRemitente`, modal «Clasificar transferencias recibidas» tras importar y aviso en Movimientos. Solo etiqueta: no cambia saldos ni totales. Ver CLAUDE.md. 
- Tarjeta «Ganancia bruta del mes» en Inicio: ver CLAUDE.md. Solo lectura de ingresos; no cambia saldos.

- Cobro semanal (Meli Extra): `estado.cobrosSemanales`; ver CLAUDE.md. El ítem suelto viejo de Cobros pendientes lo borra el usuario a mano. Pendiente: sumarlo también al informe PDF (hoy solo entra en Total activos y Por cobrar).
- Subcategoría por gasto + filtro por categorías en el Informe (commits `465959a` y `673fe4d`): `g.subcategoria` opcional con etiqueta en Movimientos, chips y sugerencia por descripción en el formulario; Informe con chips de categorías, desglose por tipo de gasto (1 categoría), «Todos los movimientos (N)» plegado y casillas de impresión. Ver CLAUDE.md. Suite: 1125 verdes.
- Fijos en dólares (commit `fe3810a`): campo `moneda` (`'USD'` o ausente) en `#fijoModal`, fila con «US$», nota de la tarjeta de fijos con el total en USD. Suite: 1128 verdes.
- Dividir una compra en varias categorías (commit `6d65882`): campo `grupoDivision`, botón en el formulario, una fila plegable por grupo en Movimientos con Editar/Borrar del grupo. Suite: 1135 verdes.
- Dictado de días trabajados: modo «🛠 Trabajo» de la tarjeta de voz; ver CLAUDE.md. Suite: 1034 tests.
- Retoques visuales (commit `f8639dd`): pantalla del PIN con logo (velas + «Di-Mi-Trip / Pulse Finance»), título pegado al logo y teclado numérico al borde inferior (acercarlo al pulgar); etiquetas de la tarjeta de fijos recortadas solo si no entran (por ancho medido, no 16 caracteres fijos); botón ▶ de velocidad de la cinta con más padding horizontal. Tests en `retoques-pin-fijos.spec.js`. Ajuste posterior: logo de 66 px más arriba con línea de tendencia dorada, y título/puntos movidos al bloque del teclado (`.pin-bottom`). Segundo ajuste (commit `f5ab9ab`): logo 2x centrado en el espacio libre (reducido en pantallas bajas), sin `.pin-spacer`, y `html{background}` para cubrir notch y barra inferior en neón.
- Recategorizar movimientos (commit `af1827e`): sección «↻ Recategorizar movimientos» en Configuración (filtro → selección → destino) y subcategorías + botón «↻ Recategorizar» en Categorías de gastos; solo gastos. Ver CLAUDE.md. Tests en `recategorizar.spec.js`. Suite: 1195 verdes (2 fallos preexistentes de zona horaria en `resumen-usd.spec.js`).
- Swipe entre pestañas (en `trabajo-nocturno`, sin publicar): un swipe RÁPIDO (≥0,5 px/ms, `SWIPE_VEL`) desde cualquier punto de la pantalla cambia de pestaña en el orden de la barra (un arrastre lento no); sin vuelta en los extremos. Ver CLAUDE.md. Tests en `swipe-pestanas.spec.js`. Suite: 1222 verdes.

- Ventana «¿Gastaste algo hoy?»: la versión diaria está publicada (61c2067). En `trabajo-nocturno` sin publicar: aparece cada 3 horas (también al volver a la app) y las transferencias van en una fila. Ver CLAUDE.md. Pendiente: probar en el celular «Dictar» y «Adjuntar».

## Pendiente (por orden de prioridad sugerido)
   - Temas neón, mejoras pendientes: ya resueltos (2026-11-02): gráficos con degradado y punto brillante, aros (`.avd-arco`/`.avd-seg`) con brillo, `.tk-row` con `--ok`/`--danger`, `.ev-sep` con `--neon-1`/`--neon-2`, `.imp-fijo-tag` con `--ok` y curva «actual» de la comparativa con el tono del tema. **Siguen sin tocar, necesitan decisión de color del usuario** (7 categorías no caben en 2 tonos neón sin perder el significado): `PALETA_GASTOS`, `S7`, `AVD_COLORES`, colores de las líneas de `cD` (Visa/Boris/Mastercard/Créditos) y barras de `cIngD`/`cCmpD`. Informe en blanco a propósito. Más tonos si el usuario quiere.
1. ~~**Fijos en otra moneda**~~ ✅ Hecho (commit `fe3810a`). Quedan pendientes: el modal «Pagué» y los demás totales de fijos (A pagar, informe, compromisos del mes) no distinguen moneda; un fijo en USD se suma como pesos ahí.
2. ~~**Borradores de gastos para conciliar con resúmenes**~~ ✅ Hecho (etapa 1, 2026-10-25): sección «📝 Borradores» en Movimientos (`estado.borradores`), cruce al importar Santander/Mercado Pago/Visa vía `_cruzarBorradores` (reglas en CLAUDE.md) y lupa en el buscador. Etapas siguientes, todavía pendientes:
   - 2a. ~~**Cargar borradores por dictado de voz.**~~ ✅ Hecho (2026-10-25): decir «borrador» en el dictado guarda un borrador (ver CLAUDE.md, «Dictado en modo borrador»).
   - 2b. ~~**Borradores con cuotas, versión mínima.**~~ ✅ Hecho (2026-10-25): el borrador con `cuotas` N cruza solo con la cuota 1 de ese plan en la Visa (ver CLAUDE.md, «Borradores con cuotas»). Pendientes de esta etapa:
     - (1) Verificar con el resumen real del 29/10 la tolerancia de importe (`max(2,00; 1 %)` de total÷N) y el formato de la columna de cuotas.
     - (2) ~~Que las cuotas 2..N hereden la categoría de la cuota 1.~~ ✅ Hecho (2026-10-29): en Visa heredan de la cuota anterior ya importada del mismo plan (no por cruce con el borrador).
   - 2c. ~~**Dividir una compra en varias categorías.**~~ ✅ Hecho (ver CLAUDE.md «Dividir una compra en categorías»). Pendiente: subcategoría por parte (v1 sin ella).
3b. ~~**Importar Mastercard MP (PDF)**~~ ✅ Hecho (2026-10-25, ver CLAUDE.md «Importador Mastercard MP»). Pendientes:
   - (1) Verificar con el resumen real del 27/10 (formato de líneas del PDF, fechas de cierre/vencimiento, suma contra el total).
   - (2) ~~Extender la herencia de categoría de cuotas 2..N al importador de Visa.~~ ✅ Hecho (2026-10-29, `_heredarCategoriaCuota` compartida).
3. **Importación de Visa**: el 29/10 importar con "📥 Importar Visa (Excel)" (no con el resumen del 1/10).
4. ~~**Regla de interés entre personas (préstamos)**~~ ✅ Hecho (2026-11-02): sin tasa fija; el préstamo se sigue contra un fondo de referencia cargado a mano (botón «📈 Fondo»). Ver CLAUDE.md «Préstamos: seguimiento contra un fondo».
5. ~~**"Mi nombre en los bancos"**~~ ✅ Verificado con datos reales el 2026-11-02 (sin cambios de código): la transferencia Santander → Mercado Pago se detecta como propia.
6. **Cuenta corriente por persona** (posible fusión de Vínculos con Patrimonio): en espera. Vínculos ya muestra una sola tarjeta por persona (2026-10-26, suite en 996 verdes). 2026-10-27: regla del « · » en nombres de ítem (título + detalle chico) en Vínculos y Patrimonio; Patrimonio → Cobros pendientes agrupa por persona (`pat-cobros-<persona>`); suite en 1003 verdes. 2026-10-27: el modal de clasificar transferencias muestra la cuenta (medio) junto a la fecha; suite en 1005 verdes.
7. ~~**Detalles visuales menores**~~ ✅ Hecho: nombres largos de fijos cortados con "…", texto del icono "normal" casi pegado al borde y pantalla del PIN con el teclado numérico lejos del pulgar (ver «Retoques visuales» en Hecho).
8. **Historial git del repo público**: decidir si limpiar valores personales viejos en commits publicados.
9. **Capturas demo**: regenerar (anonimizadas) cuando cambie la UI.
10. **Rediseño con Claude Design**: pospuesto (gasta muchos créditos). Hay brief y capturas guardados por el usuario.
11. **Prueba A/B de modelos** (Sonnet 5.5 vs 4.6) con una tarea chica y `/cost` antes y después de cada una. Baja prioridad: el límite semanal está holgado.
12. ~~**Dólar de referencia en Configuración** (para estimar el costo de los USD cuando no se cargó cotización).~~ Hecho 2026-10-25: precarga el modal "Ya compré los USD".
13. **Verificar la regla "titulos publicos"** con la próxima compra real de dólares MEP (el texto del débito en pesos no estaba confirmado).
14. ~~Brave: pantalla completa e icono~~ **CERRADO**: probado con reinstalación limpia. En Chrome la barra de estado toma el color de la app; en Brave no, porque Brave dibuja su propia barra (limitación de Brave, no se puede forzar desde la app). El icono de Brave (círculo blanco) también se descarta.
15. Pedidos anteriores que el usuario recuerde y no estén acá: agregarlos a esta lista.

## Flujo de publicación
- Code trabaja y commitea en `trabajo-nocturno`, sin push.
- Publicar: desde la carpeta `finanzas`, `git status` (limpio y en `trabajo-nocturno`), luego `git checkout main`, `git merge trabajo-nocturno`, `git push origin main`, `git checkout trabajo-nocturno` (debe decir "Switched to branch 'trabajo-nocturno'").
- Antes de publicar, el asesor revisa el resultado con datos reales (no solo los tests).
- Después de publicar: esperar 1–2 min y tocar el botón de actualizar (flechas) en la app.

## Reglas de trabajo acordadas
- Una tarea por conversación de Code, con `/clear` antes (entorno `finanzas`, sin worktree). Un arreglo chico de la misma tarea se hace sin `/clear`.
- Cambios visuales: primero mockup con imágenes, después el prompt.
- Revisar siempre: los 7 temas de la app, modo ojo (importes ocultos), sin overflow horizontal a 360/412/450 px, sin ids duplicados, sin errores de consola.
- No poner datos reales en el código ni en el repo.
- No leer `index.html` ni `HISTORIAL.md` completos: `grep -n` y lectura por tramos; en `HISTORIAL.md` solo agregar al final.

## Referencia de costo (Code, Sonnet 5.5 nivel medio)
- Tarea 1 (Gastos): US$0,78. Tarea 2 + corrección (Evolución): US$2,03. El costo lo domina la relectura del contexto por paso, no el texto generado.

- Cobro semanal, historial: `cobradas[].historial:true` = semana informativa (sin `movId`, no toca cuentas, Total activos ni ganancia del mes; `neto`/`retencion` pueden ser null). Resumen plegable (clave `finanzas-v1-det-cw-res-<id>`). «A pagar» por vencimiento ahora proyecta cuotas y fijos (6+ meses, tope 48). Filas de semana en dos columnas. Suite: 1053 tests. Nota: «Pagué» de fijos sigue en los 3 primeros meses (el pedido decía también «actual y siguiente»; se mantuvo el comportamiento existente); una semana de historial debe haber terminado (hasta < hoy).

- A pagar: detalle plegable del resumen + cuotas incluidas fuera de la lista (hecho). Pendiente: deshacer una transferencia de pago del resumen NO restaura los pendientes que bajaron en las cuotas incluidas; las cuotas ligadas a un ítem de patrimonio (`itemNombre`) no participan.
- Relleno de huecos del historial de patrimonio (en `trabajo-nocturno`, sin publicar): snapshots `estimado:true` para días sin abrir la app; solo los medios son retroactivos, los ítems usan su valor actual (limitación aceptada). Ver CLAUDE.md. Tests en `snapshots-huecos.spec.js`.
- Vínculos: botón ✎ por ítem y filas sin nombre partido a mitad de palabra, también en Patrimonio (en `trabajo-nocturno`, sin publicar). Tests en `vinculos-editar-layout.spec.js`.
- Panel «⚙ Filtros» de Movimientos (categorías/subcategorías, períodos rápidos, rango de fechas; en `trabajo-nocturno`, sin publicar). Ver CLAUDE.md. Tests en `filtros-movimientos.spec.js`.

- Reglas de categorización con subcategoría y subcategoría para ingresos (en `trabajo-nocturno`, sin publicar). Ver CLAUDE.md. Tests en `reglas-subcategoria.spec.js`. Suite: 1296 verdes.
- Carga de días de «Meli Extra» desde capturas de pantalla (botón «+» sobre el micrófono; en `trabajo-nocturno`, sin publicar). Pendiente: probar con una captura y API key reales. Ver CLAUDE.md. Tests en `captura-meli.spec.js`.
- Botón «+» ampliado a archivos y fotos de resúmenes (publicado; el selector ya deja elegir archivos en el celular). La lectura del PDF de cuenta Santander está en `trabajo-nocturno` sin publicar. Pendiente: probarla en el celular y probar fotos reales con API key; las compras en cuotas de una foto quedan destildadas (se anotan a mano con el total). Tests en `captura-resumenes.spec.js`.

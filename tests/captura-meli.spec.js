// @ts-check
// Carga de días de «Meli Extra» desde capturas. Sin API real: se intercepta api.anthropic.com. Datos ficticios.
const { test, expect } = require('@playwright/test');
const path = require('path');

const INDEX = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const URL_API = 'https://api.anthropic.com/v1/messages';
const HOY = '2026-12-07';
const PNG = { name: 'captura.png', mimeType: 'image/png', buffer: Buffer.from('no-es-una-imagen-real') };

const dia = (fecha_texto, monto, dia_semana = '') => ({ fecha_texto, dia_semana, monto });
const RESPUESTA = {
  tipo: 'meli',
  semana: 'Semana 30 al 06/dic',
  dias: [dia('05/dic', 40000, 'Sábado'), dia('06/dic', 85810, 'Domingo')],
  desafios: [{ id_desafio: '123456', monto: 10000 }],
};
const meli = (entradas = [], cobradas = []) => ({ id: 'cs1', nombre: 'Meli Extra', persona: 'Envíos', medioCobro: 'Mercado Pago', entradas, cobradas });
const YA = { id: 'e1', fecha: '2026-12-05', monto: 40000, tipo: 'dia' };

async function abrir(page, { cobros = [meli([YA])], respuestas = [RESPUESTA], apiKey = 'sk-test' } = {}) {
  const pedidos = [], alertas = [];
  await page.route(URL_API, route => {
    pedidos.push(route.request().postDataJSON());
    const r = respuestas[Math.min(pedidos.length - 1, respuestas.length - 1)];
    if (typeof r === 'number') return route.fulfill({ status: r, body: '{}' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(r) }] }) });
  });
  page.on('dialog', d => { alertas.push(d.message()); d.accept(); });
  await page.clock.setFixedTime(new Date(HOY + 'T12:00:00'));
  await page.addInitScript(({ est, key }) => {
    localStorage.setItem('finanzas-v1', JSON.stringify(est));
    localStorage.setItem('finanzas-v1-pin', JSON.stringify('1234'));
    if (key) localStorage.setItem('finanzas-v1-apikey', JSON.stringify(key));
  }, { est: { iniciales: {}, gastos: [], items: [], patrimonioCargado: true, compromisos: [], cobrosSemanales: cobros }, key: apiKey });
  await page.goto(INDEX);
  for (const d of '1234') await page.click(`button[data-d="${d}"]`);
  await page.waitForSelector('#pinScr', { state: 'hidden' });
  return { pedidos, alertas };
}
const subir = async (page, n = 1) => {
  const chooser = page.waitForEvent('filechooser');
  await page.click('#btnCaptura');
  await (await chooser).setFiles(Array.from({ length: n }, () => PNG));
};
const entradas = page => page.evaluate(() => JSON.parse(localStorage.getItem('finanzas-v1')).cobrosSemanales[0].entradas);
const filas = page => page.locator('#capFilas .cap-fila');

test('el duplicado queda destildado y al confirmar solo se agregan las entradas nuevas', async ({ page }) => {
  const errores = []; page.on('pageerror', e => errores.push(e.message));
  const { pedidos } = await abrir(page);
  await subir(page);
  await expect(filas(page)).toHaveCount(3);
  await expect(filas(page).nth(0).locator('.cap-chk')).not.toBeChecked();
  await expect(filas(page).nth(0)).toContainText('ya cargado');
  await expect(filas(page).nth(1).locator('.cap-chk')).toBeChecked();
  await expect(filas(page).nth(2).locator('.cap-chk')).toBeChecked();
  await expect(filas(page).nth(2).locator('.cap-fecha')).toHaveValue('2026-12-06');
  expect(await entradas(page)).toHaveLength(1); // nada se guarda antes de confirmar

  const contenido = pedidos[0].messages[0].content;
  expect(pedidos[0].model).toBe('claude-haiku-4-5');
  expect(contenido[0]).toMatchObject({ type: 'image', source: { type: 'base64', media_type: 'image/png' } });
  expect(contenido[0].source.data).toBe(PNG.buffer.toString('base64'));
  expect(contenido[1].text).toContain('Total acumulado');

  await page.click('#btnCapOk');
  await expect(page.locator('#capEstado')).toHaveText('Entradas cargadas: 2. Omitidas: 1.');
  await expect(filas(page).nth(0).locator('.cap-nota')).toContainText('omitida · ya cargado');
  await expect(filas(page).nth(0).locator('.cap-nota')).not.toContainText('<span');
  await expect(filas(page).nth(0).locator('.cap-nota .amt')).toHaveCount(1);
  const e = await entradas(page);
  expect(e).toHaveLength(3);
  expect(e[1]).toMatchObject({ fecha: '2026-12-06', monto: 85810, tipo: 'dia' });
  expect(e[2]).toMatchObject({ fecha: '2026-12-06', monto: 10000, tipo: 'desafio', idDesafio: '123456' });
  await page.click('#btnCapCancel');
  await expect(page.locator('#capModal')).toBeHidden();

  // subir la misma captura otra vez: todo figura como ya cargado
  await subir(page);
  await expect(filas(page)).toHaveCount(3);
  await expect(page.locator('#capFilas .cap-chk:checked')).toHaveCount(0);
  expect(errores).toEqual([]);
});

test('varias imágenes: se acumulan, las repetidas se destildan y una que falla no frena el resto', async ({ page }) => {
  const { pedidos } = await abrir(page, { cobros: [meli()], respuestas: [RESPUESTA, 500, RESPUESTA] });
  await subir(page, 3);
  await expect(filas(page)).toHaveCount(6);
  expect(pedidos).toHaveLength(3);
  await expect(page.locator('#capErrores')).toContainText('Imagen 2: API error 500');
  await expect(page.locator('#capFilas .cap-chk:checked')).toHaveCount(3);
  await expect(filas(page).nth(3)).toContainText('repetida en las capturas');
});

test('una semana ya cobrada rechaza su fila con el motivo y carga las demás', async ({ page }) => {
  const cobrada = { desde: '2026-11-23', hasta: '2026-11-29', bruto: 1, neto: 1, retencion: 0, fechaCobro: '2026-12-02', movId: 'm1' };
  await abrir(page, { cobros: [meli([], [cobrada])], respuestas: [{ tipo: 'meli', semana: '', dias: [dia('29/nov', 5000), dia('06/dic', 7000)], desafios: [] }] });
  await subir(page);
  await page.click('#btnCapOk');
  await expect(filas(page).nth(0)).toContainText('Esa semana ya está cobrada.');
  await expect(page.locator('#capEstado')).toHaveText('Entradas cargadas: 1. Omitidas: 1.');
  expect(await entradas(page)).toMatchObject([{ fecha: '2026-12-06', monto: 7000 }]);
});

test('el año se resuelve en código y las filas ilegibles se avisan', async ({ page }) => {
  await abrir(page, { cobros: [meli()], respuestas: [{ tipo: 'meli', semana: '', dias: [dia('Jueves 31/dic', '1.000,00'), dia('07/dic', 2000), dia('31/feb', 3000), dia('Total', 9999)], desafios: [] }] });
  await subir(page);
  await expect(filas(page)).toHaveCount(2);
  await expect(page.locator('#capErrores')).toContainText('2 fila(s)');
  await expect(filas(page).nth(0)).toContainText('fecha antigua');
  await expect(filas(page).nth(0).locator('.cap-chk')).not.toBeChecked();
  await filas(page).nth(0).locator('.cap-chk').check();
  await page.click('#btnCapOk');
  expect((await entradas(page)).map(e => [e.fecha, e.monto])).toEqual([['2025-12-31', 1000], ['2026-12-07', 2000]]);
});

test('captura solo con desafíos de la semana en curso usa hoy como fecha, editable', async ({ page }) => {
  await abrir(page, { cobros: [meli()], respuestas: [{ tipo: 'meli', semana: 'Semana 7 al 13/dic', dias: [], desafios: [{ id_desafio: '9', monto: 500 }] }] });
  await subir(page);
  await expect(page.locator('#capFilas .cap-fecha')).toHaveValue(HOY);
  await page.fill('#capFilas .cap-fecha', '2026-12-04');
  await page.click('#btnCapOk');
  expect(await entradas(page)).toMatchObject([{ fecha: '2026-12-04', monto: 500, tipo: 'desafio', idDesafio: '9' }]);
});

test('cancelar no guarda nada', async ({ page }) => {
  await abrir(page);
  await subir(page);
  await expect(filas(page)).toHaveCount(3);
  await page.click('#btnCapCancel');
  expect(await entradas(page)).toHaveLength(1);
});

test('sin el cobro «Meli Extra», su captura avisa y no crea nada', async ({ page }) => {
  await abrir(page, { cobros: [] });
  await subir(page);
  await expect(page.locator('#capErrores')).toContainText("Primero creá el cobro semanal 'Meli Extra' en Cobros");
  await expect(filas(page)).toHaveCount(0);
  expect(await page.evaluate(() => _getEstado().cobrosSemanales)).toEqual([]);
});

test('sin API key, una imagen lleva a Configuración como el dictado', async ({ page }) => {
  const { alertas, pedidos } = await abrir(page, { apiKey: '' });
  await subir(page);
  await expect.poll(() => alertas.length).toBe(1);
  await expect(page.locator('#cfg-apikey')).toHaveAttribute('open', '');
  expect(pedidos).toHaveLength(0);
});

test('el botón + está arriba del micrófono y la galería no queda forzada a la cámara', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await abrir(page);
  const mas = await page.locator('#btnCaptura').boundingBox();
  const mic = await page.locator('#btnVoz').boundingBox();
  expect(mas.y + mas.height).toBeLessThanOrEqual(mic.y);
  expect(mas.width).toBe(56);
  await expect(page.locator('#capFile')).not.toHaveAttribute('capture', /.*/);
  await expect(page.locator('#capFile')).toHaveAttribute('multiple', '');
});

test('un desafío distinto sin ID no se marca como duplicado y un día con otro monto lo avisa', async ({ page }) => {
  const manual = { id: 'e2', fecha: '2026-12-06', monto: 5000, tipo: 'desafio' };
  await abrir(page, { cobros: [{ ...meli([YA, manual]), nombre: 'meli extra ' }], respuestas: [{ tipo: 'meli', semana: '', dias: [dia('05/dic', 60000), dia('06/dic', 100)], desafios: [{ id_desafio: '7', monto: 10000 }] }] });
  await subir(page);
  await expect(filas(page).nth(0)).toContainText('se suma otra entrada');
  await expect(filas(page).nth(2).locator('.cap-chk')).toBeChecked();
});

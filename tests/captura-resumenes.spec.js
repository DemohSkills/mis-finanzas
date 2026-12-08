// @ts-check
// El botón «+» también reconoce archivos y fotos de resúmenes. Sin API ni CDN reales: se simulan
// la respuesta de la IA, SheetJS y pdf.js. Datos ficticios.
const { test, expect } = require('@playwright/test');
const path = require('path');
const { buildVisaAoa } = require('./_visa-aoa');

const INDEX = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const URL_API = 'https://api.anthropic.com/v1/messages';
const HOY = '2026-12-07';
const ERROR_ARCHIVO = 'No reconozco este archivo. ¿Es un resumen de Santander, Mercado Pago o Visa?';

const PNG = { name: 'captura.png', mimeType: 'image/png', buffer: Buffer.from('no-es-una-imagen-real') };
// El «Excel» y el «PDF» de prueba son JSON que leen los dobles de SheetJS y pdf.js
const xls = (hojas, name = 'resumen.xls') => ({ name, mimeType: 'application/vnd.ms-excel', buffer: Buffer.from(JSON.stringify(hojas)) });
const pdf = (lineas, name = 'resumen.pdf') => ({ name, mimeType: 'application/pdf', buffer: Buffer.from(JSON.stringify(lineas)) });

const SANTANDER = xls({
  'Ultimos movimientos': [
    ['', 'Fecha', 'Sucursal origen', 'Descripción', 'Referencia', 'Débito', 'Crédito', 'Saldo'],
    ['', '04/12/2026', '000', 'Compra con tarjeta de debito\tKiosco Prueba', '111', '-1500.00', '', '8500.00'],
  ],
});
const VISA = xls({
  Resumen: buildVisaAoa({
    cierre: '03/12/2026', vencimiento: '11/12/2026',
    cards: [{ nombre: 'Persona Prueba', numero: '1111', tipo: 'titular', movs: [{ fecha: '01/12/2026', desc: 'Kiosco Prueba', comp: '000123', pesos: 1500 }], totalPesos: 1500 }],
  }),
});
const MP = pdf([
  'RESUMEN DE CUENTA EN PESOS', 'Saldo inicial: $ 1.000,00', 'Saldo final: $ 900,00', 'DETALLE DE MOVIMIENTOS',
  '01-12-2026 Pago Kiosco Prueba 123456789 $ -100,00 $ 900,00',
]);
const MASTERCARD = pdf([
  'Fecha de cierre Fecha de vencimiento', '3 de diciembre 11 de diciembre', 'Total a pagar $ 1.500,00',
  'DETALLE DE MOVIMIENTOS', 'Consumos', '1/dic Kiosco Prueba 123456 $ 1.500,00', 'Subtotal $ 1.500,00',
]);

const FOTO = {
  tipo: 'santander',
  movimientos: [
    { fecha_texto: '05/dic', descripcion: 'Kiosco <Prueba>', monto: -1500.5, categoria: 'Comida y Delivery' },
    { fecha_texto: 'Ayer', descripcion: 'Farmacia', monto: '-2.000,00', categoria: 'Categoría inventada' },
    { fecha_texto: '3 de diciembre', descripcion: 'Transferencia recibida', monto: 9000, categoria: '' },
  ],
};
const meli = (entradas = []) => ({ id: 'cs1', nombre: 'Meli Extra', persona: 'Envíos', medioCobro: 'Mercado Pago', entradas, cobradas: [] });

async function abrir(page, { cobros = [meli()], respuestas = [FOTO], apiKey = 'sk-test', borradores = [], gastos = [] } = {}) {
  const pedidos = [], alertas = [], errores = [];
  await page.route(URL_API, route => {
    pedidos.push(route.request().postDataJSON());
    const r = respuestas[Math.min(pedidos.length - 1, respuestas.length - 1)];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(r) }] }) });
  });
  page.on('dialog', d => { alertas.push(d.message()); d.accept(); });
  page.on('pageerror', e => errores.push(e.message));
  await page.clock.setFixedTime(new Date(HOY + 'T12:00:00'));
  await page.addInitScript(({ est, key }) => {
    localStorage.setItem('finanzas-v1', JSON.stringify(est));
    localStorage.setItem('finanzas-v1-pin', JSON.stringify('1234'));
    if (key) localStorage.setItem('finanzas-v1-apikey', JSON.stringify(key));
    const leer = ab => JSON.parse(new TextDecoder().decode(new Uint8Array(ab)));
    window.XLSX = {
      read: ab => { const hojas = leer(ab); return { SheetNames: Object.keys(hojas), Sheets: hojas }; },
      utils: { sheet_to_json: ws => ws },
    };
    window.pdfjsLib = {
      getDocument: ({ data }) => ({
        promise: Promise.resolve({
          numPages: 1,
          getPage: async () => ({
            getViewport: () => ({ height: 1000 }),
            getTextContent: async () => ({ items: leer(data).map((str, i) => ({ str, transform: [1, 0, 0, 1, 0, 900 - i * 20] })) }),
          }),
        }),
      }),
    };
  }, { est: { iniciales: {}, gastos, items: [], patrimonioCargado: true, compromisos: [], cobrosSemanales: cobros, borradores }, key: apiKey });
  await page.goto(INDEX);
  for (const d of '1234') await page.click(`button[data-d="${d}"]`);
  await page.waitForSelector('#pinScr', { state: 'hidden' });
  return { pedidos, alertas, errores };
}
const subir = async (page, ...archivos) => {
  const chooser = page.waitForEvent('filechooser');
  await page.click('#btnCaptura');
  await (await chooser).setFiles(archivos);
};
const estado = page => page.evaluate(() => JSON.parse(localStorage.getItem('finanzas-v1')));
const filas = page => page.locator('#capFilas .cap-fila');

test('foto de un resumen: crea borradores, sin tocar gastos ni cobros semanales', async ({ page }) => {
  const { pedidos, errores } = await abrir(page);
  await subir(page, PNG);
  await expect(filas(page)).toHaveCount(3);
  await expect(page.locator('#capTitulo')).toContainText('Borradores');
  await expect(filas(page).nth(0)).toContainText('Banco Santander');
  await expect(filas(page).nth(0).locator('.cap-fecha')).toHaveValue('2026-12-05');
  await expect(filas(page).nth(0).locator('.cap-desc')).toHaveValue('Kiosco <Prueba>');
  await expect(filas(page).nth(0).locator('.cap-cat')).toHaveValue('Comida y Delivery');
  await expect(filas(page).nth(1).locator('.cap-fecha')).toHaveValue('2026-12-06');
  await expect(filas(page).nth(1).locator('.cap-cat')).toHaveValue('Otros/Varios');
  await expect(filas(page).nth(2).locator('.cap-chk')).not.toBeChecked();
  await expect(filas(page).nth(2)).toContainText('ingreso');
  const antes = await page.evaluate(() => _getEstado().borradores);
  expect(antes).toEqual([]); // nada antes de confirmar
  expect(pedidos).toHaveLength(1);
  expect(pedidos[0].messages[0].content[1].text).toContain('no_reconocido');

  await filas(page).nth(1).locator('.cap-cat').selectOption('Salud');
  await filas(page).nth(1).locator('.cap-monto').fill('2100,25');
  await page.click('#btnCapOk');
  await expect(page.locator('#capEstado')).toHaveText('Borradores anotados: 2. Omitidas: 1.');
  const e = await estado(page);
  expect(e.borradores.map(b => [b.fecha, b.monto, b.medio, b.categoria, b.nota])).toEqual([
    ['2026-12-05', 1500.5, 'Banco Santander', 'Comida y Delivery', 'Kiosco <Prueba>'],
    ['2026-12-06', 2100.25, 'Banco Santander', 'Salud', 'Farmacia'],
  ]);
  expect(Object.keys(e.borradores[0]).sort()).toEqual(['categoria', 'creado', 'fecha', 'id', 'medio', 'monto', 'nota']);
  expect(e.gastos).toEqual([]);
  expect(e.cobrosSemanales[0].entradas).toEqual([]);
  expect(errores).toEqual([]);
});

for (const [tipo, medio] of [['mp', 'Mercado Pago'], ['visa', 'Visa Santander']]) {
  test(`foto de ${medio}: el borrador lleva ese medio y no exige el cobro Meli Extra`, async ({ page }) => {
    await abrir(page, { cobros: [], respuestas: [{ tipo, movimientos: [FOTO.movimientos[0]] }] });
    await subir(page, PNG);
    await page.click('#btnCapOk');
    expect((await estado(page)).borradores).toMatchObject([{ medio, monto: 1500.5 }]);
  });
}

test('lo ya cargado o anotado queda destildado; dos compras iguales de una misma foto no', async ({ page }) => {
  const mov = (fecha_texto, monto) => ({ fecha_texto, descripcion: 'Café', monto, categoria: 'Comida y Delivery' });
  await abrir(page, {
    borradores: [{ id: 'b1', creado: 1, fecha: '2026-12-04', monto: 700, medio: 'Banco Santander', categoria: 'Salud', nota: '' }],
    gastos: [{ id: 'g1', fecha: '2026-12-03', monto: 800, medio: 'Banco Santander', tipo: 'gasto', categoria: 'Salud', descripcion: 'x' }],
    respuestas: [
      { tipo: 'santander', movimientos: [mov('04/12/2026', -700), mov('03/12', -800), mov('05/12', -300), mov('05/12', -300), mov('sin fecha', -50), mov('01/12', 0)] },
      { tipo: 'santander', movimientos: [mov('05/12', -300)] },
    ],
  });
  await subir(page, PNG, PNG);
  await expect(filas(page)).toHaveCount(6);
  await expect(filas(page).nth(0)).toContainText('borrador igual');
  await expect(filas(page).nth(1)).toContainText('ya está cargado');
  await expect(filas(page).nth(2).locator('.cap-chk')).toBeChecked();
  await expect(filas(page).nth(3).locator('.cap-chk')).toBeChecked();
  await expect(filas(page).nth(4)).toContainText('no pude leer la fecha');
  await expect(filas(page).nth(4).locator('.cap-chk')).not.toBeChecked();
  await expect(filas(page).nth(5)).toContainText('repetida en las capturas');
  await expect(page.locator('#capErrores')).toContainText('1 fila(s)');
});

test('año explícito con el mes en palabras, compra en cuotas destildada y tipo raro rechazado', async ({ page }) => {
  await abrir(page, {
    respuestas: [
      { tipo: 'visa', movimientos: [
        { fecha_texto: '15 de noviembre de 2025', descripcion: 'Viejo', monto: -10, categoria: 'Salud' },
        { fecha_texto: '05 dic 2026', descripcion: 'Tienda', monto: -20, categoria: 'Salud', cuota: '1/6' },
      ] },
      { tipo: 'constructor', movimientos: FOTO.movimientos },
    ],
  });
  await subir(page, PNG, PNG);
  await expect(filas(page)).toHaveCount(2);
  await expect(filas(page).nth(0).locator('.cap-fecha')).toHaveValue('2025-11-15');
  await expect(filas(page).nth(1).locator('.cap-fecha')).toHaveValue('2026-12-05');
  await expect(filas(page).nth(1)).toContainText('en cuotas');
  await expect(filas(page).nth(1).locator('.cap-chk')).not.toBeChecked();
  await expect(page.locator('#capErrores')).toContainText('Imagen 2: no reconozco esta imagen');
});

test('una fila editada con fecha futura o sin monto no se guarda', async ({ page }) => {
  await abrir(page);
  await subir(page, PNG);
  await filas(page).nth(0).locator('.cap-fecha').fill('2027-01-01');
  await filas(page).nth(1).locator('.cap-monto').fill('');
  await page.click('#btnCapOk');
  await expect(filas(page).nth(0).locator('.cap-nota')).toContainText('✕');
  await expect(filas(page).nth(1).locator('.cap-nota')).toContainText('✕');
  await expect(page.locator('#capEstado')).toHaveText('Borradores anotados: 0. Omitidas: 3.');
});

test('imagen no reconocida (o sin tipo): avisa y no crea nada', async ({ page }) => {
  await abrir(page, { respuestas: [{ tipo: 'no_reconocido' }, { movimientos: FOTO.movimientos, dias: [{ fecha_texto: '05/12', monto: 1 }] }] });
  await subir(page, PNG, PNG);
  await expect(page.locator('#capErrores')).toContainText('Imagen 1: no reconozco esta imagen');
  await expect(page.locator('#capErrores')).toContainText('Imagen 2: no reconozco esta imagen');
  await expect(filas(page)).toHaveCount(0);
  await expect(page.locator('#btnCapOk')).toBeDisabled();
});

test('Meli Extra y banco en la misma tanda van cada uno a su destino', async ({ page }) => {
  await abrir(page, { respuestas: [{ tipo: 'meli', semana: '', dias: [{ fecha_texto: '05/dic', monto: 40000 }], desafios: [] }, { tipo: 'mp', movimientos: [FOTO.movimientos[0]] }] });
  await subir(page, PNG, PNG);
  await expect(filas(page)).toHaveCount(2);
  await page.click('#btnCapOk');
  await expect(page.locator('#capEstado')).toHaveText('Entradas cargadas: 1. Borradores anotados: 1. Omitidas: 0.');
  const e = await estado(page);
  expect(e.cobrosSemanales[0].entradas).toMatchObject([{ fecha: '2026-12-05', monto: 40000 }]);
  expect(e.borradores).toMatchObject([{ medio: 'Mercado Pago', monto: 1500.5 }]);
});

for (const [nombre, archivo, medio, monto] of [['Santander (.xls)', SANTANDER, 'Banco Santander', 1500], ['Mercado Pago (.pdf)', MP, 'Mercado Pago', 100]]) {
  test(`${nombre} abre la misma vista previa que Configuración y cruza borradores, sin API key`, async ({ page }) => {
    const { pedidos, alertas, errores } = await abrir(page, {
      apiKey: '', borradores: [{ id: 'b1', creado: 1, fecha: '2026-12-04', monto, medio, categoria: 'Salud', nota: '' }],
    });
    await subir(page, archivo);
    await expect(page.locator('#impModal')).toBeVisible();
    await expect(page.locator('#impModalTitulo')).toContainText('Santander / Mercado Pago');
    await expect(page.locator('#impModalBody')).toContainText('Kiosco Prueba');
    await expect(page.locator('#impModalBody')).toContainText('cruzó con borrador');
    await expect(page.locator('#capModal')).toBeHidden();
    const desdeBoton = await page.locator('#impModalBody').innerHTML();

    await page.click('#btnCerrarImpModal');
    await page.evaluate(() => abrirImportModal());
    await page.setInputFiles('#impFile', archivo);
    await expect(page.locator('#impModalBody')).toContainText('Kiosco Prueba');
    expect(await page.locator('#impModalBody').innerHTML()).toBe(desdeBoton);

    expect(pedidos).toHaveLength(0);
    expect(alertas).toEqual([]);
    expect(errores).toEqual([]);
  });
}

for (const [nombre, archivo, titulo] of [['Visa (.xls)', VISA, 'Importar Visa'], ['Mastercard MP (.pdf)', MASTERCARD, 'Mastercard MP']]) {
  test(`${nombre} abre su propio importador`, async ({ page }) => {
    const { errores } = await abrir(page, { apiKey: '', cobros: [] });
    await subir(page, archivo);
    await expect(page.locator('#impModalTitulo')).toContainText(titulo);
    await expect(page.locator('#impModalBody')).toContainText('Kiosco Prueba');
    expect(errores).toEqual([]);
  });
}

for (const [nombre, archivo] of [
  ['Excel ajeno', xls({ Hoja1: [['Lista de compras'], ['pan']] })],
  ['PDF ajeno', pdf(['Factura de prueba'])],
  ['otra extensión', { name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') }],
]) {
  test(`${nombre}: muestra el error y no crea nada`, async ({ page }) => {
    const { pedidos } = await abrir(page);
    await subir(page, archivo);
    await expect(page.locator('#capErrores')).toContainText(ERROR_ARCHIVO);
    await expect(page.locator('#impModal')).toBeHidden();
    await expect(page.locator('#btnCapOk')).toBeDisabled();
    expect(pedidos).toHaveLength(0);
  });
}

test('un resumen mezclado con otros archivos pide elegirlo solo', async ({ page }) => {
  const { pedidos } = await abrir(page);
  await subir(page, SANTANDER, PNG);
  await expect(page.locator('#capErrores')).toContainText('un solo archivo');
  await expect(page.locator('#impModal')).toBeHidden();
  expect(pedidos).toHaveLength(0);
});

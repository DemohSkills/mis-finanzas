// @ts-check
// Resumen de cuenta de Santander en PDF. pdf.js simulado y datos ficticios.
const { test, expect } = require('@playwright/test');
const path = require('path');

const INDEX = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const CABECERA = 'Fecha Comprobante Movimiento Caja de Ahorro en pesos Cuenta Corriente en pesos Saldo en cuenta';
const LINEAS = [
  'Mi resumen de cuenta',
  'Movimientos en pesos',
  CABECERA,
  '30/11/26 Saldo Inicial $ 10.000,00 $ 0,00 $ 10.000,00',
  '01/12/26 11111111 Compra con tarjeta de debito -$ 1.500,00 $ 8.500,00',
  'Kiosco prueba',
  '02/12/26 Regimen de recaudacion sircreb i -$ 100,00 $ 8.400,00',
  'Banco Santander Argentina S.A. es una sociedad anónima',
  '1 - 3',
  '* Salvo error u omisión',
  CABECERA,
  'Resp:00000000000 / 0,70% sobre $1.000,00',
  '03/12/26 22222222 Transferencia recibida $ 2.000,00 $ 10.400,00',
  'De persona prueba',
  '04/12/26 33333333 Compra grande -$ 10.400,00 -$ 600,00 -$ 600,00',
  'Saldo total -$ 600,00',
  '2 - 3',
  'Movimientos en dólares',
  'Fecha Comprobante Movimiento Caja de Ahorro en dólares Saldo en cuenta',
  '05/12/26 Pago de tarjeta de credito -U$S 10,00 U$S 15,00',
];
const pdf = (lineas, name = 'resumen.pdf') => ({ name, mimeType: 'application/pdf', buffer: Buffer.from(JSON.stringify(lineas)) });

async function abrir(page) {
  await page.clock.setFixedTime(new Date('2026-12-07T12:00:00'));
  await page.addInitScript(est => {
    localStorage.setItem('finanzas-v1', JSON.stringify(est));
    localStorage.setItem('finanzas-v1-pin', JSON.stringify('1234'));
    const leer = ab => JSON.parse(new TextDecoder().decode(new Uint8Array(ab)));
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
  }, { iniciales: {}, gastos: [], items: [], patrimonioCargado: true, compromisos: [] });
  await page.goto(INDEX);
  for (const d of '1234') await page.click(`button[data-d="${d}"]`);
  await page.waitForSelector('#pinScr', { state: 'hidden' });
}
const parsear = (page, lineas) => page.evaluate(ls => {
  try { return { movs: parseSantanderPDF(ls.map((text, i) => ({ text, y: i * 20 }))) }; }
  catch (e) { return { error: e.message }; }
}, lineas);

test('lee solo los pesos, une el detalle (también tras un salto de página) y verifica saldos', async ({ page }) => {
  await abrir(page);
  const { movs, error } = await parsear(page, LINEAS);
  expect(error).toBeUndefined();
  expect(movs.map(m => [m.fecha, m.monto, m.saldo, m.ref])).toEqual([
    ['2026-12-01', -1500, 8500, '11111111'],
    ['2026-12-02', -100, 8400, ''],
    ['2026-12-03', 2000, 10400, '22222222'],
    ['2026-12-04', -11000, -600, '33333333'],
  ]);
  expect(movs[0]).toMatchObject({ concepto: 'Compra con tarjeta de debito', detalle: 'Kiosco prueba', desc: 'Compra con tarjeta de debito\tKiosco prueba' });
  expect(movs[1].detalle).toBe('Resp:00000000000 / 0,70% sobre $1.000,00');
  expect(movs[2].detalle).toBe('De persona prueba');
});

test('un saldo que no cierra o un PDF cortado se rechaza', async ({ page }) => {
  await abrir(page);
  const faltaUna = LINEAS.filter(l => !l.startsWith('03/12/26'));
  expect((await parsear(page, faltaUna)).error).toContain('incompleto o alterado');
  const cortado = LINEAS.slice(0, LINEAS.indexOf('Saldo total -$ 600,00'));
  expect((await parsear(page, cortado)).error).toContain('incompleto o alterado');
});

test('con el botón «+» abre la vista previa de Santander', async ({ page }) => {
  await abrir(page);
  const chooser = page.waitForEvent('filechooser');
  await page.click('#btnCaptura');
  await (await chooser).setFiles([pdf(LINEAS)]);
  await expect(page.locator('#impModal')).toBeVisible();
  await expect(page.locator('#impModalBody')).toContainText('Kiosco prueba');
});

test('desde Configuración el mismo PDF también se importa', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => abrirImportModal());
  await page.setInputFiles('#impFile', pdf(LINEAS));
  await expect(page.locator('#impModalBody')).toContainText('Kiosco prueba');
});

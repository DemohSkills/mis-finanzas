// @ts-check
// Ventana «¿Gastaste algo hoy?» al desbloquear (datos de ejemplo).
// Usa @playwright/test a propósito: el resto de la suite la marca como respondida (_fixtures.js).
const { test, expect } = require('@playwright/test');
const path = require('path');

const INDEX = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const SK = 'finanzas-v1';
const PD = 'finanzas-v1-pregunta-dia';
const PIN = '1234';
const HOY = '2026-10-26'; // lunes
const a = (h, m = 0) => new Date(2026, 9, 26, h, m, 0);
const OV = '#overlayPreguntaDia';
const USD = '#overlayUsdHora';

const mov = (i, extra = {}) => ({
  id: 'm' + i, creado: i, fecha: HOY, monto: 100 * i, medio: 'Efectivo',
  categoria: 'Otros/Varios', descripcion: 'Compra ' + i, tipo: 'gasto', soloHistorial: false, ...extra,
});
const usd = {
  id: 'cr-usd', nombre: 'Visa 4321', entidad: 'Visa Santander', monto: 100000, pagoMinimo: 20000,
  pendientes: 1, proxVenc: '2026-10-30', tipo: 'resumen', cierre: '2026-10-01',
  estimado: false, usd: 50, usdPagado: false,
};

async function abrir(page, { gastos = [], compromisos = [], hora = a(9), ls = {} } = {}) {
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_|serviceWorker/i.test(m.text())) errores.push(m.text()); });
  const data = { iniciales: {}, gastos, items: [], patrimonioCargado: true, compromisos };
  await page.addInitScript(({ sk, data, pin, ls }) => {
    if (localStorage.getItem('__seeded')) return;
    localStorage.setItem(sk, JSON.stringify(data));
    localStorage.setItem('finanzas-v1-pin', JSON.stringify(pin));
    for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, JSON.stringify(v));
    localStorage.setItem('__seeded', '1');
  }, { sk: SK, data, pin: PIN, ls });
  await page.clock.install({ time: hora });
  await page.goto(INDEX);
  await desbloquear(page);
  return errores;
}
async function desbloquear(page) {
  for (const d of PIN) await page.click(`button[data-d="${d}"]`);
}
const marca = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), PD);
const H = 3600000;
// La marca guarda la próxima aparición: ahora + 3 h (con margen por lo que tarda el test)
async function esperaTresHoras(page) {
  const [iso, ahora] = [await marca(page), await page.evaluate(() => Date.now())];
  expect(iso).toMatch(/T.*Z$/);
  expect(new Date(iso).getTime() - ahora).toBeGreaterThan(3 * H - 60000);
  expect(new Date(iso).getTime() - ahora).toBeLessThanOrEqual(3 * H);
}
async function volverALaApp(page) {
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.clock.runFor(1000);
}

test('aparece después del PIN, con título y los 4 botones en orden', async ({ page }) => {
  const errores = await abrir(page);
  const ov = page.locator(OV);
  await expect(ov).toBeVisible();
  await expect(ov.locator('h2')).toHaveText('¿Gastaste algo hoy?');
  await expect(ov).toContainText('Movimientos de hoy');
  await expect(ov).toContainText('Todavía no cargaste nada hoy');
  await expect(ov.locator('.pd-acc button')).toHaveText(
    ['🎤 Dictar un gasto', '✍ Cargar a mano', '📎 Adjuntar foto o resumen', 'No gasté nada más']);
  await expect(ov.locator('#pdDictar')).toHaveClass(/primary/);
  await expect(ov.locator('#pdDespues')).toHaveText('✕ Más tarde');
  expect(errores).toEqual([]);
});

test('no aparece antes de las 3 horas; aparece pasadas las 3 horas', async ({ page }) => {
  await abrir(page);
  await page.click('#pdNada');
  await page.clock.fastForward(3 * H - 120000);
  await volverALaApp(page);
  await expect(page.locator(OV)).toHaveCount(0);
  await page.reload();
  await desbloquear(page);
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator(OV)).toHaveCount(0);
  await page.clock.fastForward(180000);
  await page.reload();
  await desbloquear(page);
  await expect(page.locator(OV)).toBeVisible();
});

test('aparece al volver a la app pasadas las 3 horas, una sola vez', async ({ page }) => {
  await abrir(page);
  await page.click('#pdNada');
  await page.clock.fastForward(3 * H + 60000);
  await volverALaApp(page);
  await volverALaApp(page);
  await expect(page.locator(OV)).toHaveCount(1);
  await page.click('#pdDespues');
  await page.clock.runFor(2000);
  await expect(page.locator(OV)).toHaveCount(0);
});

test('en el PIN (sin desbloquear) volver a la app no la muestra', async ({ page }) => {
  await abrir(page);
  await page.click('#pdNada');
  await page.clock.fastForward(4 * H);
  await page.reload();
  await volverALaApp(page);
  await expect(page.locator(OV)).toHaveCount(0);
});

test('la ✕ y Escape también esperan 3 horas', async ({ page }) => {
  await abrir(page);
  await page.click('#pdDespues');
  await expect(page.locator(OV)).toHaveCount(0);
  await esperaTresHoras(page);
  await page.clock.fastForward(3 * H + 60000);
  await volverALaApp(page);
  await expect(page.locator(OV)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator(OV)).toHaveCount(0);
  await esperaTresHoras(page);
});

test('el valor viejo «YYYY-MM-DD» cuenta como vencido', async ({ page }) => {
  await abrir(page, { ls: { [PD]: HOY } });
  await expect(page.locator(OV)).toBeVisible();
});

test('con la tarjeta de voz abierta espera a que se cierre', async ({ page }) => {
  await abrir(page);
  await page.click('#pdNada');
  await page.clock.fastForward(3 * H + 60000);
  await page.evaluate(() => { document.getElementById('voiceConfirm').hidden = false; });
  await volverALaApp(page);
  await expect(page.locator(OV)).toHaveCount(0);
  await page.evaluate(() => { document.getElementById('voiceConfirm').hidden = true; });
  await page.clock.runFor(1000);
  await expect(page.locator(OV)).toBeVisible();
});

test('«Cargar a mano» no borra lo que ya estaba escrito en el formulario', async ({ page }) => {
  await abrir(page);
  await page.click('#pdMano');
  await page.fill('#descripcion', 'A medio cargar');
  await page.fill('#monto', '500');
  await page.clock.fastForward(3 * H + 60000);
  await volverALaApp(page);
  await page.click('#pdMano');
  await expect(page.locator('#descripcion')).toHaveValue('A medio cargar');
  await expect(page.locator('#monto')).toHaveValue('500');
});

test('«Dictar un gasto» cierra, marca el día y toca el micrófono', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => { window.__voz = 0; document.getElementById('btnVoz').onclick = () => { window.__voz++; }; });
  await page.click('#pdDictar');
  await expect(page.locator(OV)).toHaveCount(0);
  expect(await page.evaluate(() => window.__voz)).toBe(1);
  await esperaTresHoras(page);
});

test('«Cargar a mano» abre Cargar movimiento como Gasto', async ({ page }) => {
  await abrir(page);
  await page.click('#pdMano');
  await expect(page.locator(OV)).toHaveCount(0);
  await expect(page.locator('#vista-gastos')).toBeVisible();
  await expect(page.locator('#det-form')).toHaveAttribute('open', '');
  await expect(page.locator('#tipo')).toHaveValue('gasto');
  await expect(page.locator('#monto')).toBeVisible();
  await esperaTresHoras(page);
});

test('«Adjuntar foto o resumen» abre el selector del botón +', async ({ page }) => {
  await abrir(page);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#pdAdjuntar')]);
  expect(await chooser.element().getAttribute('id')).toBe('capFile');
  await expect(page.locator(OV)).toHaveCount(0);
  await esperaTresHoras(page);
});

test('«No gasté nada más» cierra y marca el día', async ({ page }) => {
  await abrir(page);
  await page.click('#pdNada');
  await expect(page.locator(OV)).toHaveCount(0);
  await esperaTresHoras(page);
});

test('lista de hoy: hasta 5, «y N más», sin solo historial ni otros días', async ({ page }) => {
  const gastos = [1, 2, 3, 4, 5, 6].map(i => mov(i));
  gastos.push(mov(7, { tipo: 'ingreso', descripcion: 'Cobro' }));
  gastos.push(mov(8, { soloHistorial: true, descripcion: 'Vieja' }));
  gastos.push(mov(9, { fecha: '2026-10-25', descripcion: 'Ayer' }));
  await abrir(page, { gastos });
  const filas = page.locator(`${OV} .pd-fila`);
  await expect(filas).toHaveCount(5);
  await expect(filas.first()).toContainText('Cobro · Efectivo');
  await expect(filas.first()).toContainText('+');
  await expect(filas.first()).toContainText('700');
  await expect(page.locator(`${OV} .pd-mas`)).toHaveText('y 2 más');
  await expect(page.locator(OV)).not.toContainText('Vieja');
  await expect(page.locator(OV)).not.toContainText('Ayer');
});

test('modo ojo: los importes quedan ocultos', async ({ page }) => {
  await abrir(page, { gastos: [mov(1)], ls: { 'finanzas-v1-ocultar': true } });
  const amt = page.locator(`${OV} .pd-fila .amt`);
  await expect(amt).toHaveCount(1);
  expect(await amt.evaluate(e => getComputedStyle(e).fontSize)).toBe('0px');
});

test('no se superpone con el emergente de USD: aparece al cerrarlo', async ({ page }) => {
  await abrir(page, { compromisos: [usd], hora: a(11) });
  await expect(page.locator(USD)).toBeVisible();
  await page.clock.runFor(2000);
  await expect(page.locator(OV)).toHaveCount(0);
  await page.click('#usdEmRecordar');
  await page.clock.runFor(1000);
  await expect(page.locator(OV)).toBeVisible();
  await expect(page.locator(USD)).toHaveCount(0);
});

test('si desde USD se abre «Ya compré», espera a que se cierre ese modal', async ({ page }) => {
  await abrir(page, { compromisos: [usd], hora: a(11) });
  await page.click('#usdEmCompre');
  await page.clock.runFor(2000);
  await expect(page.locator('#compraUsdModal')).toBeVisible();
  await expect(page.locator(OV)).toHaveCount(0);
  await page.evaluate(() => { document.getElementById('compraUsdModal').hidden = true; });
  await page.clock.runFor(1000);
  await expect(page.locator(OV)).toBeVisible();
});

const pata = (i, tipo, medio, extra = {}) => mov(i, { tipo, medio, monto: 5000, transferencia: true, transferId: 't1', descripcion: 'Transferencia', ...extra });
const filasDe = page => page.locator(`${OV} .pd-fila`);

test('una transferencia es una sola fila «origen → destino», sin signo y apagada', async ({ page }) => {
  await abrir(page, { gastos: [pata(1, 'gasto', 'Banco Santander'), pata(2, 'ingreso', 'Mercado Pago')] });
  await expect(filasDe(page)).toHaveCount(1);
  await expect(filasDe(page)).toContainText('⇄ Banco Santander → Mercado Pago');
  const imp = filasDe(page).locator('.pd-imp');
  await expect(imp).toHaveText(/^\$\s?5\.000$/);
  const [color, muted] = await imp.locator('.amt').evaluate(e => {
    const ref = document.createElement('span'); ref.style.color = 'var(--muted)'; document.body.appendChild(ref);
    return [getComputedStyle(e).color, getComputedStyle(ref).color];
  });
  expect(color).toBe(muted);
});

test('transferencia sin par (falta una pata o sin transferId)', async ({ page }) => {
  await abrir(page, { gastos: [
    pata(1, 'gasto', 'Banco Santander'),
    pata(2, 'ingreso', 'Efectivo', { transferId: undefined }),
  ] });
  await expect(filasDe(page)).toHaveCount(2);
  await expect(filasDe(page).nth(0)).toContainText('⇄ Transferencia · Efectivo');
  await expect(filasDe(page).nth(1)).toContainText('⇄ Transferencia · Banco Santander');
  await expect(page.locator(`${OV} .pd-imp`)).toHaveText([/^\$/, /^\$/]);
});

test('el límite de 5 cuenta la transferencia como una fila', async ({ page }) => {
  const gastos = [1, 2, 3, 4, 5].map(i => mov(i));
  gastos.push(pata(6, 'gasto', 'Banco Santander'), pata(7, 'ingreso', 'Mercado Pago'));
  await abrir(page, { gastos, ls: { 'finanzas-v1-ocultar': true } });
  await expect(filasDe(page)).toHaveCount(5);
  await expect(filasDe(page).first()).toContainText('⇄');
  await expect(page.locator(`${OV} .pd-mas`)).toHaveText('y 1 más');
  // modo ojo: el importe de la transferencia también queda oculto
  expect(await filasDe(page).first().locator('.amt').evaluate(e => getComputedStyle(e).fontSize)).toBe('0px');
});

const TEMAS = ['auto', 'claro', 'oscuro', 'negro', 'neon-azul', 'neon-turquesa', 'neon-violeta'];
for (const ancho of [360, 412, 450]) {
  test(`7 temas a ${ancho}px: sin overflow, sin ids duplicados ni errores`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    const largo = mov(1, { monto: 123456789.5, descripcion: 'Descripcionmuylargasinespacios'.repeat(3) });
    const errores = await abrir(page, { gastos: [largo, mov(2), mov(3), mov(4), mov(5), mov(6)] });
    for (const t of TEMAS) {
      await page.evaluate(tema => aplicarTema(tema), t);
      const r = await page.evaluate(() => {
        const ov = document.getElementById('overlayPreguntaDia'), box = ov.querySelector('.wiz-box');
        const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
        return {
          over: box.scrollWidth - box.clientWidth,
          fuera: box.getBoundingClientRect().right - innerWidth,
          dup: ids.filter((id, i) => ids.indexOf(id) !== i),
        };
      });
      expect(r.over, t).toBeLessThanOrEqual(0);
      expect(r.fuera, t).toBeLessThanOrEqual(0);
      expect(r.dup, t).toEqual([]);
    }
    expect(errores).toEqual([]);
  });
}

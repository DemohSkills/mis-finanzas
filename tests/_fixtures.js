// @ts-check
// «¿Gastaste algo hoy?» tapa la app al desbloquear. Para el resto de la suite el día se marca como
// respondido en localStorage al tocar el teclado del PIN (así vale también con reloj simulado).
// La ventana en sí se prueba en pregunta-dia.spec.js, que no usa este archivo.
const base = require('@playwright/test');

function marcarRespondidaAlDesbloquear() {
  document.addEventListener('click', e => {
    const t = /** @type {Element} */ (e.target);
    if (t.closest && t.closest('.pin-pad')) {
      localStorage.setItem('finanzas-v1-pregunta-dia', JSON.stringify(new Date().toLocaleDateString('sv')));
    }
  }, true);
}

async function sinPreguntaDia(context) {
  await context.addInitScript(marcarRespondidaAlDesbloquear);
  return context;
}

// Todo contexto de un navegador (incluidos browser.newPage y page/context) pasa por newContext.
function envolver(browser) {
  const original = browser.newContext.bind(browser);
  browser.newContext = async (...args) => sinPreguntaDia(await original(...args));
  return browser;
}

const test = base.test.extend({
  browser: [async ({ browser }, use) => { await use(envolver(browser)); }, { scope: 'worker' }],
});

// Varios specs abren su propio navegador con chromium.launch(): también se envuelve.
const chromium = {
  launch: async (...args) => envolver(await base.chromium.launch(...args)),
};

module.exports = { ...base, test, chromium };

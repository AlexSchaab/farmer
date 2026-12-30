// Rendert die App-Symbole aus icon.svg: node werkstatt/icons.cjs (braucht Playwright)
const { chromium } = require('playwright'), { readFileSync } = require('node:fs');
(async () => {
  const b = await chromium.launch(), svg = readFileSync(`${__dirname}/icon.svg`, 'utf8');
  for (const n of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw}</style>${svg}`); await p.screenshot({ path: `${__dirname}/../icons/icon-${n}.png` }); }
  await b.close();
})();

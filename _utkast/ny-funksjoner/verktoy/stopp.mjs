// Bilder på bestemte tidspunkt i filmen:  node stopp.mjs <bredde>x<høyde> <t,t,t> <navn> [--b 420] [--kol 4] [--motor webkit] [--side no/funksjoner.html] [--dpr 1]
import path from 'node:path'; import { startServer, apne, ark, UT } from './felles.mjs';
const a = process.argv.slice(2), f = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const [w, h] = a[0].split('x').map(Number), tt = a[1].split(',').map(Number), s = await startServer();
const { b, page, logg } = await apne({ w, h, motor: f('motor', 'chromium'), dpr: +f('dpr', 1) });
await page.goto(s.base + '/' + f('side', 'no/funksjoner.html')); await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700);
const bilder = [];
for (const t of tt) { await page.evaluate(t => { const U = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--spor')) / 6.1; window.scrollTo(0, document.getElementById('film').offsetTop + t * U); }, t); await page.waitForTimeout(650); bilder.push(await page.screenshot()); }
await ark(bilder, path.join(UT, a[2] + '.png'), { kol: +f('kol', 4), bredde: +f('b', 420) }); console.log(JSON.stringify(logg)); await b.close(); s.stopp();

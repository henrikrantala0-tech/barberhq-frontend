// Bilder på bestemte tidspunkt i filmen:  node stopp.mjs <b>x<h>[,<b>x<h>] <t,t,t> <navn> [--b 420] [--kol 4] [--motor webkit] [--side no/funksjoner.html] [--dpr 1]
// Tallene er filmtid (se film.js). «+120» betyr 120 px under der lerretet slipper, for avslutningen. «bunn» er helt nederst.
import path from 'node:path'; import { startServer, apne, ark, UT } from './felles.mjs';
const a = process.argv.slice(2), f = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, s = await startServer();
await Promise.all(a[0].split(',').map(async (m, i, alle) => { const [w, h] = m.split('x').map(Number);
  const { b, page, logg } = await apne({ w, h, motor: f('motor', 'chromium'), dpr: +f('dpr', 1) });
  await page.goto(s.base + '/' + f('side', 'no/funksjoner.html')); await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  const bilder = [];
  for (const t of a[1].split(',')) { await page.evaluate(t => window.scrollTo(0, t === 'bunn' ? 1e6 : t[0] === '+' ? bhqFilm.y(5.74) + +t : bhqFilm.y(+t)), t); await page.waitForTimeout(60); await page.waitForFunction(() => bhqFilm.framme(), null, { timeout: 4000 }).catch(() => console.log('ikke framme', t)); await page.waitForTimeout(90); bilder.push(await page.screenshot()); }
  await ark(bilder, path.join(UT, a[2] + (alle.length > 1 ? '-' + w : '') + '.png'), { kol: +f('kol', 4), bredde: Math.min(w, +f('b', 420)) }); console.log(m, JSON.stringify(logg)); await b.close(); }));
s.stopp();

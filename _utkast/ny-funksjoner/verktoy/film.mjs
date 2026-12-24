// Filmer scrollen som bilderekke:  node film.mjs <side> <bredde>[,<bredde>] [--steg 0.35] [--navn x] [--fra 0] [--til 1] [--motor webkit] [--kol 8] [--b 200]
import path from 'node:path'; import fs from 'node:fs'; import { startServer, apne, ark, UT } from './felles.mjs';
const a = process.argv.slice(2), f = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const side = '/' + a[0].replace(/^\//, ''), bredder = a[1].split(',').map(Number), steg = +f('steg', .35), navn = f('navn', 'film'), motor = f('motor', 'chromium');
const s = await startServer();
await Promise.all(bredder.map(async w => {
  const h = w < 700 ? (w < 350 ? 568 : 812) : w < 1000 ? 1024 : 800; const { b, page, logg } = await apne({ w, h, motor });
  await page.goto(s.base + side); await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200);
  const tot = await page.evaluate(() => document.documentElement.scrollHeight), maks = tot - h, bilder = [];
  const fra = Math.round(maks * +f('fra', 0)), til = Math.round(maks * +f('til', 1)), n = Math.ceil((til - fra) / (h * steg));
  for (let i = 0; i <= n; i++) { const y = Math.min(til, fra + Math.round(i * h * steg));
    await page.evaluate(y => window.scrollTo(0, y), y); await page.waitForTimeout(i ? 260 : 500); bilder.push(await page.screenshot()); }
  const ut = path.join(UT, `${navn}-${w}${motor === 'webkit' ? '-wk' : ''}.png`); const kol = +f('kol', w < 700 ? 9 : 4), br = +f('b', w < 700 ? 200 : 460);
  const per = kol * +f('rader', w < 700 ? 3 : 5); let d = 0;
  for (let i = 0; i < bilder.length; i += per) await ark(bilder.slice(i, i + per), ut.replace('.png', `-${++d}.png`), { kol, bredde: br });
  console.log(`${w} × ${h}: scrollhøyde ${tot} px = ${(tot / h).toFixed(1)} skjermer · ${bilder.length} bilder i ${d} ark · feil ${JSON.stringify(logg.feil)} · ute ${logg.ute.length} · 404 ${JSON.stringify(logg.mangler)}`);
  await b.close(); }));
s.stopp();

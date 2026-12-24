// Hvor jevn er filmen? Scroller hele veien med jevn fart i 6 s og måler skriptets tid per bilde og tiden mellom bildene.
//   node flyt.mjs [--treg 4]      (4 = CPU fire ganger tregere, omtrent en rimelig Android)
import { startServer, apne } from './felles.mjs';
const i = process.argv.indexOf('--treg'), treg = i < 0 ? 4 : +process.argv[i + 1], s = await startServer();
const bare = process.argv.indexOf('--w'), side = process.argv.indexOf('--side');
for (const [w, h, dpr] of [[375, 812, 2], [1280, 800, 1]].filter(x => bare < 0 || x[0] === +process.argv[bare + 1])) {
  const { b, ctx, page } = await apne({ w, h, dpr }); await page.goto(s.base + '/' + (side < 0 ? 'no/funksjoner.html' : process.argv[side + 1])); await page.waitForTimeout(1200); const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: treg }); await cdp.send('Performance.enable');
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const r = await page.evaluate(() => new Promise(ok => { const slutt = document.documentElement.scrollHeight - innerHeight - 500, t0 = performance.now(), d = []; let f = t0; const g = () => { const n = performance.now(), p = Math.min(1, (n - t0) / 6000); d.push([+(n - f).toFixed(1), +bhqFilm.t().toFixed(2)]); f = n; scrollTo(0, p * slutt); p < 1 ? requestAnimationFrame(g) : ok(d); }; requestAnimationFrame(g); }));
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value])), t = r.slice(2).map(x => x[0]).sort((a, c) => a - c), n = r.length, ms = k => +((m1[k] - m0[k]) * 1000 / n).toFixed(2);
  console.log(`${w}×${h} @${dpr}, CPU ${treg}× tregere: ${n} bilder på 6 s · median ${t[n >> 1]} ms · p95 ${t[Math.floor(t.length * .95)]} · verst ${r.slice(2).sort((a, c) => c[0] - a[0]).slice(0, 4).map(x => x[0] + ' ms ved ' + x[1]).join(', ')} · per bilde: skript ${ms('ScriptDuration')} stil ${ms('RecalcStyleDuration')} layout ${ms('LayoutDuration')} ms`); await b.close(); }
s.stopp();

// Bare gløden (alt annet skjules): hvor lange strekk med helt lik farge har den?  Ringer = lange strekk. Støy = 1–2.
//   node strekk.mjs <bredde> [--motor webkit] [--side .render-ut/gammel/no/funksjoner.html]
import { startServer, apne } from './felles.mjs'; import { strekk } from './glod.mjs';
const a = process.argv.slice(2), f = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, W = +a[0], H = W < 700 ? 812 : 800, side = f('side', 'no/funksjoner.html'), s = await startServer(), { b, page } = await apne({ w: W, h: H, motor: f('motor', 'chromium'), dpr: W < 700 ? 2 : 1 });
await page.goto(s.base + '/' + side); await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.addStyleTag({ content: '.nav,.foot,.lerret>*:not(.glo):not(.lys),.slutten .tx,.pk-flate,.pk-g{opacity:0!important}' }); await page.waitForTimeout(400); const ut = [];
for (const [n, t] of [['hero', 0], ['laas', 1.36], ['kalender', 1.9], ['stolper', 2.86], ['story', 3.28], ['sms', 3.7], ['tilbake', 4.2], ['verving', 5.12], ['stempel', 5.67], ['slutt', 6.1]]) {
  await page.evaluate(([n, t]) => { const k = document.querySelector('.pk-v'); if (n === 'slutt' && k) { let y = 0; for (let e = k; e; e = e.offsetParent) y += e.offsetTop; return scrollTo(0, y + k.offsetHeight / 2 - innerHeight / 2); } scrollTo(0, window.bhqFilm.y ? bhqFilm.y(t) : document.getElementById('film').offsetTop + t * parseFloat(document.documentElement.style.getPropertyValue('--spor')) / 6.1); }, [n, t]);
  await page.waitForTimeout(650); ut.push(n + ' ' + await strekk(await page.screenshot(), W < 700 ? 2 : 1)); }
console.log(f('motor', 'chromium'), W, side.includes('gammel') ? 'FØR  ' : 'ETTER', ut.join(' · ')); await b.close(); s.stopp();

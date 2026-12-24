// Hvor langt er det fra siste linje i avslutningen til footeren, og hvor lang er siden?   node bunn.mjs [--motor webkit]
import { startServer, apne } from './felles.mjs';
const i = process.argv.indexOf('--motor'), motor = i < 0 ? 'chromium' : process.argv[i + 1], s = await startServer();
await Promise.all([[320, 568], [375, 812], [430, 932], [768, 1024], [1280, 800], [1440, 1000], [1920, 1080]].map(async ([w, h]) => {
  const { b, page } = await apne({ w, h, motor }); await page.goto(s.base + '/no/funksjoner.html'); await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(900);
  const r = await page.evaluate(() => { const synlige = [...document.querySelectorAll('.sc-plan *, .slutten *')].filter(e => e.offsetHeight && (e.childElementCount === 0 || e.matches('.pk,.plan')) && getComputedStyle(e).visibility !== 'hidden' && !e.closest('canvas')).map(e => e.getBoundingClientRect().bottom); return { siste: Math.max(...synlige) + scrollY, foot: document.querySelector('.foot').getBoundingClientRect().top + scrollY, hoyde: document.documentElement.scrollHeight, fh: document.querySelector('.foot').offsetHeight }; });
  console.log(`${w}×${h}: ${Math.round(r.foot - r.siste)} px fra siste linje til footeren · siden ${r.hoyde} px · footer ${r.fh} px`); await b.close(); }));
s.stopp();

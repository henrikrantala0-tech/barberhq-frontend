// Hele siden uten film: redusert bevegelse, uten JS og liggende mobil.   node statisk.mjs <navn>
import path from 'node:path'; import sharp from 'sharp'; import { startServer, apne, UT } from './felles.mjs';
const s = await startServer(), navn = process.argv[2] || 'statisk';
await Promise.all([['red', 375, 812, { reducedMotion: 'reduce' }], ['nojs', 375, 812, { javaScriptEnabled: false }], ['redpc', 1280, 800, { reducedMotion: 'reduce' }], ['ligg', 812, 375, {}]].map(async ([n, w, h, opt]) => {
  const { b, page, logg } = await apne({ w, h, opt }); await page.goto(s.base + '/no/funksjoner.html'); await page.waitForTimeout(900);
  const buf = await page.screenshot({ fullPage: true }), m = await sharp(buf).metadata(); await sharp(buf).toFile(path.join(UT, `${navn}-${n}.png`)); console.log(n, m.width + '×' + m.height, JSON.stringify(logg)); await b.close(); }));
s.stopp();

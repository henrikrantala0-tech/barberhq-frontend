// Fargetrinn i gløden: tar skjermbilde av hver glød, forsterker kontrasten og måler om det finnes ringer.
//   node glod.mjs <navn> [--side no/funksjoner.html] [--w 375] [--motor webkit] [--kun lås,slutt]
// Bilder: .render-ut/ny-funksjoner/glod-<navn>-<bredde>-<sted>.png (ekte) og -6x.png (forsterket). Tallet «trinn» er hvor mye det
// utjevnede bildet hopper i forhold til en helt glatt overgang, i 1/255. Et rent fargetrinn på 1 gir ca. 0,25–0,3. Glatt gir under 0,12.
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { startServer, apne, UT } from './felles.mjs';
const a = process.argv.slice(2), f = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const navn = a[0], side = f('side', 'no/funksjoner.html'), motor = f('motor', 'chromium'), W = +f('w', 375), H = W < 350 ? 568 : W < 700 ? 812 : W < 1000 ? 1024 : 800, kun = f('kun', '');
const STED = [['hero', 0], ['laas', 1.36], ['kalender', 1.9], ['stolper', 2.86], ['story', 3.28], ['sms', 3.7], ['tilbake', 4.2], ['verving', 5.12], ['stempel', 5.67], ['slutt', 'bunn']].filter(s => !kun || kun.split(',').includes(s[0]));
export async function forsterk(buf, ganger = 6) { const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true }); const ut = Buffer.alloc(data.length); for (let i = 0; i < data.length; i++) ut[i] = Math.max(0, Math.min(255, (data[i] - 10) * ganger + 10)); return sharp(ut, { raw: info }).png().toBuffer(); }
// Trinn: blå kanal, glattet over 9 px (støyen forsvinner, trinnene blir) minus glattet over 61 px (den ekte overgangen). Bare der bildet er rolig.
// Strekk: hvor mange piksler på rad som har helt lik farge, i snitt, der gløden ligger. Ringer er lange like strekk (over 4). Med støy er det 1–2.
export async function strekk(buf, dpr = 1) {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true }), w = info.width, h = info.height; let n = 0, s = 0;
  for (let y = 70 * dpr; y < h - 20 * dpr; y += 3) { let l = 1; for (let x = 1; x < w; x++) { const i = (y * w + x) * 3, lik = data[i] === data[i - 3] && data[i + 1] === data[i - 2] && data[i + 2] === data[i - 1]; if (lik) l++; else { const b = data[i - 1], hopp = Math.abs(data[i + 2] - b); if (b > 13 && b < 150 && hopp < 9) { s += l * l; n += l; } l = 1; } } }
  return n > 2000 ? +(s / n / dpr).toFixed(2) : null;   // vektet på lengden, i CSS-piksler
}
export async function trinn(buf) {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true }), w = info.width, h = info.height, b = new Float32Array(w * h); for (let i = 0; i < w * h; i++) b[i] = data[i * 3 + 2];
  const boks = (s, r) => { const t = new Float32Array(w * h), u = new Float32Array(w * h); for (let y = 0; y < h; y++) { let q = 0; for (let x = -r; x < w; x++) { if (x + r < w) q += s[y * w + x + r]; if (x - r - 1 >= 0) q -= s[y * w + x - r - 1]; if (x >= 0) t[y * w + x] = q / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1); } }
    for (let x = 0; x < w; x++) { let q = 0; for (let y = -r; y < h; y++) { if (y + r < h) q += t[(y + r) * w + x]; if (y - r - 1 >= 0) q -= t[(y - r - 1) * w + x]; if (y >= 0) u[y * w + x] = q / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1); } } return u; };
  const fin = boks(boks(b, 3), 3), grov = boks(boks(boks(b, 14), 14), 14), rolig = new Uint8Array(w * h), kant = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; kant[i] = Math.max(Math.abs(b[i] - b[i + 1]), Math.abs(b[i] - b[i + w])) > 11 ? 1 : 0; } const naer = boks(kant, 45);
  let n = 0, s = 0; for (let y = 60; y < h - 60; y += 2) for (let x = 60; x < w - 60; x += 2) { const i = y * w + x; if (naer[i] > 1e-5 || grov[i] < 11.5 || grov[i] > 120) continue; const d = fin[i] - grov[i]; s += d * d; n++; }
  return n > 400 ? { trinn: +Math.sqrt(s / n).toFixed(3), punkter: n } : { trinn: null, punkter: n };
}
if (process.argv[1].endsWith('glod.mjs')) {
  const srv = await startServer(), { b, page, logg } = await apne({ w: W, h: H, motor, dpr: W < 700 ? 2 : 1 }); await page.goto(srv.base + '/' + side); await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(900);
  for (const [n, t] of STED) {
    await page.evaluate(t => { if (t === 'bunn') { const k = document.querySelector('.pk-v'); if (k) { let y = 0; for (let e = k; e; e = e.offsetParent) y += e.offsetTop; return scrollTo(0, y + k.offsetHeight / 2 - innerHeight / 2); } return scrollTo(0, document.documentElement.scrollHeight); } if (window.bhqFilm.y) return scrollTo(0, window.bhqFilm.y(t)); const U = parseFloat(document.documentElement.style.getPropertyValue('--spor')) / 6.1; scrollTo(0, document.getElementById('film').offsetTop + t * U); }, t === 'bunn' && !(await page.evaluate(() => !!window.bhqFilm.y)) ? 6.1 : t);
    await page.waitForTimeout(700); const buf = await page.screenshot(), ut = path.join(UT, `glod-${navn}-${W}-${n}`); fs.writeFileSync(ut + '.png', buf); fs.writeFileSync(ut + '-6x.png', await forsterk(buf)); console.log(`${motor} ${W} ${n}: strekk ${await strekk(buf, W < 700 ? 2 : 1)} · ${JSON.stringify(await trinn(buf))}`); }
  if (logg.feil.length) console.log('FEIL', logg.feil); await b.close(); srv.stopp();
}

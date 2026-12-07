// seksjon3-film.mjs — bilderemse av animasjonen i ett lysbilde i seksjon 3, til kontroll av bevegelsen (ingen video).
//   node _utkast/hero-varianter/sjekk/seksjon3-film.mjs <lysbilde 1|2|3> [sekunder=22] [mellomrom i ms=1000]
// Åpner utkastet på 375 × 812 med vanlig bevegelse, går til lysbildet, og tar ett bilde av mobilen per mellomrom mens
// animasjonen spiller. Bildene settes sammen til .render-ut/seksjon3/TESTDATA-film-lysbilde<N>.png (tiden står under hvert bilde).
// Krever vis-lokalt.mjs på port 4810. trybarberhq.com og /api/ blokkeres og telles.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(import.meta.dirname, '../../..');
const require = createRequire(path.join(REPO, 'package.json'));
const { chromium } = require('playwright');
const sharp = require('sharp');
const N = Math.max(1, Math.min(3, +process.argv[2] || 1)), SEK = +process.argv[3] || 22, MS = +process.argv[4] || 1000;
const UT = path.join(REPO, '.render-ut/seksjon3'); fs.mkdirSync(UT, { recursive: true });
let prod = 0; const feil = [];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); page.on('pageerror', e => feil.push(e.message));
await page.route('**/*', r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); } return r.continue(); });
await page.goto('http://127.0.0.1:4810/_utkast/hero-varianter/?ren=1&inn=0', { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready);
await page.evaluate(async () => { await window.bhqS3.klar(); if (window.bhqS3.klonKlar) await window.bhqS3.klonKlar(); });
await page.evaluate(n => { window.bhqS3.gaaTil(n, true); const f = document.querySelectorAll('#pKar .ph')[n].getBoundingClientRect(); scrollTo(0, Math.round(f.top + scrollY + f.height / 2 - innerHeight / 2)); }, N - 1);
const fig = page.locator('#pKar .ph').nth(N - 1), t0 = Date.now(), ruter = [];
for (let i = 0; i * MS <= SEK * 1000; i++) {
  const vent = t0 + i * MS - Date.now(); if (vent > 0) await page.waitForTimeout(vent);
  ruter.push({ t: ((Date.now() - t0) / 1000).toFixed(1), png: await fig.screenshot() });
}
const tilstand = await page.evaluate(() => window.bhqS3.tilstand());
await b.close();
const meta = await sharp(ruter[0].png).metadata(), BW = meta.width, BH = meta.height, KOL = Math.min(8, ruter.length), RADER = Math.ceil(ruter.length / KOL), LUFT = 10, TEKST = 22;
const lag = ruter.flatMap((r, i) => { const x = LUFT + (i % KOL) * (BW + LUFT), y = LUFT + Math.floor(i / KOL) * (BH + TEKST + LUFT);
  return [{ input: r.png, left: x, top: y }, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="${TEKST}"><text x="${BW / 2}" y="16" font-family="Arial" font-size="14" fill="#bbb" text-anchor="middle">${r.t} s</text></svg>`), left: x, top: y + BH }]; });
const fil = path.join(UT, `TESTDATA-film-lysbilde${N}.png`);
await sharp({ create: { width: LUFT + KOL * (BW + LUFT), height: LUFT + RADER * (BH + TEKST + LUFT), channels: 3, background: '#0a0a0a' } }).composite(lag).png().toFile(fil);
console.log(ruter.length, 'bilder →', fil); console.log('avspillere:', JSON.stringify(tilstand)); console.log('JS-feil:', feil.length ? feil : 'ingen', '· kall mot prod:', prod);
if (feil.length || prod) process.exit(1);

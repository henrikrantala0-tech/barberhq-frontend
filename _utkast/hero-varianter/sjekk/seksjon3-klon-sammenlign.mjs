// seksjon3-klon-sammenlign.mjs — sammenligner dashbordklonen (seksjon3/dashklon.js) med skjermbilder av det EKTE dashbordet med
// samme testdata (tatt av seksjon3-dashklon.mjs: .render-ut/seksjon3/TESTDATA-ekte-dashbord-{kalender,oversikt}.png).
//   node _utkast/hero-varianter/sjekk/seksjon3-klon-sammenlign.mjs      (krever vis-lokalt.mjs på port 4810; kjør dashklon-skriptet først)
// Klonen vises alene på 390 × 772 @2x (sjekk/seksjon3-klon-prove.html) og sammenlignes piksel for piksel. Rapporterer andelen piksler
// som avviker (mer enn 24 på en fargekanal), hvor på skjermen avvikene ligger (bånd på 40 px), og skriver bilder der avvikene er
// merket røde: .render-ut/seksjon3/TESTDATA-klon-{kalender,oversikt}.png og …-avvik.png. Gløden på dagens stolpe beveger seg i
// det ekte dashbordet, så den stolpen vil alltid avvike litt.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(import.meta.dirname, '../../..');
const require = createRequire(path.join(REPO, 'package.json'));
const { chromium } = require('playwright');
const sharp = require('sharp');
const UT = path.join(REPO, '.render-ut/seksjon3'); let prod = 0; const feil = [];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 772 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const ut = {};
for (const t of ['kalender', 'oversikt']) {
  const page = await ctx.newPage(); page.on('pageerror', e => feil.push(t + ': ' + e.message));
  await page.route('**/*', r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); } return r.continue(); });
  await page.goto('http://127.0.0.1:4810/_utkast/hero-varianter/sjekk/seksjon3-klon-prove.html?t=' + t, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
  const klon = path.join(UT, `TESTDATA-klon-${t}.png`), ekte = path.join(UT, `TESTDATA-ekte-dashbord-${t}.png`);
  await page.screenshot({ path: klon }); await page.close();
  const A = await sharp(klon).removeAlpha().raw().toBuffer({ resolveWithObject: true }), B = await sharp(ekte).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (A.info.width !== B.info.width || A.info.height !== B.info.height) { ut[t] = { ulikStorrelse: `${A.info.width}×${A.info.height} mot ${B.info.width}×${B.info.height}` }; continue; }
  const Wp = A.info.width, Hp = A.info.height, avvik = Buffer.from(B.data), BAAND = 80, baand = new Array(Math.ceil(Hp / BAAND)).fill(0); let n = 0, storst = 0;
  for (let i = 0, p = 0; i < A.data.length; i += 3, p++) { const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    if (d > 24) { n++; storst = Math.max(storst, d); baand[Math.floor(Math.floor(p / Wp) / BAAND)]++; avvik[i] = 255; avvik[i + 1] = 40; avvik[i + 2] = 40; }
    else { avvik[i] = B.data[i] >> 1; avvik[i + 1] = B.data[i + 1] >> 1; avvik[i + 2] = B.data[i + 2] >> 1; } }
  await sharp(avvik, { raw: { width: Wp, height: Hp, channels: 3 } }).png().toFile(path.join(UT, `TESTDATA-klon-${t}-avvik.png`));
  ut[t] = { avvikProsent: +(n / (Wp * Hp) * 100).toFixed(3), piksler: n, storsteAvvik: storst,
    baand: baand.map((x, i) => ({ y: i * BAAND / 2 + '–' + (i + 1) * BAAND / 2, prosent: +(x / (Wp * BAAND) * 100).toFixed(2) })).filter(x => x.prosent >= 0.05) };
}
await b.close();
fs.writeFileSync(path.join(UT, 'klon-sammenligning.json'), JSON.stringify({ ut, feil, prod }, null, 1));
for (const [t, m] of Object.entries(ut)) console.log(t.padEnd(9), m.ulikStorrelse ? 'ULIK STØRRELSE ' + m.ulikStorrelse : `${m.avvikProsent} % av pikslene avviker (${m.piksler}) · bånd (y i css-px): ` + (m.baand.map(x => `${x.y}: ${x.prosent} %`).join(' | ') || 'ingen over 0,05 %'));
console.log('JS-feil:', feil.length ? feil : 'ingen', '· kall mot prod:', prod);
if (feil.length || prod) process.exit(1);

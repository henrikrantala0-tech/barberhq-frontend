// seksjon2-synlig.mjs — MÅLING (endrer ingenting): hvor mye av seksjon 2 synes på mobil når man står øverst (scrollY 0),
// med halv mobil. WebKit, 375 × 667, 390 × 844 og 430 × 932.
//   node _utkast/hero-varianter/sjekk/seksjon2-synlig.mjs      (krever vis-lokalt.mjs på port 4810)
// For hver størrelse: hvor heroen slutter, hvor mye av seksjon 2 som er i vinduet, om noe av tittelen synes (piksler av høyden),
// og om noe av tråden synes — både geometrisk (hvor streken starter) og faktisk (piksler som endrer seg når tråden skjules,
// siden tråden tones inn i starten og kan være nesten usynlig). Bilder → .render-ut/seksjon2-synlig/. Prod blokkeres og telles.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(import.meta.dirname, '../../..');
const require = createRequire(path.join(REPO, 'package.json'));
const { webkit } = require('playwright');
const sharp = require('sharp');
const UT = path.join(REPO, '.render-ut/seksjon2-synlig'); fs.mkdirSync(UT, { recursive: true });
const BASE = 'http://127.0.0.1:4810/_utkast/hero-varianter/';
let prod = 0; const feil = [];
const b = await webkit.launch();
for (const [w, h] of [[375, 667], [390, 844], [430, 932]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
  const page = await ctx.newPage(); page.on('pageerror', e => feil.push(`${w}: ${e.message}`));
  await page.route('**/*', r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); } return r.continue(); });
  await page.goto(BASE + '?ren=1&mobil=halv', { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1500);
  const m = await page.evaluate(() => { const q = s => document.querySelector(s), r = e => e.getBoundingClientRect(), vh = innerHeight, sek = r(q('#problem')), tit = r(q('#problemTittel')), svg = q('#problem .trad-svg');
    // Trådens start: første punkt på hver strek, i vinduets koordinater.
    const streker = [...svg.querySelectorAll('path')].filter(p => p.getTotalLength && p.getTotalLength() > 0).map(p => { const pt = p.getPointAtLength(0), m = p.getScreenCTM(), cs = getComputedStyle(p); return { klasse: p.getAttribute('class') || '', startY: +(m.b * pt.x + m.d * pt.y + m.f).toFixed(1), styrke: cs.opacity, synlig: cs.visibility !== 'hidden' && cs.display !== 'none' }; });
    const y0 = Math.min(...streker.map(s => s.startY));
    return { scrollY, vh, mobil: document.documentElement.className + ' / ' + document.body.className, heroBunn: +r(q('#top')).bottom.toFixed(1), seksjonTopp: +sek.top.toFixed(1), seksjonSynlig: Math.max(0, +(vh - sek.top).toFixed(1)),
      tittelTopp: +tit.top.toFixed(1), tittelHoyde: +tit.height.toFixed(1), tittelSynlig: Math.max(0, Math.min(tit.height, +(vh - tit.top).toFixed(1))), tradStart: y0, tradSynligGeometrisk: Math.max(0, +(vh - y0).toFixed(1)), streker }; });
  // Faktisk synlig tråd: piksler i vinduet som endrer seg når tråden skjules.
  const med = await sharp(await page.screenshot({ scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  await page.screenshot({ path: path.join(UT, `seksjon2-synlig-${w}x${h}.png`) });
  await page.addStyleTag({ content: '#problem .trad-svg{visibility:hidden!important}' }); await page.waitForTimeout(150);
  const uten = await sharp(await page.screenshot({ scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // Bare radene i seksjon 2 telles: fremdriftsstrekene i heroen beveger seg mellom de to bildene og ville blitt talt med.
  let n = 0, sterk = 0, topp = null, bunn = null, maks = 0; const W = med.info.width;
  for (let i = Math.floor(m.seksjonTopp) * W * 3; i < med.data.length; i += 3) { const d = Math.max(Math.abs(med.data[i] - uten.data[i]), Math.abs(med.data[i + 1] - uten.data[i + 1]), Math.abs(med.data[i + 2] - uten.data[i + 2]));
    if (d > 3) { n++; if (d > 24) sterk++; maks = Math.max(maks, d); const y = Math.floor(i / 3 / W); if (topp === null) topp = y; bunn = y; } }
  m.tradPiksler = { endret: n, tydelig: sterk, sterkesteEndring: maks, fraRad: topp, tilRad: bunn, hoyde: topp === null ? 0 : bunn - topp + 1 };
  console.log(`${w} × ${h} (vindu ${m.vh} px, scrollY ${m.scrollY}): heroen slutter på ${m.heroBunn} · seksjon 2 starter på ${m.seksjonTopp} → ${m.seksjonSynlig} px av seksjon 2 i vinduet`);
  console.log(`   tittelen: topp ${m.tittelTopp}, høyde ${m.tittelHoyde} → ${m.tittelSynlig > 0 ? m.tittelSynlig + ' px synes' : 'synes ikke (' + (m.tittelTopp - m.vh).toFixed(1) + ' px under vinduet)'}`);
  console.log(`   tråden: starter på ${m.tradStart} → ${m.tradSynligGeometrisk > 0 ? m.tradSynligGeometrisk + ' px av streken ligger i vinduet' : 'starter ' + (m.tradStart - m.vh).toFixed(1) + ' px under vinduet'} · faktisk tegnet: ${m.tradPiksler.endret} piksler endres når tråden skjules (${m.tradPiksler.tydelig} tydelig, sterkeste endring ${m.tradPiksler.sterkesteEndring} av 255${m.tradPiksler.hoyde ? ', rad ' + m.tradPiksler.fraRad + '–' + m.tradPiksler.tilRad : ''})`);
  fs.writeFileSync(path.join(UT, `seksjon2-synlig-${w}x${h}.json`), JSON.stringify(m, null, 1));
  await ctx.close();
}
await b.close();
console.log('JS-feil:', feil.length ? feil : 'ingen', '· kall mot prod:', prod, '· bilder i', UT);

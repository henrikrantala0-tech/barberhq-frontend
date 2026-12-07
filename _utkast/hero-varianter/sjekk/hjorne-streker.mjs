// hjorne-streker.mjs — finner strekene i Hjørne-bakgrunnen i heroen (fra 1000 px) og hva hver av dem kommer av.
//   node _utkast/hero-varianter/sjekk/hjorne-streker.mjs <for|etter>      (krever vis-lokalt.mjs på port 4810)
// For 1280 × 800 og 1440 × 900 tas bare bakgrunnen (mobiler, tekst og meny skjult):
//   · et forstørret bilde (2×) av panelområdet → .render-ut/hjorne/TESTDATA-hjorne-<bredde>-<for|etter>.png
//   · en analyse av strekene: HARDE KANTER (lysstyrken hopper langs en lang strekning) og KNEKK (lysstyrken endrer stigning —
//     det er slik trinn i en gradient eller en maske synes, som en svak strek uten hopp).
// Hver strek forklares på to måter: (1) nærmeste kjente linje regnet ut av SVG-ens geometri (panelkantene, stoppene i de fire
// uttoningslagene r9d-venstre/bunn/topp/hoyre, stoppene i CSS-masken), og (2) hvilket lag som må slås av for at streken skal
// forsvinne: masken, uttoningslagene (.toning), lysringene (.kant, r9d-l1–l4) eller kornet (.korn). I «etter» finnes ikke de
// gamle lagene lenger; da rapporteres bare det som er igjen.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(import.meta.dirname, '../../..');
const require = createRequire(path.join(REPO, 'package.json'));
const { chromium } = require('playwright');
const sharp = require('sharp');
const FASE = process.argv[2] === 'etter' ? 'etter' : 'for';
const UT = path.join(REPO, '.render-ut/hjorne'); fs.mkdirSync(UT, { recursive: true });
let prod = 0; const feil = [];
const SKJUL = '.hero-wrap,.nav{visibility:hidden!important}';
const LAG = FASE === 'for' ? { masken: '.bg-hjorne .hjorne{-webkit-mask-image:none!important;mask-image:none!important}', uttoningslagene: '.hjorne .toning{display:none!important}',
  lysringene: '.hjorne .kant{display:none!important}', kornet: '.hjorne .korn{display:none!important}' }
  : { masken: '.hjorne,.hjorne>svg{-webkit-mask-image:none!important;mask-image:none!important}', lysringene: '.hjorne .kant{display:none!important}', kornet: '.hjorne::after{display:none!important}' };
const b = await chromium.launch();
async function side(w, h, dsf, css) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, reducedMotion: 'reduce' }); const page = await ctx.newPage(); page.on('pageerror', e => feil.push(e.message));
  await page.route('**/*', r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); } return r.continue(); });
  await page.goto('http://127.0.0.1:4810/_utkast/hero-varianter/?ren=1&inn=0', { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: SKJUL + (css || '') }); await page.waitForTimeout(250);
  const heroH = await page.evaluate(() => Math.round(document.getElementById('top').getBoundingClientRect().height));
  return { ctx, page, heroH };
}
async function graa(page, w, heroH) { const { data } = await sharp(await page.screenshot({ clip: { x: 0, y: 0, width: w, height: heroH } })).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true }); return data; }
// Mål i ett bilde: styrken til en hard kant (snittet av hoppet langs strekningen) og til en knekk (andrederiverte av båndprofilen).
function maaler(d, W, H) {
  const G = (x, y) => d[y * W + x];
  const profilX = (y0, y1) => { const p = new Float64Array(W); for (let x = 0; x < W; x++) { let s = 0; for (let y = y0; y < y1; y++) s += G(x, y); p[x] = s / (y1 - y0); } return p; };
  const profilY = (x0, x1) => { const p = new Float64Array(H); for (let y = 0; y < H; y++) { let s = 0; for (let x = x0; x < x1; x++) s += G(x, y); p[y] = s / (x1 - x0); } return p; };
  return { G, pX: profilX(Math.round(H * .03), Math.round(H * .16)), pY: profilY(Math.round(W * .9), Math.round(W * .985)),
    hoppV: (x, y0, y1) => { let s = 0; for (let y = y0; y <= y1; y++) s += Math.abs(G(x + 1, y) - G(x - 1, y)); return s / (y1 - y0 + 1); },
    hoppH: (y, x0, x1) => { let s = 0; for (let x = x0; x <= x1; x++) s += Math.abs(G(x, y + 1) - G(x, y - 1)); return s / (x1 - x0 + 1); } };
}
const d2 = (p, i, n = 4) => i - n < 0 || i + n >= p.length ? 0 : p[i + n] - 2 * p[i] + p[i - n];
function finn(d, W, H) {
  const m = maaler(d, W, H), ut = [];
  const grupper = (liste) => { const g = []; for (const e of liste) { const s = g[g.length - 1]; if (s && e.p - s.til <= 2) { s.til = e.p; if (e.n > s.n) Object.assign(s, e, { fra: s.fra, til: e.p }); } else g.push({ ...e, fra: e.p, til: e.p }); } return g; };
  const v = [], h = [];
  for (let x = 1; x < W - 1; x++) { let n = 0, y0 = H, y1 = 0; for (let y = 0; y < H; y++) if (Math.abs(m.G(x + 1, y) - m.G(x - 1, y)) >= 3) { n++; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (n >= 40) v.push({ p: x, n, a: y0, b: y1 }); }
  for (let y = 1; y < H - 1; y++) { let n = 0, x0 = W, x1 = 0; for (let x = 0; x < W; x++) if (Math.abs(m.G(x, y + 1) - m.G(x, y - 1)) >= 3) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); } if (n >= 60) h.push({ p: y, n, a: x0, b: x1 }); }
  for (const g of grupper(v)) ut.push({ type: 'hard kant', retning: 'loddrett', pos: g.p, lengde: g.n, fra: g.a, til: g.b, styrke: +m.hoppV(g.p, g.a, g.b).toFixed(1) });
  for (const g of grupper(h)) ut.push({ type: 'hard kant', retning: 'vannrett', pos: g.p, lengde: g.n, fra: g.a, til: g.b, styrke: +m.hoppH(g.p, g.a, g.b).toFixed(1) });
  const naerHard = (retning, p) => ut.some(l => l.type === 'hard kant' && l.retning === retning && Math.abs(l.pos - p) <= 6);
  for (const [retning, p] of [['loddrett', m.pX], ['vannrett', m.pY]]) for (let i = 6; i < p.length - 6; i++) { const s = Math.abs(d2(p, i));
    if (s >= .9 && s >= Math.abs(d2(p, i - 1)) && s > Math.abs(d2(p, i + 1)) && !naerHard(retning, i)) ut.push({ type: 'knekk', retning, pos: i, styrke: +s.toFixed(2) }); }
  return ut;
}
function styrkeI(d, W, H, l) { const m = maaler(d, W, H); return l.type === 'knekk' ? Math.abs(d2(l.retning === 'loddrett' ? m.pX : m.pY, l.pos)) : l.retning === 'loddrett' ? m.hoppV(l.pos, l.fra, l.til) : m.hoppH(l.pos, l.fra, l.til); }
// Kjente linjer, regnet ut av SVG-en (viewBox 2560 × 1440, preserveAspectRatio xMaxYMin slice) og CSS-masken slik den sto før.
function kjente(W, heroH) {
  const s = Math.max(W / 2560, heroH / 1440), X = x => W - (2560 - x) * s, Y = y => y * s, ut = [];
  [[2185.6, 2344, 374.4, 216], [1962.4, 2120.8, 597.6, 439.2], [1739.2, 1897.6, 820.8, 662.4], [1516, 1674.4, 1044, 885.6]].forEach(([xu, xi, yu, yi], i) => {
    ut.push({ retning: 'loddrett', pos: X(xu), navn: `panel-${i + 1} ytterkant` }, { retning: 'loddrett', pos: X(xi), navn: `panel-${i + 1} innerkant` }, { retning: 'vannrett', pos: Y(yu), navn: `panel-${i + 1} ytterkant` }, { retning: 'vannrett', pos: Y(yi), navn: `panel-${i + 1} innerkant` }); });
  for (let k = 0; k <= 8; k++) { ut.push({ retning: 'loddrett', pos: X(2272 - 1152 * k / 8), navn: `stopp ${k} av 8 i r9d-venstre` }, { retning: 'vannrett', pos: Y(288 + 1152 * k / 8), navn: `stopp ${k} av 8 i r9d-bunn` }); }
  for (let k = 0; k <= 4; k++) { ut.push({ retning: 'vannrett', pos: Y(72 * k), navn: `stopp ${k} av 4 i r9d-topp` }, { retning: 'loddrett', pos: X(2560 - 72 * k), navn: `stopp ${k} av 4 i r9d-hoyre` }); }
  if (FASE === 'for') { [34, 42, 50, 59, 66].forEach(p => ut.push({ retning: 'vannrett', pos: heroH * p / 100, navn: `stopp ved ${p} % i CSS-masken (nedover)` })); [22, 29, 36, 44, 50].forEach(p => ut.push({ retning: 'loddrett', pos: W * (1 - p / 100), navn: `stopp ved ${p} % i CSS-masken (mot venstre)` })); }
  return ut;
}
const rapport = {};
for (const [w, h] of [[1280, 800], [1440, 900]]) {
  // Forstørret bilde av panelområdet: høyre 56 % av bredden, øverste 80 % av heroen, i dobbel oppløsning.
  { const { ctx, page, heroH } = await side(w, h, 2); await page.screenshot({ path: path.join(UT, `TESTDATA-hjorne-${w}-${FASE}.png`), clip: { x: Math.round(w * .44), y: 0, width: Math.round(w * .56), height: Math.round(heroH * .8) } }); await ctx.close(); }
  const { ctx, page, heroH } = await side(w, h, 1); const alt = await graa(page, w, heroH); await ctx.close();
  const uten = {}; for (const [navn, css] of Object.entries(LAG)) { const s = await side(w, h, 1, css); uten[navn] = await graa(s.page, w, heroH); await s.ctx.close(); }
  const K = kjente(w, heroH), linjer = finn(alt, w, heroH).map(l => {
    const naer = K.filter(k => k.retning === l.retning).map(k => ({ navn: k.navn, avstand: Math.abs(k.pos - l.pos) })).sort((a, b) => a.avstand - b.avstand)[0];
    const forsvinner = Object.keys(uten).filter(n => styrkeI(uten[n], w, heroH, l) < l.styrke * .45);
    return { ...l, andel: Math.round(l.pos / (l.retning === 'loddrett' ? w : heroH) * 100) + ' %', naermest: naer && naer.avstand <= 4 ? naer.navn : null, forsvinnerUten: forsvinner };
  });
  rapport[w + '×' + h] = { heroH, linjer };
  console.log(`\n${w} × ${h} (hero ${heroH} px) — ${linjer.length} streker`);
  for (const l of linjer.sort((a, b) => (a.retning > b.retning ? 1 : a.retning < b.retning ? -1 : a.pos - b.pos)))
    console.log('  ' + l.retning.padEnd(9), l.type.padEnd(9), (l.retning === 'loddrett' ? 'x ' : 'y ') + String(l.pos).padStart(4), ('(' + l.andel + ')').padEnd(7), 'styrke', String(l.styrke).padStart(5), l.lengde ? 'lengde ' + String(l.lengde).padStart(4) : ''.padEnd(11),
      '·', l.naermest || 'ingen kjent linje innen 4 px', l.forsvinnerUten.length ? '· forsvinner uten ' + l.forsvinnerUten.join(' / ') : '');
}
await b.close();
fs.writeFileSync(path.join(UT, `hjorne-streker-${FASE}.json`), JSON.stringify({ rapport, feil, prod }, null, 1));
console.log('\nJS-feil:', feil.length ? feil : 'ingen', '· kall mot prod:', prod, '· bilder i', UT);
if (feil.length || prod) process.exit(1);

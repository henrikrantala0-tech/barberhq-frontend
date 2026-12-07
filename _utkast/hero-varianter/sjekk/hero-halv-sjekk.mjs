// Engangsskript: mobil «halv mobil» (standard) og «hel mobil» (bryter) — 390×660 / 390×844 / 430×932, skjermbilder + kontroller.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = 'C:/Users/henri/Desktop/barberhq-frontend';
const require = createRequire(REPO + '/package.json');
const { chromium } = require('playwright');
const UT = REPO + '/.render-ut/hero-halv';
fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.css':'text/css', '.js':'text/javascript' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(REPO, p);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
const BASE = `http://localhost:${srv.address().port}/_utkast/hero-varianter/`;
const b = await chromium.launch();
const sjekk = []; const S = (n, ok, d = '') => sjekk.push({ n, ok: !!ok, d });
let ute = 0;
async function ny(w, h, qs, opt = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 800, hasTouch: w < 800, ...opt });
  const page = await ctx.newPage(); const feil = []; page.on('pageerror', e => feil.push(e.message));
  await page.route('**/*', r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { ute++; return r.abort(); } return r.continue(); });
  await page.goto(BASE + '?ren=1&' + qs, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.querySelectorAll('img')].every(i => i.complete)); await page.waitForTimeout(500);
  return { ctx, page, feil };
}
const M = () => { const r = s => document.querySelector(s).getBoundingClientRect(), ph = document.getElementById('mobilEn'), pr = ph.getBoundingClientRect(), st = document.getElementById('streker'), sr = st.getBoundingClientRect(), hero = r('#top');
  return { vh: innerHeight, hero: { t: Math.round(hero.top), b: Math.round(hero.bottom), h: Math.round(hero.height) }, ph: { t: Math.round(pr.top), b: Math.round(pr.bottom), w: Math.round(pr.width), h: ph.offsetHeight },
    h1: Math.round(r('.hero h1').top), cta: Math.round(r('#heroCta').bottom), note: Math.round(r('.hero-note').bottom),
    st: { t: Math.round(sr.top), b: Math.round(sr.bottom), pos: getComputedStyle(st).position, bg: /linear-gradient/.test(getComputedStyle(st).backgroundImage) },
    over: document.documentElement.scrollWidth - innerWidth, aktiv: window.bhqHero.tilstand().aktiv, spor: window.bhqHero.spor() }; };

for (const mobil of ['halv', 'hel']) for (const [w, h] of [[390, 660], [390, 844], [430, 932]]) {
  const { ctx, page, feil } = await ny(w, h, `mobil=${mobil}`); const t = `${mobil} mobil ${w}×${h}`;
  await page.evaluate(() => window.bhqHero.vis(0)); await page.waitForTimeout(300);
  const m = await page.evaluate(M), synlig = Math.min(m.hero.b, m.vh) - m.ph.t;
  S(`${t}: mobilen 72 % av bredden`, Math.abs(m.ph.w - Math.round(w * .72)) <= 2, `${m.ph.w} px`);
  if (mobil === 'halv') {
    const maks = Math.round(m.ph.t - m.hero.t + m.ph.h * .65);
    S(`${t}: heroen er én skjermhøyde, eller stopper før 65 % av mobilen vises`, Math.abs(m.hero.h - Math.min(m.vh, maks)) <= 2 && m.hero.b <= m.vh + 1, `hero ${m.hero.h} px, skjerm ${m.vh}, grense ${maks}${m.hero.h < m.vh - 2 ? ' → stopper før' : ''}`);
    S(`${t}: overskrift, knapp, toppen av mobilen og strekene synes samtidig uten scrolling`, m.h1 >= 0 && m.cta <= m.vh && m.ph.t < m.vh && m.st.b <= m.vh + 1 && m.st.t >= 0, JSON.stringify({ h1: m.h1, cta: m.cta, mobilTopp: m.ph.t, streker: m.st }));
    S(`${t}: synlig del av mobilen (≥ 270 px på 390 × 660, ≤ 65 %)`, (w !== 390 || h !== 660 || synlig >= 268) && synlig <= m.ph.h * .65 + 2, `${synlig} px av ${m.ph.h} (${Math.round(synlig / m.ph.h * 100)} %)`);
    S(`${t}: mobilen kuttes av bunnen av heroen`, m.ph.b > m.hero.b, `mobilen slutter ${m.ph.b}, heroen ${m.hero.b}`);
    S(`${t}: strekene fast nederst i heroen på mørk toning (ikke sticky)`, m.st.pos === 'absolute' && Math.abs(m.st.b - m.hero.b) <= 1 && m.st.bg, JSON.stringify(m.st));
  } else {
    S(`${t}: hele mobilen kan scrolles frem (ikke kuttet), strekene sticky`, m.hero.b >= m.ph.b && m.st.pos === 'sticky', `mobil ${m.ph.t}–${m.ph.b}, hero til ${m.hero.b}`);
  }
  S(`${t}: ingen sideveis scroll / JS-feil`, m.over === 0 && !feil.length, feil.join('; '));
  await page.screenshot({ path: `${UT}/${mobil}-${w}x${h}.png` });
  await ctx.close();
}
// Bytte i halv mobil: automatisk, sveip, trykk
{
  const { ctx, page, feil } = await ny(390, 844, 'mobil=halv');
  const a = await page.evaluate(M); await page.waitForTimeout(3800); const c = await page.evaluate(M);
  S('Halv: automatisk bytte hvert 3. sekund, glir sideveis', a.aktiv === 'booking' && c.aktiv === 'kalender' && c.spor.idx === 2, JSON.stringify([a.aktiv, c.aktiv, c.spor]));
  const dra = dx => page.evaluate(dx => { const v = document.querySelector('#mobilEn .vindu'), r = v.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 80;
    const ev = (t, X) => v.dispatchEvent(new PointerEvent(t, { pointerType: 'touch', pointerId: 5, clientX: X, clientY: y, bubbles: true })); ev('pointerdown', x); for (let i = 1; i <= 5; i++) ev('pointermove', x + dx * i / 5); ev('pointerup', x + dx); }, dx);
  await dra(-130); await page.waitForTimeout(600); const d = await page.evaluate(M);
  S('Halv: sveip mot venstre → neste skjerm', d.aktiv === 'oversikt' && d.spor.idx === 3, JSON.stringify([d.aktiv, d.spor]));
  await page.click('.strek[data-i="0"]'); await page.waitForTimeout(600); const e = await page.evaluate(M);
  S('Halv: trykk på streken «Bookingsiden» bytter dit (strekene kan trykkes oppå mobilen)', e.aktiv === 'booking', e.aktiv);
  S('Halv: ingen JS-feil', !feil.length, feil.join('; ')); await ctx.close();
}
// PC og nettbrett urørt
for (const [w, h] of [[820, 1180], [1080, 820], [1440, 900]]) {
  const { ctx, page } = await ny(w, h, 'inn=0'); const m = await page.evaluate(() => ({ mobil: getComputedStyle(document.getElementById('mobilEn')).display, synlige: [...document.querySelectorAll('#scene .ph')].filter(p => +getComputedStyle(p).opacity > .5).length, streker: getComputedStyle(document.getElementById('streker')).position, maks: document.getElementById('top').style.getPropertyValue('--hero-maks') }));
  S(`${w}: urørt — tre mobiler, strekene i flyten, ingen høydegrense`, m.mobil === 'none' && m.synlige === 3 && m.streker === 'relative' && !m.maks, JSON.stringify(m)); await ctx.close(); }
await b.close(); srv.close();
S('ingen kall mot prod/api', ute === 0, ute);
for (const s of sjekk) console.log(s.ok ? 'ok  ' : 'FEIL', s.n, s.d ? '— ' + s.d : '');
const kort = (f, t) => `<figure style="width:240px"><figcaption>${t}</figcaption><img src="${f}" loading="lazy"></figure>`;
const rad = mobil => `<div class="rad">${[[390, 660], [390, 844], [430, 932]].map(([w, h]) => kort(`${mobil}-${w}x${h}.png`, `${w} × ${h}`)).join('')}</div>`;
fs.writeFileSync(`${UT}/index.html`, `<!doctype html><meta charset="utf-8"><title>Hero – halv eller hel mobil</title>
<style>body{margin:0;background:#18181b;color:#e4e4e7;font:14px/1.5 Inter,system-ui,sans-serif;padding:24px}h1{font-size:20px;margin:0 0 4px}p{color:#a1a1aa;margin:0 0 20px}
h2{font-size:16px;margin:28px 0 12px}.rad{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}figure{margin:0}figcaption{font-weight:600;margin-bottom:6px}
img{width:100%;display:block;border:1px solid #333;border-radius:8px}a{color:#e4e4e7}</style>
<h1>Hero C — mobil: halv eller hel (05.12.2026)</h1><p>Ved lasting, uten scrolling. Mobilen er 72 % av bredden. TESTDATA i skjermene, testbakgrunn: panelene.
Levende: <a href="/_utkast/hero-varianter/?mobil=halv">halv mobil</a> · <a href="/_utkast/hero-varianter/?mobil=hel">hel mobil</a>.</p>
<h2>Halv mobil (standard) — heroen er én skjermhøyde, høyst ca. 65 % av mobilen synes</h2>${rad('halv')}
<h2>Hel mobil (til sammenligning)</h2>${rad('hel')}`);
console.log('samleside:', UT + '/index.html');

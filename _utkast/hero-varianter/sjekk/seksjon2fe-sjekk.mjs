// Engangsskript: seksjon 2 «før og etter» — sekvensen, sluttbildet (390×660 / 390×844 / 1440), spill på nytt, redusert bevegelse.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = 'C:/Users/henri/Desktop/barberhq-frontend';
const require = createRequire(REPO + '/package.json');
const { chromium } = require('playwright');
const UT = REPO + '/.render-ut/seksjon2-foer-etter';
fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.css':'text/css', '.js':'text/javascript' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(REPO, p);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
const BASE = `http://localhost:${srv.address().port}/_utkast/hero-varianter/`;
const b = await chromium.launch();
const sjekk = []; const S = (n, ok, d = '') => sjekk.push({ n, ok: !!ok, d });
let ute = 0;
async function ny(w, h, opt = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 800, hasTouch: w < 800, ...opt });
  const page = await ctx.newPage(); const feil = []; page.on('pageerror', e => feil.push(e.message));
  await page.route('**/*', r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { ute++; return r.abort(); } return r.continue(); });
  await page.goto(BASE + '?ren=1&inn=0', { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  return { ctx, page, feil };
}
const LOGG = () => new Promise(res => { const sek = document.getElementById('problem'), f = [...sek.querySelectorAll('.foer-trad .boble')], e = [...sek.querySelectorAll('.e-anim')], t0 = performance.now(), ut = { foer: [], etter: [], dempet: null };
  (function los() { const t = Math.round(performance.now() - t0);
    f.forEach((x, i) => { if (ut.foer[i] == null && +getComputedStyle(x).opacity > .9) ut.foer[i] = t; });
    e.forEach((x, i) => { if (ut.etter[i] == null && +getComputedStyle(x).opacity > .9) ut.etter[i] = t; });
    if (ut.dempet == null && sek.classList.contains('dempet')) ut.dempet = t;
    if ((ut.etter.filter(x => x != null).length === e.length) || t > 5000) res(ut); else requestAnimationFrame(los); })(); });
const SLUTT = () => { const sek = document.getElementById('problem'), r = sek.getBoundingClientRect(), f = sek.querySelector('.foer-trad').getBoundingClientRect(), e = sek.querySelector('.etter-trad').getBoundingClientRect(), p = sek.querySelector('.fe-pil');
  const fb = sek.querySelector('.foer-trad .boble'), cs = getComputedStyle(fb);
  return { h: Math.round(r.height), foer: { t: Math.round(f.top), b: Math.round(f.bottom), l: Math.round(f.left), r: Math.round(f.right), op: getComputedStyle(sek.querySelector('.foer-trad')).opacity },
    etter: { t: Math.round(e.top), l: Math.round(e.left) }, pil: getComputedStyle(p).display !== 'none' ? Math.round(p.getBoundingClientRect().left) : null,
    foerBoble: { bg: cs.backgroundColor, fs: cs.fontSize }, sub: getComputedStyle(sek.querySelector('.s2-sub')).display !== 'none' && !sek.querySelector('.s2-sub').hidden,
    tekst: [...sek.querySelectorAll('.foer-trad .boble')].map(x => x.textContent).join(' | '), etterTekst: sek.querySelector('.etter-trad').innerText.replace(/\s+/g, ' ').trim(),
    alleSynlige: [...sek.querySelectorAll('.f-anim,.e-anim')].every(x => +getComputedStyle(x).opacity > .9), over: document.documentElement.scrollWidth - innerWidth }; };

for (const [w, h] of [[390, 660], [390, 844], [1440, 900]]) {
  const { ctx, page, feil } = await ny(w, h); const t = `${w}×${h}`;
  await page.evaluate(() => { const s = document.getElementById('problem'); scrollTo(0, s.getBoundingClientRect().top + scrollY - 70); });
  const l = await page.evaluate(LOGG);
  const ok = l.foer.length === 4 && l.foer.every((x, i) => x != null && (i === 0 || x > l.foer[i - 1])) && l.foer[3] < 2000 && l.dempet >= 1900 && l.dempet <= 2300 && l.etter.every(x => x > l.dempet);
  S(`${t}: før-tråden spilles (4 bobler, ca. 2 s), så dempes den, så kommer «etter»`, ok, JSON.stringify(l));
  await page.waitForTimeout(800);
  const m = await page.evaluate(SLUTT);
  S(`${t}: teksten`, m.tekst === 'Når har du ledig? | Når kan du? | Fredag? | Fullt. Lørdag?' && m.etterTekst === 'trybarberhq.com/grand-barber Timen er bekreftet Lagt i kalenderen', m.tekst + ' // ' + m.etterTekst);
  S(`${t}: sluttbildet — «før» grå og dempet, «etter» tydelig`, m.alleSynlige && m.foerBoble.bg === 'rgb(27, 27, 30)' && m.foer.op === '0.75', JSON.stringify({ boble: m.foerBoble, op: m.foer.op }));
  if (w < 700) {
    S(`${t}: mobil — «før» lite øverst, «etter» under`, m.etter.t >= m.foer.b && m.foerBoble.fs === '12.5px' && m.pil === null, JSON.stringify({ foer: m.foer, etter: m.etter, fs: m.foerBoble.fs }));
    S(`${t}: høyde i sluttbildet maks ca. 420 px`, m.h <= 420, `${m.h} px${m.sub ? '' : ' (linja under overskriften er tatt ut på mobil)'}`);
  } else S(`${t}: PC — «før» til venstre, pil, «etter» til høyre`, m.pil !== null && m.foer.r <= m.pil && m.pil < m.etter.l, JSON.stringify({ foer: m.foer, pil: m.pil, etter: m.etter }));
  const enLinje = await page.evaluate(() => { const b = document.querySelector('#problem .etter-trad .boble.lenke'); return b.getBoundingClientRect().height < 50; });
  S(`${t}: lenka står på én linje`, enLinje);
  S(`${t}: ingen sideveis scroll / JS-feil`, m.over === 0 && !feil.length, feil.join('; '));
  const r = await page.evaluate(() => { const s = document.getElementById('problem').getBoundingClientRect(); return { y: s.top + scrollY, h: s.height }; });
  await page.screenshot({ path: `${UT}/slutt-${w}x${h}.png`, clip: { x: 0, y: Math.max(0, r.y - 30), width: w, height: Math.min(r.h + 60, 1400) }, fullPage: true });
  if (w === 390 && h === 844) {
    // Spill på nytt (bryteren i utkastet)
    await page.evaluate(() => { const v = document.querySelector('.velger'); document.documentElement.classList.remove('ren'); });
    await page.click('.velger [data-spill]'); await page.waitForTimeout(60);
    const straks = await page.evaluate(() => [...document.querySelectorAll('#problem .e-anim')].map(x => getComputedStyle(x).opacity));
    const l2 = await page.evaluate(LOGG);
    S('Bryteren «Spill S2 på nytt» spiller animasjonen igjen', straks.every(o => +o < .5) && l2.dempet != null && l2.etter.every(x => x != null), JSON.stringify({ straks, l2 }));
    // Én gang: scroll bort og tilbake → spilles ikke av seg selv igjen
    await page.waitForTimeout(600); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); await page.evaluate(() => scrollTo(0, document.getElementById('problem').offsetTop - 70)); await page.waitForTimeout(150);
    S('Animasjonen spilles bare én gang av seg selv', await page.evaluate(() => [...document.querySelectorAll('#problem .f-anim,#problem .e-anim')].every(x => +getComputedStyle(x).opacity > .9)));
  }
  await ctx.close();
}
{ const { ctx, page } = await ny(390, 844, { reducedMotion: 'reduce' }); const m = await page.evaluate(SLUTT);
  S('Redusert bevegelse: sluttbildet uten animasjon', m.alleSynlige && m.foerBoble.bg === 'rgb(27, 27, 30)' && !(await page.evaluate(() => document.getElementById('problem').classList.contains('klar'))), JSON.stringify(m.foerBoble)); await ctx.close(); }
await b.close(); srv.close();
S('ingen kall mot prod/api', ute === 0, ute);
for (const s of sjekk) console.log(s.ok ? 'ok  ' : 'FEIL', s.n, s.d ? '— ' + s.d : '');
const kort = (f, t, w) => `<figure style="width:${w}"><figcaption>${t}</figcaption><img src="${f}" loading="lazy"></figure>`;
fs.writeFileSync(`${UT}/index.html`, `<!doctype html><meta charset="utf-8"><title>Seksjon 2 – før og etter</title>
<style>body{margin:0;background:#18181b;color:#e4e4e7;font:14px/1.5 Inter,system-ui,sans-serif;padding:24px}h1{font-size:20px;margin:0 0 4px}p{color:#a1a1aa;margin:0 0 20px}
.rad{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}figure{margin:0}figcaption{font-weight:600;margin-bottom:6px}img{width:100%;display:block;border:1px solid #333;border-radius:8px}a{color:#e4e4e7}</style>
<h1>Seksjon 2 «Problemet» — før og etter (05.12.2026)</h1><p>Sluttbildet etter animasjonen. Levende (med «Spill S2 på nytt» i bryteren): <a href="/_utkast/hero-varianter/#problem">seksjon 2</a>.</p>
<div class="rad">${kort('slutt-390x660.png', '390 × 660', '300px')}${kort('slutt-390x844.png', '390 × 844', '300px')}${kort('slutt-1440x900.png', '1440', 'min(100%,900px)')}</div>`);
console.log('samleside:', UT + '/index.html');

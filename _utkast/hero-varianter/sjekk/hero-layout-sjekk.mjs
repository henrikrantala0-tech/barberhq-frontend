// Engangsskript: formasjon og layout (390 / 820 / 1080 / 1440 × testbakgrunnene) — skjermbilder + kontroller.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = 'C:/Users/henri/Desktop/barberhq-frontend';
const require = createRequire(REPO + '/package.json');
const { chromium } = require('playwright');
const UT = REPO + '/.render-ut/hero-layout';
fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.css':'text/css', '.js':'text/javascript' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(REPO, p);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
const BASE = `http://localhost:${srv.address().port}/_utkast/hero-varianter/`;
const b = await chromium.launch();
const sjekk = []; const S = (n, ok, d = '') => sjekk.push({ n, ok: !!ok, d });
let ute = 0;
async function ny(bredde, hoyde, qs, opt = {}, vent = 1700) {
  const ctx = await b.newContext({ viewport: { width: bredde, height: hoyde }, deviceScaleFactor: 2, isMobile: bredde < 800, hasTouch: bredde < 800, ...opt });
  const page = await ctx.newPage(); const feil = []; page.on('pageerror', e => feil.push(e.message));
  await page.route('**/*', r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { ute++; return r.abort(); } return r.continue(); });
  await page.goto(BASE + '?ren=1&' + qs, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.querySelectorAll('.ph img')].every(i => i.complete)); await page.waitForTimeout(vent);
  return { ctx, page, feil };
}
const MAAL = () => {
  const r = s => document.querySelector(s).getBoundingClientRect(), hero = r('#top'), nav = document.getElementById('nav'), motiv = r('.motiv');
  const tekst = ['.hero h1', '.hero-sub', '#heroCta', '.hero-note'].map(r), tk = r('.hero-tekst');
  const ph = [...document.querySelectorAll('#scene .ph')].map(p => ({ pl: p.dataset.plass, r: p.getBoundingClientRect(), s: p.querySelector('.skjerm').getBoundingClientRect(), o: +getComputedStyle(p).opacity }));
  const syn = ph.filter(p => p.o > .5), m = ph.find(p => p.pl === 'm');
  const st = document.getElementById('streker'), sr = st.getBoundingClientRect();
  const strekTreff = [...document.querySelectorAll('.strek')].every(s => { const q = s.getBoundingClientRect(), e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return e && (e === s || s.contains(e)); });
  const kort = [...document.querySelectorAll('.kort')].map(k => getComputedStyle(k).display !== 'none');
  return { vw: innerWidth, over: document.documentElement.scrollWidth - innerWidth, navBg: getComputedStyle(nav).backgroundColor, heroTopp: Math.round(hero.top), heroBunn: Math.round(hero.bottom),
    motiv: { t: Math.round(motiv.top), l: Math.round(motiv.left) }, tekstBunn: Math.round(Math.max(...tekst.map(x => x.bottom))), tekstHoyre: Math.round(Math.max(...tekst.map(x => x.right))), tkHoyre: Math.round(tk.right), tkBunn: Math.round(tk.bottom),
    syn: syn.length, gruppe: [Math.round(Math.min(...syn.map(p => p.r.left))), Math.round(Math.max(...syn.map(p => p.r.right)))],
    m: { b: Math.round(m.r.width), l: Math.round(m.r.left), r: Math.round(m.r.right), t: Math.round(m.r.top), bunn: Math.round(m.r.bottom) },
    bak: ph.filter(p => p.pl !== 'm').map(p => ({ pl: p.pl, l: Math.round(p.r.left), r: Math.round(p.r.right) })),
    skjermBunn: Math.round(Math.max(...syn.map(p => p.s.bottom))), streker: { t: Math.round(sr.top), b: Math.round(sr.bottom), bg: getComputedStyle(st).backgroundColor }, strekTreff, kort,
    tilstand: window.bhqHero.tilstand() };
};
const klipp = async (page, fil, w) => { const hb = await page.$('#top'); const bb = await hb.boundingBox(); await page.screenshot({ path: `${UT}/${fil}`, clip: { x: 0, y: 0, width: w, height: bb.y + bb.height }, fullPage: true }); };

for (const [w, h] of [[390, 844], [820, 1180], [1080, 820], [1440, 900]]) for (const bg of ['paneler', 'lineup']) for (const mob of (w === 390 ? ['en', 'glimt'] : ['en'])) {
  const { ctx, page, feil } = await ny(w, h, `bg=${bg}&mob=${mob}`);
  const m = await page.evaluate(MAAL), t = `${w} ${bg}${w === 390 ? ' ' + mob : ''}`;
  S(`${t}: menylinja gjennomsiktig over heroen, flaten går helt opp`, /rgba\(0, 0, 0, 0\)|transparent/.test(m.navBg) && m.heroTopp <= 0, `${m.navBg} · hero topp ${m.heroTopp}`);
  if (w < 1000) S(`${t}: motivet starter under småteksten`, m.motiv.t >= m.tekstBunn, `motiv ${m.motiv.t}, tekst slutter ${m.tekstBunn}`);
  else S(`${t}: motivet holder seg unna tekstkolonnen`, m.motiv.l >= m.tekstHoyre, `motiv fra x=${m.motiv.l}, teksten slutter x=${m.tekstHoyre}`);
  S(`${t}: fremdriftsstrekene ligger ikke oppå skjerminnholdet`, w < 700 ? m.strekTreff && m.streker.bg === 'rgb(10, 10, 10)' && m.streker.b <= m.heroBunn + 1 : m.streker.t >= m.skjermBunn - 1 && m.strekTreff, JSON.stringify({ streker: m.streker, skjermBunn: m.skjermBunn, treff: m.strekTreff }));
  if (w === 390 && mob === 'en') {
    S(`${t}: én mobil, 60–65 % av bredden, midtstilt, kuttet av bunnen`, m.syn === 1 && m.m.b >= 234 && m.m.b <= 254 && Math.abs((m.m.l + m.m.r) / 2 - 195) < 2 && m.m.bunn > m.streker.t, `fremste ${m.m.b} px, bunn ${m.m.bunn}, strekflaten fra ${m.streker.t}`);
  }
  if (w === 390 && mob === 'glimt') {
    const pv = m.m.l - Math.min(...m.bak.map(x => x.l)), ph = Math.max(...m.bak.map(x => x.r)) - m.m.r;
    S(`${t}: de bakre stikker så vidt frem, 10–15 % av bredden på hver side`, pv >= 39 && pv <= 59 && ph >= 39 && ph <= 59 && m.gruppe[0] >= 0 && m.gruppe[1] <= 390, `venstre ${pv} px (${(pv / 3.9).toFixed(1)} %), høyre ${ph} px (${(ph / 3.9).toFixed(1)} %)`);
  }
  if (w >= 700) S(`${t}: tre mobiler innenfor skjermen, ikke over teksten`, m.syn === 3 && m.gruppe[0] >= 0 && m.gruppe[1] <= w && (w >= 1000 ? m.gruppe[0] >= m.tkHoyre - 2 : m.m.t >= m.tkBunn), `gruppa ${m.gruppe.join('–')}, fremste ${m.m.b} px`);
  S(`${t}: kortene er av som standard`, m.kort.every(x => !x));
  const etik = await page.evaluate(() => [...document.querySelectorAll('.strek')].map(e => e.scrollWidth <= e.clientWidth + 1));
  S(`${t}: etikettene under strekene får plass`, etik.every(Boolean), JSON.stringify(etik));
  S(`${t}: ingen sideveis scroll / JS-feil`, m.over === 0 && !feil.length, feil.join('; '));
  await klipp(page, `${w}-${bg}${w === 390 ? '-' + mob : ''}.png`, w);
  if (bg === 'paneler' && mob === 'en' && (w === 390 || w === 1440)) {
    await page.evaluate(() => scrollTo(0, 300)); await page.waitForTimeout(400);
    S(`${t}: menylinja får mørk flate når man har scrollet`, !/rgba\(0, 0, 0, 0\)/.test(await page.evaluate(() => getComputedStyle(document.getElementById('nav')).backgroundColor)));
    await page.screenshot({ path: `${UT}/${w}-scrollet.png` });
  }
  await ctx.close();
}
// iPhone-flaten
{ const { ctx, page } = await ny(390, 660, 'bg=paneler&mob=en'); const synes = await page.evaluate(() => Math.round(innerHeight - document.querySelector('#scene .ph[data-plass="m"]').getBoundingClientRect().top));
  S('390 × 660: toppen av mobilen synes uten scrolling', synes >= 40, `${synes} px synes`); await page.screenshot({ path: `${UT}/390x660.png` }); await ctx.close(); }
// Kortene med bryteren
{ const { ctx, page } = await ny(390, 844, 'bg=paneler&mob=en&kort=1'); S('Kort på (bryter): kortene vises i én mobil', (await page.evaluate(MAAL)).kort.every(x => x)); await klipp(page, '390-kort.png', 390); await ctx.close(); }
// Bredder: 700–999 og 1000–1440
for (const [fra, til] of [[700, 999], [1000, 1440]]) {
  const { ctx, page } = await ny(fra, 900, 'bg=paneler'); const brudd = []; let min = 999;
  for (let w = fra; w <= til; w += 20) { await page.setViewportSize({ width: w, height: 900 }); await page.evaluate(() => window.bhqHero.vis(0)); await page.waitForTimeout(700);
    const m = await page.evaluate(MAAL); min = Math.min(min, m.m.b);
    if (m.over || m.syn !== 3 || m.gruppe[0] < 0 || m.gruppe[1] > w || (w >= 1000 ? m.gruppe[0] < m.tkHoyre - 2 || m.motiv.l < m.tekstHoyre : m.m.t < m.tkBunn || m.motiv.t < m.tekstBunn) || m.streker.t < m.skjermBunn - 1)
      brudd.push(`${w}: gruppa ${m.gruppe.join('–')} motiv ${JSON.stringify(m.motiv)}`); }
  S(`${fra}–${til} px (hvert 20.): tre mobiler innenfor, ikke over teksten, motivet unna teksten, strekene under`, !brudd.length, brudd.slice(0, 4).join('; ') + ` · minste fremste mobil ${min} px`); await ctx.close();
}
// Inngang på PC
{ const { ctx, page } = await ny(1440, 900, 'bg=paneler&inn=1', {}, 0);
  await page.waitForTimeout(150); const a = await page.evaluate(() => { const r = [...document.querySelectorAll('#scene .ph')].map(p => Math.round(p.getBoundingClientRect().left)); return { samlet: window.bhqHero.tilstand().samlet, spenn: Math.max(...r) - Math.min(...r) }; });
  await page.screenshot({ path: `${UT}/1440-inngang-start.png` });
  await page.waitForTimeout(1500); const c = await page.evaluate(() => { const r = [...document.querySelectorAll('#scene .ph')].map(p => Math.round(p.getBoundingClientRect().left)); return { samlet: window.bhqHero.tilstand().samlet, spenn: Math.max(...r) - Math.min(...r), aktiv: window.bhqHero.tilstand().aktiv }; });
  S('PC: inngang — samlet som én ved lasting, vifter ut til tre (ca. 0,8 s)', a.spenn < 30 && !c.samlet && c.spenn > 250 && c.aktiv === 'booking', JSON.stringify([a, c]));
  await page.screenshot({ path: `${UT}/1440-inngang-slutt.png` }); await ctx.close(); }
{ const { ctx, page } = await ny(1440, 900, 'bg=paneler&inn=0', {}, 150); const a = await page.evaluate(() => window.bhqHero.tilstand());
  S('PC: inngang av (bryter) — står i vifte fra start', !a.samlet, JSON.stringify(a)); await ctx.close(); }
{ const { ctx, page } = await ny(1440, 900, 'bg=paneler&inn=1', { reducedMotion: 'reduce' }, 150); const a = await page.evaluate(() => window.bhqHero.tilstand()); await page.waitForTimeout(4200); const c = await page.evaluate(() => window.bhqHero.tilstand());
  S('Redusert bevegelse: ingen inngang, ingen rotasjon', !a.samlet && c.aktiv === 'booking' && !c.gaar, JSON.stringify([a, c])); await ctx.close(); }
// Rotasjon i én mobil
{ const { ctx, page } = await ny(390, 844, 'bg=paneler&mob=en', {}, 300); const a = await page.evaluate(() => window.bhqHero.tilstand()); await page.waitForTimeout(3700); const c = await page.evaluate(() => window.bhqHero.tilstand());
  S('Mobil: skjermene byttes i den ene mobilen (bookingside → kalender)', a.en && a.aktiv === 'booking' && c.aktiv === 'kalender', JSON.stringify([a, c])); await ctx.close(); }
await b.close(); srv.close();
S('ingen kall mot prod/api', ute === 0, ute);
for (const s of sjekk) console.log(s.ok ? 'ok  ' : 'FEIL', s.n, s.d ? '— ' + s.d : '');
const kort = (f, t, w) => `<figure style="width:${w}"><figcaption>${t}</figcaption><img src="${f}" loading="lazy"></figure>`;
fs.writeFileSync(`${UT}/index.html`, `<!doctype html><meta charset="utf-8"><title>Hero – formasjon og layout</title>
<style>body{margin:0;background:#18181b;color:#e4e4e7;font:14px/1.5 Inter,system-ui,sans-serif;padding:24px}h1{font-size:20px;margin:0 0 4px}p{color:#a1a1aa;margin:0 0 20px}
h2{font-size:16px;margin:32px 0 12px}.rad{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;margin-bottom:16px}figure{margin:0}figcaption{font-weight:600;margin-bottom:6px}
img{width:100%;display:block;border:1px solid #333;border-radius:8px}a{color:#e4e4e7}</style>
<h1>Hero C — formasjon og layout (05.12.2026)</h1><p>Én formasjon med spredning: én mobil under 700 px, en mindre vifte 700–999, full vifte fra 1000. TESTDATA i skjermene. Testbakgrunner: panelene og lineup-v2.
Levende: <a href="/_utkast/hero-varianter/?bg=paneler">paneler</a> · <a href="/_utkast/hero-varianter/?bg=lineup">lineup</a>.</p>
<h2>Mobil 390 — én mobil og «glimt» (de bakre stikker så vidt frem)</h2><div class="rad">${kort('390-paneler-en.png', 'Én mobil · paneler', '230px')}${kort('390-paneler-glimt.png', 'Glimt · paneler', '230px')}${kort('390-lineup-en.png', 'Én mobil · lineup', '230px')}${kort('390-lineup-glimt.png', 'Glimt · lineup', '230px')}${kort('390x660.png', 'iPhone-flate 390 × 660', '230px')}${kort('390-scrollet.png', 'Scrollet: menylinja får flate', '230px')}${kort('390-kort.png', 'Kort på (bryter)', '230px')}</div>
<h2>Nettbrett 820 — tekst over, mindre vifte</h2><div class="rad">${kort('820-paneler.png', 'Paneler', '360px')}${kort('820-lineup.png', 'Lineup', '360px')}</div>
<h2>1080</h2><div class="rad">${kort('1080-paneler.png', 'Paneler', 'min(100%,560px)')}${kort('1080-lineup.png', 'Lineup', 'min(100%,560px)')}</div>
<h2>1440</h2><div class="rad">${kort('1440-paneler.png', 'Paneler', 'min(100%,620px)')}${kort('1440-lineup.png', 'Lineup', 'min(100%,620px)')}${kort('1440-scrollet.png', 'Scrollet: menylinja får flate', 'min(100%,620px)')}</div>
<h2>Inngang på PC (bryter «Inngang på/av»)</h2><div class="rad">${kort('1440-inngang-start.png', 'Ved lasting: samlet som én', 'min(100%,620px)')}${kort('1440-inngang-slutt.png', 'Etter 0,8 s: vifte', 'min(100%,620px)')}</div>`);
console.log('samleside:', UT + '/index.html');

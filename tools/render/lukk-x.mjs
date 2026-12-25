// tools/render/lukk-x.mjs — ÉN felles lukkeknapp (×) i alle ark og dialoger (godkjent 23.10.2026, rullet ut 03.12.2026).
//
//   node tools/render/lukk-x.mjs
//
// Åpner hvert ark/dialog med dashbordets egne funksjoner og måler krysset: klassen .lukk-x, ingen boks (bakgrunn
// gjennomsiktig, ingen ramme), 44×44 trykkflate, SVG-ikonet (ikke tegnet ×/✕), farge --mut — i mørk og lys. I tillegg: ingen
// tegnet × igjen på noen lukkeknapp i markup/JS-maler. Bilder (.render-ut/lukk-x/, TESTDATA) av hvert ark @320/375.
// Alt /api/** mockes; exit 1 ved avvik, pageerror eller kall ut av localhost.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { gratis } from './fixtures/billing.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT  = path.resolve(import.meta.dirname, '../../.render-ut/lukk-x');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;
const browser = await chromium.launch();
let fails = 0;
const ok = (c, t, d = '') => { console.log((c ? '  ok   ' : '  FEIL ') + t + (c || !d ? '' : '  ' + String(d).slice(0, 300))); if (!c) fails++; };

// Statisk: ingen lukkeknapp med tegnet ×/✕ i fila (markup eller JS-maler)
{ const src = fs.readFileSync(path.join(ROOT, 'no/dashboard.html'), 'utf8');
  const tegnet = (src.match(/aria-label=["'](Lukk|Ferdig)[^"']*["'][^>]*>\s*(×|&times;|✕)/g) || []).concat(src.match(/aria-label',\s*'(Lukk|Ferdig)'\);[^;]*textContent='×'/g) || []);
  ok(tegnet.length === 0, 'ingen lukkeknapp med tegnet × / ✕ i dashboard.html', tegnet.join(' | ')); }

const NAA = new Date();
const iDag = (t, m) => { const d = new Date(NAA); d.setHours(t, m, 0, 0); return d.toISOString(); };
const BOOKING = { id: '00000000-0000-4000-8000-000000000001', name: 'Ola Nordmann', service: 'Klipp', service_id: 's1', start: iDag(14, 0), end: iDag(14, 30), status: 'bekreftet', kilde: 'bookingside', phone: '+4791234567', price_nok: 350, price_label: '350 kr', created_at: iDag(8, 0) };

async function side(bredde, tema, { oppsett = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: bredde, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); const ut = [];
  await page.route('**/*', route => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
    if (u.hostname === 'localhost' && !p.startsWith('/api/')) return route.continue();
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
    if (!p.startsWith('/api/')) { if (u.hostname === 'api.trybarberhq.com') return route.fulfill({ path: path.join(ROOT, decodeURIComponent(p)) }); ut.push(req.url()); return route.abort(); }
    const J = o => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/billing/status') return J(gratis(oppsett ? { page_status: 'forhandsvist', sidemal: 'v2', publisert_at: null } : {}));
    if (p === '/api/dashboard/profile') return J({ booking_horizon_days: 28, hasPassword: true, name: 'Grand Barber', shop: 'Grand Barber', email: 'post@grandbarber.no', slug: 'grand-barber' });
    if (p === '/api/dashboard/bookings') return J([BOOKING]);
    if (p === '/api/dashboard/services') return J({ hoved: [{ id: 's1', name: 'Klipp', price: 350, duration: 30, min: 30, sort: 0 }], tillegg: [] });
    if (p === '/api/dashboard/hours') return J([1, 2, 3, 4, 5, 6, 0].map(wd => ({ weekday: wd, is_closed: wd === 0, open_time: wd === 0 ? null : '09:00', close_time: wd === 0 ? null : '17:00', breaks: [] })));
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 0, vis_banner: false });
    if (m !== 'GET') return J({ ok: true });
    return J(/images|recent|referrals|winback|customers|sms-logg/.test(p) ? [] : {});
  });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
  return { ctx, page, errs, ut };
}
// Mål ett kryss
const maal = (page, sel) => page.evaluate(sel => { const x = document.querySelector(sel); if (!x) return null; const s = getComputedStyle(x), r = x.getBoundingClientRect();
  const d = document.createElement('div'); d.style.color = 'var(--mut)'; document.body.appendChild(d); const mut = getComputedStyle(d).color; d.remove();
  return { kl: x.className, bg: s.backgroundColor, ramme: s.borderTopWidth, skygge: s.boxShadow, w: Math.round(r.width), h: Math.round(r.height), svg: !!x.querySelector('svg path'),
    tekst: x.textContent.trim(), farge: s.color === mut, synlig: r.width > 0 && !!x.offsetParent }; }, sel);
const sjekkX = (navn, m) => ok(m && m.synlig && /\blukk-x\b/.test(m.kl) && m.bg === 'rgba(0, 0, 0, 0)' && m.ramme === '0px' && m.skygge === 'none' && m.w === 44 && m.h === 44 && m.svg && m.tekst === '' && m.farge,
  `${navn}: .lukk-x, ingen boks, 44×44, ikon (ikke tegnet ×), --mut`, JSON.stringify(m));
async function bilde(page, sel, fil) {
  const r = await page.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.max(0, b.left - 4), y: Math.max(0, b.top - 4), w: Math.min(innerWidth, b.width + 8), h: Math.min(260, b.height + 8) }; }, sel);
  if (r) await page.screenshot({ path: path.join(OUT, fil), clip: { x: r.x, y: r.y, width: r.w, height: r.h } });
}

for (const bredde of [320, 375]) for (const tema of ['dark', 'light']) {
  const id = `${bredde} ${tema === 'dark' ? 'mørk' : 'lys'}`; console.log('\n' + id);
  const { ctx, page, errs, ut } = await side(bredde, tema);
  const steder = [
    ['Pauser', () => page.evaluate(() => { switchPanel('tjenester'); openPauseModal(); }), '#pauseClose', '#pauseBackdrop .pause-modal', () => page.evaluate(() => closePauseModal())],
    ['Legg til booking', () => page.evaluate(() => aapneNyBooking()), '#bkNyLukk', '#bkNyBackdrop .pause-modal', () => page.click('#bkNyLukk')],
    ['Tjenestearket', async () => { await page.evaluate(() => switchPanel('tjenester')); await page.waitForTimeout(600); await page.evaluate(() => tjAapne('h', 0)); }, '#tjArkLukk', '#tjArk .pause-modal', () => page.click('#tjArkLukk')],
    ['Meld fra', () => page.evaluate(() => { switchPanel('abonnement'); aapneMeld(); }), '#meldLukk', '#meldArk .pause-modal', () => page.click('#meldLukk')],
    ['Kalenderen', () => page.evaluate(() => { switchPanel('oversikt'); return openKalender(); }), '#calClose', '.cal-topbar', () => page.click('#calClose')],
    ['Bookingdetaljer', () => page.evaluate(id => openDetalj(id), BOOKING.id), '#bkDetailBackdrop .bk-detail-close', '#bkDetailBackdrop .bk-detail', () => page.click('#bkDetailBackdrop .bk-detail-close')],
  ];
  for (const [navn, aapne, xSel, arkSel, lukk] of steder) {
    try { await aapne(); } catch (e) { ok(false, `${navn}: åpnes`, e.message); continue; }
    await page.waitForTimeout(500);
    sjekkX(navn, await maal(page, xSel));
    await bilde(page, arkSel, `TESTDATA-${navn.toLowerCase().replace(/[^a-zæøå]+/g, '-')}-${bredde}-${tema}.png`);
    await lukk(); await page.waitForTimeout(300);
    ok(!(await page.$eval(xSel, x => !!x.offsetParent).catch(() => false)), `${navn}: krysset lukker`);
  }
  // Varierer-bekreftelsen, hjemskjerm-kortet, plakat/story: klassen og stilen (de krever egne flyter for å åpnes)
  for (const sel of ['#atBekreftX', '#hsKortX', '#plakatX', '#storyX']) {
    const m = await page.evaluate(sel => { const x = document.querySelector(sel), s = getComputedStyle(x); return { kl: x.className, bg: s.backgroundColor, ramme: s.borderTopWidth, svg: !!x.querySelector('svg path'), tekst: x.textContent.trim() }; }, sel);
    ok(/\blukk-x\b/.test(m.kl) && m.bg === 'rgba(0, 0, 0, 0)' && m.ramme === '0px' && m.svg && m.tekst === '', `${sel}: .lukk-x, ingen boks, ikon`, JSON.stringify(m));
  }
  ok(errs.length === 0, 'ingen pageerror', errs.join(' | '));
  ok(ut.length === 0, 'ingen kall ut av localhost', ut.join(' | '));
  await ctx.close();
}
// Fokusmodus (oppsettet): krysset i headeren
for (const bredde of [320, 375]) {
  console.log(`\n${bredde} oppsett (fokusmodus)`);
  const { ctx, page, errs } = await side(bredde, 'dark', { oppsett: true }); await page.waitForTimeout(500);
  const fokus = await page.evaluate(() => document.body.classList.contains('fokus'));
  if (fokus) { sjekkX('Fokusmodus-krysset', await maal(page, '#fokusX')); await bilde(page, '.topband', `TESTDATA-fokusmodus-${bredde}.png`);
    const h = await page.$eval('.topband', e => Math.round(e.getBoundingClientRect().height)); console.log('  (headerhøyde', h, 'px)');
    // Krysset fanger BARE sin egen flate: ingen utvidende ::after (den dekket en stor flate da .fokus-x mistet position:relative,
    // og trykk på «Lys» i Din side traff krysset — regresjon 4ebe30e, rettet 03.12.2026). Punkter under headeren skal treffe innholdet.
    const fang = await page.evaluate(() => { const x = document.getElementById('fokusX'), etter = getComputedStyle(x, '::after').content;
      const punkter = [[innerWidth / 2, 200], [innerWidth / 2, 400], [innerWidth - 30, 150], [30, 300]];
      return { etter, treff: punkter.filter(([px, py]) => { const e = document.elementFromPoint(px, py); return e && (e === x || x.contains(e)); }).length }; });
    ok((fang.etter === 'none' || fang.etter === 'normal') && fang.treff === 0, 'fokusmodus-krysset fanger ingen trykk utenfor sine egne 44×44', JSON.stringify(fang)); }
  else ok(false, 'fokusmodus åpnes i oppsettet');
  ok(errs.length === 0, 'ingen pageerror', errs.join(' | '));
  await ctx.close();
}
await browser.close(); server.close();
console.log(fails ? `\n${fails} FEIL` : '\nalt ok — bilder i ' + OUT);
process.exit(fails ? 1 : 0);

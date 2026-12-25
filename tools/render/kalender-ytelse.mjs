// tools/render/kalender-ytelse.mjs — kalenderen: åpning, dagbytte og at scroll aldri bytter dag (03.12.2026).
//
//   node tools/render/kalender-ytelse.mjs                 # måler + sjekker gjeldende site/
//   ROOT=<kopi av site/> node tools/render/kalender-ytelse.mjs   # måler en annen versjon (bare tall, ingen krav)
//
// iPhone 13-profil (Chromium) med 4× CPU-throttle (CDP), realistisk datasett (~320 bookinger: 30 dager bakover, 28 fram).
// Måler: tid fra trykk på «Åpne kalender» til kalenderen er tegnet (to rammer etter), median tid for dagbytte (trykk i
// dagstripa → ny dag tegnet), antall osloParts-kall (Intl-formatering) per åpning/bytte, DOM-noder i kalenderen.
// Sjekker (bare mot site/): et skrått sveip nedover i tidslinja bytter ALDRI dag; dagbytte til en dag som allerede er
// hentet gir ingen nettverkskall; tidslinja viser bare valgt dag på mobil, uten dagsoverskrift; ingen pageerror;
// ingen request mot prod (alt under /api/** mockes).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices } from 'playwright';

const ROOT = process.env.ROOT || path.resolve(import.meta.dirname, '../../site');
const KREV = !process.env.ROOT;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

const NAA = new Date('2026-12-03T09:20:00Z');   // torsdag 3.12.2026 10:20 Oslo
const NAVN = ['Jonas Berg','Ali Hassan','Markus Lie','Emil Nordby','Kristian Aas','Daniel Ruud','Thomas Bakke','Andreas Arnesen'];
const SVC = [['s1','Klipp',30,350],['s2','Skin fade',40,450],['s3','Klipp + skjegg',45,550],['s4','Skjegg',20,200]];
const UUID = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
function data(){
  const l = []; let n = 1;
  for (let d = -30; d <= 28; d++) {
    const dag = new Date(Date.UTC(2026, 11, 3 + d)); if (dag.getUTCDay() === 0) continue;
    for (let j = 0; j < (d < 0 ? 6 : 5); j++) {
      const [sid, svc, min, pris] = SVC[n % 4]; const s = new Date(Date.UTC(2026, 11, 3 + d, 8 + j, (n % 2) * 15));
      l.push({ id: UUID(n), name: NAVN[n % NAVN.length], service: svc, service_id: sid, start: s.toISOString(), end: new Date(s.getTime() + min * 60000).toISOString(),
        status: n % 17 === 3 ? 'ikke_mott' : 'bekreftet', kilde: 'bookingside', phone: '+4791234567', price_nok: pris, price_label: pris + ' kr', created_at: '2026-10-20T10:00:00Z' });
      n++;
    }
  }
  return l;
}
const HOURS = [1,2,3,4,5].map(wd => ({ weekday: wd, is_closed: false, open_time: '08:00', close_time: '17:00', breaks: [] }))
  .concat([{ weekday: 6, is_closed: false, open_time: '09:00', close_time: '15:00', breaks: [] }, { weekday: 0, is_closed: true, open_time: null, close_time: null, breaks: [] }]);
const BILLING = { subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', sidemal: 'v2',
  publisert_at: '2026-11-01T10:00:00Z', needs_attention: false, cancel_at_period_end: false, current_period_end: '2026-12-27T00:00:00Z', sms_pakke_kan_kjopes: false };

let prod = 0;
const browser = await chromium.launch();
async function nySide(){
  const ctx = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce', timezoneId: 'Europe/Oslo', colorScheme: 'dark' });
  const page = await ctx.newPage(); await page.clock.setFixedTime(NAA);
  const errs = [], api = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(u => { const x = new URL(u); return x.hostname === 'api.trybarberhq.com' && !x.pathname.startsWith('/api/'); }, r => { prod++; return r.abort(); });
  const bookinger = data();
  await page.route('**/api/**', route => { const req = route.request(), u = new URL(req.url()), p = u.pathname; api.push(req.method() + ' ' + p + u.search);
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/oversikt/sett') return J({ forrige: null, sett: NAA.toISOString() });
    if (req.method() !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/billing/status') return J(BILLING);
    if (p === '/api/dashboard/profile') return J({ booking_horizon_days: 28, hasPassword: true, name: 'Test', shop: 'Testsalong', email: 't@example.no', slug: 'testsalong' });
    if (p === '/api/dashboard/stats') return J({ daily: [], months: [], months_with_data: [], completed_all_time: 142, record_customers_month: null, weekly_revenue: [] });
    if (p === '/api/dashboard/bookings') return J(bookinger);
    if (p === '/api/dashboard/hours') return J(HOURS);
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/services') return J({ hoved: SVC.map(([id, name, duration, price], i) => ({ id, name, duration, price, sort: i })), tillegg: [] });
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 2, vis_banner: false });
    if (p === '/api/dashboard/story/ledige-timer/data') return J({ tjenester: 2, har_ledige: true, apne_dager: 4, tilgjengelige_dager: 4, dager: [] });
    return J(/images|recent|referrals|winback|customers/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#calOpenUpcoming', { state: 'attached', timeout: 15000 });
  await page.waitForFunction(() => typeof _bookingerLastet !== 'undefined' && _bookingerLastet, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  // Teller osloParts-kall (Intl-formatering per kall) — den globale bindingen byttes, så alle kall går via telleren.
  await page.evaluate(() => { const o = window.osloParts; window.__op = 0; window.osloParts = function(x){ window.__op++; return o(x); }; });
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  return { ctx, page, errs, api };
}
const toRammer = 'await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))';
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const rapport = []; let feil = 0;
const sjekk = (ok, navn, detalj = '') => { rapport.push({ sjekk: navn, resultat: ok ? 'OK ✓' : '✗ ' + String(detalj).slice(0, 220) }); if (!ok) feil++; };

const { ctx, page, errs, api } = await nySide();
// Åpning
const apning = await page.evaluate(async () => { window.__op = 0; const t0 = performance.now();
  document.getElementById('calOpenUpcoming').click();
  await new Promise(r => { (function f(){ const ov = document.getElementById('calOverlay'); if (ov && !ov.hidden && document.querySelector('#calDays .cal-day')) r(); else requestAnimationFrame(f); })(); });
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { ms: Math.round(performance.now() - t0), op: window.__op, noder: document.getElementById('calOverlay').querySelectorAll('*').length,
    brikker: document.querySelectorAll('#calDaystrip .cal-chip').length, kolonner: document.querySelectorAll('#calDays .cal-day').length,
    overskrift: document.querySelectorAll('#calDays .cal-dayhead').length }; });
// Dagbytte: trykk på brikker (fram og tilbake), median
const bytter = [];
for (const steg of [1, 2, 3, 1, 4, 2, 5]) {
  bytter.push(await page.evaluate(async steg => { window.__op = 0;
    const akt = document.querySelector('#calDaystrip .cal-chip.active'); const alle = [...document.querySelectorAll('#calDaystrip .cal-chip')];
    const mal = alle[Math.min(alle.length - 1, alle.indexOf(akt) + steg)] || alle[0]; const key = mal.dataset.key;
    const t0 = performance.now(); mal.click();
    await new Promise(r => { (function f(){ if (document.querySelector('#calDays .cal-day[data-key="' + key + '"]')) r(); else requestAnimationFrame(f); })(); });
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { ms: Math.round(performance.now() - t0), op: window.__op }; }, steg));
}
// Tilbake til en dag som allerede er vist: ingen nettverkskall
const forApi = api.length;
await page.evaluate(() => { const c = [...document.querySelectorAll('#calDaystrip .cal-chip')].find(x => x.classList.contains('is-today')); c.click(); });
await page.waitForTimeout(600);
const nyeKall = api.slice(forApi);
// Skrått sveip nedover i tidslinja (60 px til høyre, 200 px ned): skal ALDRI bytte dag
const sveip = await page.evaluate(async () => { const el = document.getElementById('calDays'), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 100;
  const for1 = document.querySelector('#calDaystrip .cal-chip.active').dataset.key;
  const t = (type, cx, cy) => { const touch = new Touch({ identifier: 1, target: el, clientX: cx, clientY: cy });
    el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [touch], changedTouches: [touch], targetTouches: type === 'touchend' ? [] : [touch] })); };
  t('touchstart', x, y); t('touchmove', x + 30, y + 100); t('touchend', x + 60, y + 200);
  await new Promise(r => setTimeout(r, 300));
  return { for: for1, etter: document.querySelector('#calDaystrip .cal-chip.active').dataset.key }; });
const scrollBytter = await page.evaluate(async () => { const sc = document.querySelector('#calOverlay .cal-scroll'); const for1 = document.querySelector('#calDaystrip .cal-chip.active').dataset.key;
  for (let i = 0; i < 10; i++) { sc.scrollTop += 80; await new Promise(r => requestAnimationFrame(r)); }
  return for1 === document.querySelector('#calDaystrip .cal-chip.active').dataset.key; });
await ctx.close();

const tall = { apningMs: apning.ms, apningOsloParts: apning.op, domNoder: apning.noder, brikker: apning.brikker, kolonner: apning.kolonner, dagsoverskrift: apning.overskrift,
  dagbytteMsMedian: median(bytter.map(b => b.ms)), dagbytteMs: bytter.map(b => b.ms).join(' / '), dagbytteOsloPartsMedian: median(bytter.map(b => b.op)),
  kallVedTilbake: nyeKall.length, sveipByttetDag: sveip.for !== sveip.etter };
console.log(JSON.stringify(tall, null, 1));
if (KREV) {
  sjekk(!tall.sveipByttetDag, 'skrått sveip nedover i tidslinja bytter ikke dag', JSON.stringify(sveip));
  sjekk(scrollBytter, 'scroll i tidslinja bytter ikke dag');
  sjekk(tall.kallVedTilbake === 0, 'tilbake til en dag som allerede er hentet → ingen nettverkskall', nyeKall.join(', '));
  sjekk(tall.kolonner === 1 && tall.dagsoverskrift === 0, 'mobil: tidslinja viser bare valgt dag, uten dagsoverskrift', JSON.stringify([tall.kolonner, tall.dagsoverskrift]));
  sjekk(tall.dagbytteOsloPartsMedian < 200, 'dagbytte: få osloParts-kall (ingen Intl-formatering per booking per brikke)', tall.dagbytteOsloPartsMedian);
}
sjekk(errs.length === 0, 'ingen pageerror', errs.join(' | '));
sjekk(prod === 0, 'ingen request mot prod', prod);
await browser.close(); server.close();
console.table(rapport); console.log(`\n${rapport.length - feil}/${rapport.length} OK`);
process.exit(KREV && feil ? 1 : 0);

// hero-historie-skjermer.mjs — heroens tre skjermbilder på forsiden (site/no/forside/telefon/skjermer/): bookingsiden, kalenderen
// og Oversikt — SAMME testdata i alle tre mobilene. Tas i 390 × 772 og får en sikker sone på 34 px nederst (hjemlinja), så det
// ferdige bildet er 390 × 806 @2x og fyller rammens skjermspor nøyaktig (mål: skjerm-maal.mjs).
//   node tools/forside/hero-historie-skjermer.mjs            skriver booking.webp, kalender.webp og oversikt.webp i site/no/forside/telefon/skjermer/
//   node tools/forside/hero-historie-skjermer.mjs <mappe>    skriver de tre til <mappe> i stedet (for å sammenligne med det som ligger i site/)
// Råbildene (PNG) havner i .render-ut/hero-skjermer-raa/. (Flyttet hit fra _utkast/hero-varianter/sjekk/ 08.12.2026. Utkastet
// brukte alle ni skjermbildene under til en animert historie; siden som er live viser bare de tre som står i SIDEN under.)
// demobarberen Grand Barber, kunden Marcus booker Skinfade fredag 25. september 2026 kl. 11:00 (klokka står 08:15).
// Dagen: åpent 09:00–13:00, timer rett etter hverandre, og ÉN ledig luke kl. 11:00 — den Marcus tar. Bookingsiden tilbyr derfor bare 11:00.
//   booking:  forside → forside-valgt (Skinfade) → dag (fredag valgt, klokkeslettene) → tid (11:00 valgt) → kvittering («Timen er bekreftet»)
//   kalender: før / etter (Marcus 11:00 Skinfade lagt inn)
//   oversikt: før / etter (Marcus i dagens liste)
// TESTDATA (demobarberen og oppdiktede kunder). Alle /api besvares lokalt; ingenting når api.trybarberhq.com (telles).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const REPO = path.resolve(import.meta.dirname, '../..');
const require = createRequire(REPO + '/package.json');
const { chromium } = require('playwright');
const sharp = require('sharp');
const { startV2Server, gaaTil, DEMO_DATO, DEMO_TID } = await import(pathToFileURL(REPO + '/tools/render/fixtures/v2-fasit.mjs').href);
import { W, H, BILDE_H, tilWebp, rullTilBunnlinja, brukProfilbilde } from './skjerm-maal.mjs';

const UT = path.resolve(process.argv[2] || path.join(REPO, 'site/no/forside/telefon/skjermer'));
const RAA = path.join(REPO, '.render-ut/hero-skjermer-raa'); fs.mkdirSync(UT, { recursive: true }); fs.mkdirSync(RAA, { recursive: true });
// Råbildet → filnavnet på siden. De andre seks råbildene (resten av utkastets historie) lages fortsatt, men skrives ikke.
const SIDEN = { 'booking-valgt.png': 'booking.webp', 'kalender-etter.png': 'kalender.webp', 'oversikt-etter.png': 'oversikt.webp' };
// Posisjonene er i % av det FERDIGE bildet (390 × 806: skjermbildet + den sikre sonen), som er det .lag i telefon.css dekker.
const rel = r => ({ x: +(r.x / W * 100).toFixed(2), y: +(r.y / BILDE_H * 100).toFixed(2), w: +(r.width / W * 100).toFixed(2), h: +(r.height / BILDE_H * 100).toFixed(2) });
const data = { kilde: 'TESTDATA — Grand Barber, Marcus, Skinfade, fredag 25. september 2026 kl. 11:00', booking: {}, kalender: {}, oversikt: {} };
let prod = 0;
const browser = await chromium.launch();

// ── Bookingsiden ──
{
  const srv = await startV2Server();
  // Fixturen (tools/render/fixtures/v2-fasit.mjs — deles med forsideklonen, røres ikke) tilbyr 17 klokkeslett. For demodagen svarer vi
  // selv på /slots med den ENE ledige luka (11:00), så bookingsiden og kalenderen forteller det samme. Andre datoer går til fixturen.
  const ny = async () => { const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 }); p.on('request', q => { if (q.url().includes('trybarberhq.com')) prod++; });
    await brukProfilbilde(p);   // Grand Barbers profilbilde i stedet for fixturens logo
    await p.route(u => u.href.startsWith(srv.base) && u.pathname.endsWith('/slots') && u.searchParams.get('date') === DEMO_DATO, r => r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ is_closed: false, slots: [{ label: DEMO_TID, starts_at: `${DEMO_DATO}T${DEMO_TID}:00+02:00`, ends_at: null }] }) }));
    return p; };
  let p = await ny();
  await gaaTil(p, srv.base, 'forside'); data.booking.rulletForside = await rullTilBunnlinja(p);   // «Velg dato og tid» og «Betales på stedet» skal være med
  await p.screenshot({ path: `${RAA}/booking-forside.png` });
  data.booking.profilbilde = await p.evaluate(() => { const i = document.querySelector('img.v2-portrett'); return i ? i.naturalWidth + '×' + i.naturalHeight + ' vist ' + i.getBoundingClientRect().width + ' px' : null; });
  data.booking.trykkSkinfade = rel(await p.locator('#front-services .service[data-id="svc-skinfade"]').boundingBox());
  await p.click('#front-services .service[data-id="svc-skinfade"]'); await p.waitForTimeout(500); data.booking.rulletValgt = await rullTilBunnlinja(p);
  await p.screenshot({ path: `${RAA}/booking-valgt.png` });
  await p.close();
  p = await ny();
  await gaaTil(p, srv.base, 'dato');
  await p.click(`.bhq-dv-dag[data-date="${DEMO_DATO}"]`); await p.waitForTimeout(500);
  const tid = p.locator(`.time[data-label="${DEMO_TID}"]`);
  await tid.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
  const y = await p.evaluate(() => scrollY);
  await p.screenshot({ path: `${RAA}/booking-dag.png` });
  data.booking.trykkTid = rel(await tid.boundingBox());
  data.booking.ledigeTider = await p.evaluate(() => [...document.querySelectorAll('.time[data-label]')].filter(e => e.checkVisibility()).map(e => e.getAttribute('data-label')));
  await tid.click(); await p.waitForTimeout(300); await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(200);
  await p.screenshot({ path: `${RAA}/booking-tid.png` });
  await p.close();
  p = await ny();
  await gaaTil(p, srv.base, 'kvittering'); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
  data.booking.kvitteringTekst = await p.evaluate(() => /Timen er bekreftet/.test(document.body.innerText));
  await p.screenshot({ path: `${RAA}/booking-kvittering.png` });
  await p.close(); srv.close();
}

// ── Dashbordet ──
const ROOT = REPO + '/site';
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.json':'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

const NAA = new Date('2026-09-25T06:15:00Z');   // fredag 25.9.2026 08:15 Oslo (CEST), rett etter at Marcus booket — før første time, så nå-streken ikke krysser tekst
// Hovedtjenestene i sort-rekkefølge. Kalenderen farger blokkene etter posisjonen her (svcFarge i dashboard.html): blå, grønn, oransje, gul.
// «Skinfade + Skjegg» er egen hovedtjeneste i testdataene, så den får sin egen farge.
const SVC = { hoved: [['svc-skinfade', 'Skinfade', 30, 350], ['svc-saksklipp', 'Saksklipp', 30, 399], ['svc-barn', 'BarneKlipp', 30, 300], ['svc-skinfade-skjegg', 'Skinfade + Skjegg', 45, 500]].map(([id, name, duration, price], i) => ({ id, name, duration, price, sort: i })), tillegg: [{ id: 'svc-skjegg', name: 'Skjegg', duration: 15, price: 150, sort: 0 }] };
// Hver booking får service_id, varighet og pris fra tjenesten i SVC (uten service_id blir blokka grå).
const bk = (id, name, service, startZ, extra = {}) => { const t = SVC.hoved.find(x => x.name === service); if (!t) throw new Error('Ukjent tjeneste: ' + service);
  const s = new Date(startZ); return { id: String(id), name, service, service_id: t.id, start: s.toISOString(), end: new Date(s.getTime() + t.duration * 60000).toISOString(), status: 'bekreftet', kilde: 'bookingside', price_nok: t.price, price_label: t.price + ' kr', ...extra }; };
// Fredag 25.9 (CEST = UTC+2): åpent 09:00–13:00, seks timer rett etter hverandre og én ledig luke 11:00–11:30. Marcus fyller den.
const ANDRE = [
  bk(1, 'Jonas Berg', 'Skinfade + Skjegg', '2026-09-25T07:00:00Z'),    // 09:00–09:45
  bk(3, 'Emre Yilmaz', 'Saksklipp', '2026-09-25T07:45:00Z'),           // 09:45–10:15
  bk(4, 'Sindre Holm', 'Skinfade + Skjegg', '2026-09-25T08:15:00Z'),   // 10:15–11:00
                                                                        // 11:00–11:30 ledig (Marcus)
  bk(5, 'Theo Nilsen', 'BarneKlipp', '2026-09-25T09:30:00Z'),          // 11:30–12:00
  bk(12, 'Karim Haddad', 'Skinfade', '2026-09-25T10:00:00Z'),          // 12:00–12:30
  bk(13, 'Oskar Lund', 'Saksklipp', '2026-09-25T10:30:00Z'),           // 12:30–13:00
  bk(6, 'Magnus Lie', 'Skinfade', '2026-09-27T09:00:00Z'),
  bk(7, 'Adam Nyborg', 'Saksklipp', '2026-09-28T11:00:00Z'),
  bk(8, 'Elias Rud', 'Skinfade', '2026-09-28T13:30:00Z'),
  bk(9, 'Vetle Aune', 'Saksklipp', '2026-09-29T10:00:00Z'),
  bk(10, 'Iver Strand', 'Skinfade', '2026-09-30T12:00:00Z'),
  bk(11, 'Noah Bakke', 'BarneKlipp', '2026-10-01T09:30:00Z'),
];
const MARCUS = bk(2, 'Marcus', 'Skinfade', '2026-09-25T09:00:00Z', { phone: '+4790000000', created_at: '2026-09-25T06:14:40Z' });   // 11:00–11:30
const dagS = d => { const x = new Date(Date.UTC(2026, 8, 25)); x.setUTCDate(x.getUTCDate() - d); return x.toISOString().slice(0, 10); };
const daily = [];
for (let d = 89; d >= 1; d--) { const wd = new Date(dagS(d) + 'T12:00:00Z').getUTCDay(); if (wd === 6) continue;   // lørdag stengt, som bookingsiden
  const trend = 1 + (89 - d) / 140; const sv = [1.2, 0.8, 1, 0.9, 1.15, 1.3][wd] || 1;
  const kr = Math.round(1500 * trend * sv / 50) * 50; const count = Math.max(1, Math.round(kr / 370)); daily.push({ day: dagS(d), revenue: kr, count, new: Math.round(count / 4), returning: count - Math.round(count / 4) }); }
const MONTHS = [ { ym:'2026-04', klipp:70, customers:50, nye:20 }, { ym:'2026-05', klipp:86, customers:58, nye:18 }, { ym:'2026-06', klipp:101, customers:66, nye:17 },
  { ym:'2026-07', klipp:118, customers:75, nye:15 }, { ym:'2026-08', klipp:134, customers:84, nye:16 }, { ym:'2026-09', klipp:112, customers:74, nye:12 } ];
const STATS = { daily, months: MONTHS, months_with_data: MONTHS.map(m => m.ym), completed_all_time: 621, kommer_tilbake: { tilbake: 34, av: 46 },
  record_customers_month: { ym: '2026-08', customers: 84 }, current_week_revenue: 7300, best_week_revenue: 15800, best_week_start: '2026-08-24', weekly_revenue: [] };
// Fredag (dagen som vises) er åpen 09:00–13:00, så hele dagen står i skjermbildet uten scrolling. De andre dagene som før.
const HOURS = [1,2,3,4,5,0].map(wd => ({ weekday: wd, is_closed: false, open_time: wd === 5 ? '09:00' : '10:00', close_time: wd === 5 ? '13:00' : '23:00', breaks: [] })).concat([{ weekday: 6, is_closed: true }]);

async function dash(flate, medMarcus) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: 'reduce', isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const feil = []; page.on('pageerror', e => feil.push(e.message));
  await page.clock.setFixedTime(NAA);
  await page.addInitScript(() => { try { localStorage.setItem('bhq-theme', 'dark'); } catch (e) {} });
  const BOOKINGER = medMarcus ? [...ANDRE, MARCUS] : ANDRE;
  await page.route('https://api.trybarberhq.com/**', r => { if (new URL(r.request().url()).pathname.startsWith('/api/')) return r.fallback(); prod++; return r.abort(); });
  await page.route('**/api/**', async route => { const req = route.request(), u = new URL(req.url()), p = u.pathname;
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (req.method() !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/profile') return J({ booking_horizon_days: 28, hasPassword: true, name: 'Grand Barber', shop: 'Grand Barber', email: 'test@example.no', slug: 'grand-barber', grafstil: 'gradient' });
    if (p === '/api/dashboard/billing/status') return J({ subscription_status: 'active', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', page_status: 'live', needs_attention: false, sms_pakke_kan_kjopes: false, current_period_end: '2026-10-25T00:00:00Z', cancel_at_period_end: false });
    if (p === '/api/dashboard/stats') return J(STATS);
    if (p === '/api/dashboard/bookings') return J(BOOKINGER);
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 0, vis_banner: false });
    if (p === '/api/dashboard/settings') return J({ sms_paaminnelse_enabled: true, sms_rebooking_enabled: true, rebooking_interval_days: 35, grafstil: 'gradient' });
    if (p === '/api/dashboard/hours') return J(HOURS);
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/services') return J(SVC);
    if (p === '/api/dashboard/oversikt/sett') return J({ forrige: null, sett: NAA.toISOString() });
    if (p === '/api/dashboard/preview') return route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' });
    return J(/images|recent|referrals|customers|sms-logg|winback/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#idagInnhold .idag-neste', { timeout: 15000 }); await page.waitForTimeout(700);
  const kpi = await page.evaluate(() => [...document.querySelectorAll('#ovsTall .ovs-kpi-v, #ovsTall [class*="kpi"] .v, #ovsTall')].slice(0, 1).map(e => e.innerText.replace(/\s+/g, ' ').trim()).join('|'));
  let rect = null, blokker = null, idag = null;
  if (flate === 'kalender') {
    await page.click('#calOpenUpcoming'); await page.waitForSelector('#calDays .cal-day'); await page.waitForTimeout(700);
    // Ingen rulling: dagen (09:00–13:00) får plass i skjermbildet. Alle blokkene leses ut, så dagen kan kontrolleres.
    blokker = await page.evaluate(() => [...document.querySelectorAll('.cal-block')].map(e => { const r = e.getBoundingClientRect(); return { navn: e.querySelector('.blk-name').textContent, tid: e.querySelector('.blk-time').textContent, farge: e.style.getPropertyValue('--blk'), synlig: r.top >= 0 && r.bottom <= innerHeight }; }));
    if (medMarcus) rect = await page.evaluate(() => { const b = [...document.querySelectorAll('.cal-block')].find(e => /Marcus/.test(e.textContent)); const r = b && b.getBoundingClientRect(); return r && { x: r.x, y: r.y, width: r.width, height: r.height }; });
  } else {
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
    idag = await page.evaluate(() => document.getElementById('ovsIdag').innerText.replace(/\s*\n\s*/g, ' | '));
    if (medMarcus) rect = await page.evaluate(() => { const rad = [...document.querySelectorAll('.kom-rad, .up-row')].find(e => /Marcus/.test(e.textContent)); const r = rad && rad.getBoundingClientRect(); return r && { x: r.x, y: r.y, width: r.width, height: r.height }; });
  }
  await page.screenshot({ path: `${RAA}/${flate}-${medMarcus ? 'etter' : 'for'}.png` });
  if (feil.length) console.log('pageerror', flate, feil);
  await ctx.close();
  return { kpi, rect, blokker, idag };
}
const kf = await dash('kalender', false), ke = await dash('kalender', true);
const of = await dash('oversikt', false), oe = await dash('oversikt', true);
data.kalender.ny = ke.rect && rel(ke.rect);
data.oversikt.ny = oe.rect && rel(oe.rect);
data.oversikt.kpiUendret = of.kpi === oe.kpi && kf.kpi === ke.kpi;
await browser.close(); server.close();

for (const [f, navn] of Object.entries(SIDEN)) {
  const ut = path.join(UT, navn);
  const sone = await tilWebp(sharp, path.join(RAA, f), ut);
  console.log(f, '→', ut, fs.statSync(ut).size, fs.readFileSync(ut).subarray(8, 12).toString(), JSON.stringify(sone));
}
console.log(JSON.stringify(data, null, 1));
console.log('KPI før/etter:', of.kpi, '||', oe.kpi);
console.log('kalender før:  ', JSON.stringify(kf.blokker));
console.log('kalender etter:', JSON.stringify(ke.blokker));
console.log('I dag før:  ', of.idag);
console.log('I dag etter:', oe.idag);
console.log('kall mot prod (blokkert):', prod);

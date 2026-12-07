// Engangsskript: ferske skjermbilder av det EKTE produktet til hero-utkastet. Tas i 390 × 772 og får en sikker sone på 34 px nederst
// (hjemlinja), så det ferdige bildet er 390 × 806 @2x og fyller rammens skjermspor nøyaktig — målene står i skjerm-maal.mjs.
//   1) bookingsiden (backendens fillV2, demobarberen Grand Barber)  2) Oversikt (grafstil Gradient)  3) Vekst.
// TESTDATA: alt er mocket. Ingen forespørsel når api.trybarberhq.com (telles og avbrytes).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const REPO = 'C:/Users/henri/Desktop/barberhq-frontend';
const require = createRequire(REPO + '/package.json');
const { chromium } = require('playwright');
const sharp = require('sharp');
const { startV2Server, gaaTil } = await import(pathToFileURL(REPO + '/tools/render/fixtures/v2-fasit.mjs').href);
import { W, H, tilWebp, rullTilBunnlinja, brukProfilbilde } from './skjerm-maal.mjs';

const UT = process.argv[2]; fs.mkdirSync(UT, { recursive: true });
const RAA = path.join(UT, 'raa'); fs.mkdirSync(RAA, { recursive: true });
let prod = 0;
const browser = await chromium.launch();

// ── 1) Bookingsiden ──
{
  const srv = await startV2Server();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  page.on('request', q => { if (q.url().includes('trybarberhq.com')) prod++; });
  await brukProfilbilde(page);   // Grand Barbers profilbilde i stedet for fixturens logo
  await gaaTil(page, srv.base, 'forside-valgt');
  console.log('bookingsiden rullet', await rullTilBunnlinja(page), 'px');   // «Velg dato og tid» og «Betales på stedet» skal være med
  await page.screenshot({ path: path.join(RAA, 'booking.png') });
  await page.close(); srv.close();
}

// ── 2–3) Dashbordet ──
const ROOT = REPO + '/site';
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.json':'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

// «Nå»: tirsdag 8.12.2026 kl. 10:10 Oslo.
const NAA = new Date('2026-12-08T09:10:00Z');
// Hovedtjenestene i sort-rekkefølge. Kalenderen farger blokkene etter tjenestens posisjon her (svcFarge i dashboard.html):
// s1 blå, s2 grønn, s3 oransje, s4 gul. «Skinfade + skjegg» er egen hovedtjeneste i testdataene, så den får sin egen farge.
const SVC = { hoved: [['s1', 'Skinfade', 30, 350], ['s2', 'Saksklipp', 30, 399], ['s3', 'Barneklipp', 30, 300], ['s4', 'Skinfade + skjegg', 45, 500]].map(([id, name, duration, price], i) => ({ id, name, duration, price, sort: i })), tillegg: [] };
// Hver booking får service_id, varighet og pris fra tjenesten i SVC (uten service_id blir blokka grå).
const bk = (id, name, service, startZ) => { const t = SVC.hoved.find(x => x.name === service); if (!t) throw new Error('Ukjent tjeneste i BOOKINGER: ' + service);
  const s = new Date(startZ); return { id: String(id), name, service, service_id: t.id, start: s.toISOString(), end: new Date(s.getTime() + t.duration * 60000).toISOString(), status: 'bekreftet', kilde: 'bookingside', price_nok: t.price, price_label: t.price + ' kr' }; };
const BOOKINGER = [
  // Tirsdag 8.12 (dagen som vises): åpent 09:00–14:00, åtte timer rett etter hverandre, én ledig luke 11:45–12:15. Tidene er UTC (Oslo = +1).
  bk(1, 'Ola Nordmann', 'Saksklipp', '2026-12-08T08:00:00Z'),          // 09:00–09:30
  bk(2, 'Jonas Berg', 'Skinfade', '2026-12-08T08:30:00Z'),             // 09:30–10:00
  bk(3, 'Emre Yilmaz', 'Skinfade + skjegg', '2026-12-08T09:00:00Z'),   // 10:00–10:45 (pågår kl. 10:10)
  bk(4, 'Theo Nilsen', 'Barneklipp', '2026-12-08T09:45:00Z'),          // 10:45–11:15
  bk(5, 'Karim Haddad', 'Skinfade', '2026-12-08T10:15:00Z'),           // 11:15–11:45
  bk(6, 'Sindre Holm', 'Saksklipp', '2026-12-08T11:15:00Z'),           // 12:15–12:45
  bk(7, 'Aksel Hagen', 'Skinfade + skjegg', '2026-12-08T11:45:00Z'),   // 12:45–13:30
  bk(8, 'Daniel Moen', 'Skinfade', '2026-12-08T12:30:00Z'),            // 13:30–14:00
  bk(9, 'Magnus Lie', 'Skinfade', '2026-12-09T09:00:00Z'),
  bk(10, 'Adam Nyborg', 'Saksklipp', '2026-12-09T11:00:00Z'),
  bk(11, 'Elias Rud', 'Skinfade', '2026-12-09T13:30:00Z'),
  bk(12, 'Vetle Aune', 'Saksklipp', '2026-12-10T10:00:00Z'),
  bk(13, 'Iver Strand', 'Skinfade + skjegg', '2026-12-10T12:00:00Z'),
  bk(14, 'Marcus Olsen', 'Skinfade', '2026-12-11T09:30:00Z'),
  bk(15, 'Kasper Lie', 'Barneklipp', '2026-12-11T11:00:00Z'),
  bk(16, 'Noah Bakke', 'Saksklipp', '2026-12-11T14:00:00Z'),
  bk(17, 'Filip Dahl', 'Skinfade', '2026-12-12T09:00:00Z'),
  bk(18, 'Henrik Moe', 'Skinfade', '2026-12-12T10:00:00Z'),
  bk(19, 'Oskar Lund', 'Saksklipp', '2026-12-12T11:00:00Z'),
  bk(20, 'Lars Berge', 'Skinfade', '2026-12-07T10:00:00Z'),
  bk(21, 'Mats Vik', 'Saksklipp', '2026-12-07T13:00:00Z'),
];
const dagS = (d) => { const x = new Date(Date.UTC(2026, 11, 8)); x.setUTCDate(x.getUTCDate() - d); return x.toISOString().slice(0, 10); };
const daily = [];
for (let d = 89; d >= 0; d--) { const wd = new Date(dagS(d) + 'T12:00:00Z').getUTCDay(); if (wd === 0) continue;
  const trend = 1 + (89 - d) / 140; const svingning = [0.8, 1, 0.9, 1.15, 1.3, 1.45][wd - 1] || 1;
  let kr = Math.round(1500 * trend * svingning / 50) * 50; if (d === 0) kr = 1050;
  const count = Math.max(1, Math.round(kr / 370)); daily.push({ day: dagS(d), revenue: kr, count, new: Math.round(count / 4), returning: count - Math.round(count / 4) }); }
const MONTHS = [ { ym:'2026-07', klipp:72, customers:51, nye:20 }, { ym:'2026-08', klipp:89, customers:60, nye:18 }, { ym:'2026-09', klipp:104, customers:68, nye:17 },
  { ym:'2026-10', klipp:121, customers:77, nye:15 }, { ym:'2026-11', klipp:138, customers:86, nye:16 }, { ym:'2026-12', klipp:34, customers:30, nye:5 } ];
const STATS = { daily, months: MONTHS, months_with_data: MONTHS.map(m => m.ym), completed_all_time: 558, kommer_tilbake: { tilbake: 34, av: 46 },
  record_customers_month: { ym: '2026-11', customers: 86 }, current_week_revenue: 3400, best_week_revenue: 15800, best_week_start: '2026-11-23', weekly_revenue: [] };

async function dash(panel) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: 'reduce', isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const feil = []; page.on('pageerror', e => feil.push(e.message));
  await page.clock.setFixedTime(NAA);
  await page.addInitScript(() => { try { localStorage.setItem('bhq-theme', 'dark'); localStorage.setItem('bhq-fb-sett', '0'); } catch (e) {} });
  await page.route('https://api.trybarberhq.com/**', r => { if (new URL(r.request().url()).pathname.startsWith('/api/')) return r.fallback(); prod++; return r.abort(); });
  await page.route('**/api/**', async route => { const req = route.request(), u = new URL(req.url()), p = u.pathname;
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (req.method() !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/profile') return J({ hasPassword: true, name: 'Grand Barber', shop: 'Grand Barber', email: 'test@example.no', slug: 'grand-barber', grafstil: 'gradient' });
    if (p === '/api/dashboard/billing/status') return J({ subscription_status: 'active', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', page_status: 'live', needs_attention: false, sms_pakke_kan_kjopes: false, current_period_end: '2027-01-08T00:00:00Z', cancel_at_period_end: false });
    if (p === '/api/dashboard/stats') return J(STATS);
    if (p === '/api/dashboard/bookings') return J(BOOKINGER);
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 0, vis_banner: false });
    if (p === '/api/dashboard/settings') return J({ sms_paaminnelse_enabled: true, sms_rebooking_enabled: true, rebooking_interval_days: 35, grafstil: 'gradient' });
    // Tirsdag (dagen som vises) stenger 14:00, så hele dagen får plass i skjermbildet uten scrolling. De andre dagene 09–17.
    if (p === '/api/dashboard/hours') return J([1,2,3,4,5,6].map(wd => ({ weekday: wd, is_closed: false, open_time: '09:00', close_time: wd === 2 ? '14:00' : '17:00', breaks: [] })).concat([{ weekday: 0, is_closed: true }]));
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/winback') return J([]);
    if (p === '/api/dashboard/services') return J(SVC);
    if (p === '/api/dashboard/oversikt/sett') return J({ forrige: null, sett: NAA.toISOString() });
    if (p === '/api/dashboard/loyalty') return J({ enabled: true, threshold: 10, pct: 100, participants: [], eligible: [], totals: { in_progress: 12, ready: 2, redeemed_month: 3, participants: 14, eligible: 0 } });
    if (p === '/api/dashboard/preview') return route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' });
    return J(/images|recent|services|referrals|customers|sms-logg/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#chartBars .stolpe', { state: 'attached', timeout: 15000 });
  await page.waitForTimeout(600);
  if (panel === 'vekst') { await page.evaluate(() => switchPanel('vekst')); await page.waitForSelector('#trend .mcol'); await page.waitForTimeout(700); }
  else if (panel === 'kalender') { await page.click('#calOpenUpcoming'); await page.waitForSelector('#calDays .cal-day'); await page.waitForTimeout(800); }
  else { await page.evaluate(() => { const s = document.getElementById('ovsTall'); if (s) window.scrollTo(0, Math.max(0, s.getBoundingClientRect().top + scrollY - 300)); }); await page.waitForTimeout(500); }
  await page.screenshot({ path: path.join(RAA, panel + '.png') });
  if (feil.length) console.log('pageerror', panel, feil);
  await ctx.close();
}
await dash('oversikt');
await dash('vekst');
await dash('kalender');
await browser.close(); server.close();

for (const n of ['booking', 'oversikt', 'kalender', 'vekst']) {
  const ut = path.join(UT, `TESTDATA-${n}.webp`);
  const sone = await tilWebp(sharp, path.join(RAA, n + '.png'), ut);
  const sig = fs.readFileSync(ut).subarray(8, 12).toString();
  console.log(n, fs.statSync(ut).size, 'byte', sig, JSON.stringify(sone));
}
console.log('kall mot prod (blokkert):', prod);

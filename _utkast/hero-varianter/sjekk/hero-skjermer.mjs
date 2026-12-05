// Engangsskript: ferske skjermbilder (390×844 @2x) av det EKTE produktet til hero-utkastet.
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

const UT = process.argv[2]; fs.mkdirSync(UT, { recursive: true });
const RAA = path.join(UT, 'raa'); fs.mkdirSync(RAA, { recursive: true });
const W = 390, H = 844;
let prod = 0;
const browser = await chromium.launch();

// ── 1) Bookingsiden ──
{
  const srv = await startV2Server();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  page.on('request', q => { if (q.url().includes('trybarberhq.com')) prod++; });
  await gaaTil(page, srv.base, 'forside-valgt');
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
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
const bk = (id, name, service, startZ, min, pris) => { const s = new Date(startZ); return { id: String(id), name, service, start: s.toISOString(), end: new Date(s.getTime() + min * 60000).toISOString(), status: 'bekreftet', kilde: 'bookingside', price_nok: pris, price_label: pris + ' kr' }; };
const BOOKINGER = [
  bk(1, 'Ola Nordmann', 'Saksklipp', '2026-12-08T08:00:00Z', 30, 399),
  bk(2, 'Jonas Berg', 'Skinfade', '2026-12-08T09:30:00Z', 30, 350),
  bk(3, 'Emre Yilmaz', 'Skinfade + skjegg', '2026-12-08T10:30:00Z', 45, 500),
  bk(4, 'Theo Nilsen', 'Barneklipp', '2026-12-08T12:00:00Z', 30, 300),
  bk(5, 'Karim Haddad', 'Skinfade', '2026-12-08T13:00:00Z', 30, 350),
  bk(6, 'Sindre Holm', 'Saksklipp', '2026-12-08T14:30:00Z', 30, 399),
  bk(7, 'Magnus Lie', 'Skinfade', '2026-12-09T09:00:00Z', 30, 350),
  bk(8, 'Adam Nyborg', 'Saksklipp', '2026-12-09T11:00:00Z', 30, 399),
  bk(9, 'Elias Rud', 'Skinfade', '2026-12-09T13:30:00Z', 30, 350),
  bk(10, 'Vetle Aune', 'Saksklipp', '2026-12-10T10:00:00Z', 30, 399),
  bk(11, 'Iver Strand', 'Skinfade + skjegg', '2026-12-10T12:00:00Z', 45, 500),
  bk(12, 'Marcus Olsen', 'Skinfade', '2026-12-11T09:30:00Z', 30, 350),
  bk(13, 'Kasper Lie', 'Barneklipp', '2026-12-11T11:00:00Z', 30, 300),
  bk(14, 'Noah Bakke', 'Saksklipp', '2026-12-11T14:00:00Z', 30, 399),
  bk(15, 'Filip Dahl', 'Skinfade', '2026-12-12T09:00:00Z', 30, 350),
  bk(16, 'Henrik Moe', 'Skinfade', '2026-12-12T10:00:00Z', 30, 350),
  bk(17, 'Oskar Lund', 'Saksklipp', '2026-12-12T11:00:00Z', 30, 399),
  bk(18, 'Lars Berge', 'Skinfade', '2026-12-07T10:00:00Z', 30, 350),
  bk(19, 'Mats Vik', 'Saksklipp', '2026-12-07T13:00:00Z', 30, 399),
];
const SVC = { hoved: [['s1', 'Skinfade', 30, 350], ['s2', 'Saksklipp', 30, 399], ['s3', 'Barneklipp', 30, 300]].map(([id, name, duration, price], i) => ({ id, name, duration, price, sort: i })), tillegg: [] };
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
    if (p === '/api/dashboard/hours') return J([1,2,3,4,5,6].map(wd => ({ weekday: wd, is_closed: false, open_time: '09:00', close_time: '17:00', breaks: [] })).concat([{ weekday: 0, is_closed: true }]));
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
  await sharp(path.join(RAA, n + '.png')).webp({ quality: 82 }).toFile(ut);
  const sig = fs.readFileSync(ut).subarray(8, 12).toString();
  console.log(n, fs.statSync(ut).size, 'byte', sig);
}
console.log('kall mot prod (blokkert):', prod);

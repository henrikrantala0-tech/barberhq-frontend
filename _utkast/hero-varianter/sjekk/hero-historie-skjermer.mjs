// Engangsskript: skjermbildene til hero-historien (390×844 @2x) — SAMME testdata i alle tre mobilene:
// demobarberen Grand Barber, kunden Marcus booker Skinfade fredag 25. september 2026 kl. 11:00 (klokka står 07:31).
//   booking:  forside → forside-valgt (Skinfade) → dag (fredag valgt, klokkeslettene) → tid (11:00 valgt) → kvittering («Timen er bekreftet»)
//   kalender: før / etter (Marcus 11:00 Skinfade lagt inn)
//   oversikt: før / etter (Marcus i dagens liste)
// Skriver webp til _utkast/hero-varianter/telefon/skjermer/historie/ og posisjonene til telefon/historie-data.js.
// TESTDATA. Alle /api besvares lokalt; ingenting når api.trybarberhq.com (telles).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const REPO = 'C:/Users/henri/Desktop/barberhq-frontend';
const require = createRequire(REPO + '/package.json');
const { chromium } = require('playwright');
const sharp = require('sharp');
const { startV2Server, gaaTil, DEMO_DATO, DEMO_TID } = await import(pathToFileURL(REPO + '/tools/render/fixtures/v2-fasit.mjs').href);

const UT = REPO + '/_utkast/hero-varianter/telefon/skjermer/historie';
const RAA = process.argv[2]; fs.mkdirSync(UT, { recursive: true }); fs.mkdirSync(RAA, { recursive: true });
const W = 390, H = 844;
const rel = r => ({ x: +(r.x / W * 100).toFixed(2), y: +(r.y / H * 100).toFixed(2), w: +(r.width / W * 100).toFixed(2), h: +(r.height / H * 100).toFixed(2) });
const data = { kilde: 'TESTDATA — Grand Barber, Marcus, Skinfade, fredag 25. september 2026 kl. 11:00', booking: {}, kalender: {}, oversikt: {} };
let prod = 0;
const browser = await chromium.launch();

// ── Bookingsiden ──
{
  const srv = await startV2Server();
  const ny = async () => { const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 }); p.on('request', q => { if (q.url().includes('trybarberhq.com')) prod++; }); return p; };
  let p = await ny();
  await gaaTil(p, srv.base, 'forside'); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
  await p.screenshot({ path: `${RAA}/booking-forside.png` });
  data.booking.trykkSkinfade = rel(await p.locator('#front-services .service[data-id="svc-skinfade"]').boundingBox());
  await p.click('#front-services .service[data-id="svc-skinfade"]'); await p.waitForTimeout(500); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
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

const NAA = new Date('2026-09-25T05:31:00Z');   // fredag 25.9.2026 07:31 Oslo (CEST), rett etter at Marcus booket
const bk = (id, name, service, startZ, min, pris, extra = {}) => { const s = new Date(startZ); return { id: String(id), name, service, start: s.toISOString(), end: new Date(s.getTime() + min * 60000).toISOString(), status: 'bekreftet', kilde: 'bookingside', price_nok: pris, price_label: pris + ' kr', ...extra }; };
// Dagens timer ligger på klokkeslettene bookingsiden IKKE tilbyr (fixturens ledige tider: 11:00, 11:30, 13:30–18:30, 20:00, 20:30, 21:00, 22:30),
// så bookingsiden og dashbordet forteller det samme. Fredag 25.9 (CEST = UTC+2).
const ANDRE = [
  bk(1, 'Jonas Berg', 'Skinfade + Skjegg', '2026-09-25T08:00:00Z', 45, 500),   // 10:00–10:45
  bk(3, 'Emre Yilmaz', 'Saksklipp', '2026-09-25T10:00:00Z', 30, 399),          // 12:00
  bk(4, 'Theo Nilsen', 'BarneKlipp', '2026-09-25T10:30:00Z', 30, 300),         // 12:30
  bk(5, 'Karim Haddad', 'Skinfade', '2026-09-25T11:00:00Z', 30, 350),          // 13:00
  bk(12, 'Sindre Holm', 'Skinfade + Skjegg', '2026-09-25T17:00:00Z', 45, 500), // 19:00–19:45
  bk(13, 'Oskar Lund', 'Saksklipp', '2026-09-25T19:30:00Z', 30, 399),          // 21:30
  bk(14, 'Filip Dahl', 'Skinfade', '2026-09-25T20:00:00Z', 30, 350),           // 22:00
  bk(6, 'Magnus Lie', 'Skinfade', '2026-09-27T09:00:00Z', 30, 350),
  bk(7, 'Adam Nyborg', 'Saksklipp', '2026-09-28T11:00:00Z', 30, 399),
  bk(8, 'Elias Rud', 'Skinfade', '2026-09-28T13:30:00Z', 30, 350),
  bk(9, 'Vetle Aune', 'Saksklipp', '2026-09-29T10:00:00Z', 30, 399),
  bk(10, 'Iver Strand', 'Skinfade', '2026-09-30T12:00:00Z', 30, 350),
  bk(11, 'Noah Bakke', 'BarneKlipp', '2026-10-01T09:30:00Z', 30, 300),
];
const MARCUS = bk(2, 'Marcus', 'Skinfade', '2026-09-25T09:00:00Z', 30, 350, { phone: '+4790000000', created_at: '2026-09-25T05:30:40Z' });
const dagS = d => { const x = new Date(Date.UTC(2026, 8, 25)); x.setUTCDate(x.getUTCDate() - d); return x.toISOString().slice(0, 10); };
const daily = [];
for (let d = 89; d >= 1; d--) { const wd = new Date(dagS(d) + 'T12:00:00Z').getUTCDay(); if (wd === 6) continue;   // lørdag stengt, som bookingsiden
  const trend = 1 + (89 - d) / 140; const sv = [1.2, 0.8, 1, 0.9, 1.15, 1.3][wd] || 1;
  const kr = Math.round(1500 * trend * sv / 50) * 50; const count = Math.max(1, Math.round(kr / 370)); daily.push({ day: dagS(d), revenue: kr, count, new: Math.round(count / 4), returning: count - Math.round(count / 4) }); }
const MONTHS = [ { ym:'2026-04', klipp:70, customers:50, nye:20 }, { ym:'2026-05', klipp:86, customers:58, nye:18 }, { ym:'2026-06', klipp:101, customers:66, nye:17 },
  { ym:'2026-07', klipp:118, customers:75, nye:15 }, { ym:'2026-08', klipp:134, customers:84, nye:16 }, { ym:'2026-09', klipp:112, customers:74, nye:12 } ];
const STATS = { daily, months: MONTHS, months_with_data: MONTHS.map(m => m.ym), completed_all_time: 621, kommer_tilbake: { tilbake: 34, av: 46 },
  record_customers_month: { ym: '2026-08', customers: 84 }, current_week_revenue: 7300, best_week_revenue: 15800, best_week_start: '2026-08-24', weekly_revenue: [] };
const HOURS = [1,2,3,4,5,0].map(wd => ({ weekday: wd, is_closed: false, open_time: '10:00', close_time: '23:00', breaks: [] })).concat([{ weekday: 6, is_closed: true }]);
const SVC = { hoved: [['svc-skinfade', 'Skinfade', 30, 350], ['svc-saksklipp', 'Saksklipp', 30, 399], ['svc-barn', 'BarneKlipp', 30, 300]].map(([id, name, duration, price], i) => ({ id, name, duration, price, sort: i })), tillegg: [{ id: 'svc-skjegg', name: 'Skjegg', duration: 15, price: 150, sort: 0 }] };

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
    if (p === '/api/dashboard/profile') return J({ hasPassword: true, name: 'Grand Barber', shop: 'Grand Barber', email: 'test@example.no', slug: 'grand-barber', grafstil: 'gradient' });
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
  let rect = null;
  if (flate === 'kalender') {
    await page.click('#calOpenUpcoming'); await page.waitForSelector('#calDays .cal-day'); await page.waitForTimeout(700);
    // Rull tidslinja så 09:30 står øverst (dagens timer synes).
    await page.evaluate(() => { const sc = document.querySelector('.cal-scroll'), ax = [...document.querySelectorAll('#calAxis *')].find(e => e.textContent.trim() === '09:30');
      if (sc && ax) sc.scrollTop += ax.getBoundingClientRect().top - sc.getBoundingClientRect().top - 6; });
    await page.waitForTimeout(300);
    if (medMarcus) rect = await page.evaluate(() => { const b = [...document.querySelectorAll('.cal-block')].find(e => /Marcus/.test(e.textContent)); const r = b && b.getBoundingClientRect(); return r && { x: r.x, y: r.y, width: r.width, height: r.height }; });
  } else {
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
    if (medMarcus) rect = await page.evaluate(() => { const rad = [...document.querySelectorAll('.kom-rad, .up-row')].find(e => /Marcus/.test(e.textContent)); const r = rad && rad.getBoundingClientRect(); return r && { x: r.x, y: r.y, width: r.width, height: r.height }; });
  }
  await page.screenshot({ path: `${RAA}/${flate}-${medMarcus ? 'etter' : 'for'}.png` });
  if (feil.length) console.log('pageerror', flate, feil);
  await ctx.close();
  return { kpi, rect };
}
const kf = await dash('kalender', false), ke = await dash('kalender', true);
const of = await dash('oversikt', false), oe = await dash('oversikt', true);
data.kalender.ny = ke.rect && rel(ke.rect);
data.oversikt.ny = oe.rect && rel(oe.rect);
data.oversikt.kpiUendret = of.kpi === oe.kpi && kf.kpi === ke.kpi;
await browser.close(); server.close();

for (const f of fs.readdirSync(RAA).filter(f => f.endsWith('.png'))) {
  const ut = path.join(UT, 'TESTDATA-' + f.replace('.png', '.webp'));
  await sharp(path.join(RAA, f)).webp({ quality: 82 }).toFile(ut);
  console.log(f, fs.statSync(ut).size, fs.readFileSync(ut).subarray(8, 12).toString());
}
fs.writeFileSync(REPO + '/_utkast/hero-varianter/telefon/historie-data.js',
  '// GENERERT av engangsskriptet hero-historie-skjermer.mjs (scratchpad) — posisjoner i % av skjermbildet (390×844).\n' +
  '// ' + data.kilde + '\nwindow.bhqHistorieData = ' + JSON.stringify(data, null, 1) + ';\n');
console.log(JSON.stringify(data, null, 1));
console.log('KPI før/etter:', of.kpi, '||', oe.kpi);
console.log('kall mot prod (blokkert):', prod);

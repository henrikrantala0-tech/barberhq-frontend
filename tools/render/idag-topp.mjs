// tools/render/idag-topp.mjs — hovedkortet i I DAG: toppen av navnet flukter med toppen av sifrene i klokkeslettet (03.12.2026).
//   node tools/render/idag-topp.mjs            (FALLBACK=1: slår av text-box og bruker @supports not-fallbacken — eldre iOS/Firefox)
// Sjekker (exit 1 ved feil), 320/375 × kort/langt navn (1–3 linjer) × med/uten tjeneste: |navn − sifre| ≤ 0,5 px med text-box,
// ≤ 1 px i fallback. Skjermbilder: .render-ut/idag-topp/TESTDATA-*.png
// Toppen av sifrene = baseline − measureText(sifrene).actualBoundingBoxAscent; toppen av navnet = første linjes baseline −
// versalhøyden (measureText('H')). Baseline måles med et 0×0 inline-block på linja. Alt under /api/** mockes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = process.env.ROOT || path.resolve(import.meta.dirname, '../../site'), OUT = process.env.OUT || path.resolve(import.meta.dirname, '../../.render-ut/idag-topp'),
  TAG = process.env.TAG || 'na', FALLBACK = !!process.env.FALLBACK;
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json', '.webp':'image/webp' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;
const NAA = new Date('2026-12-03T09:20:00Z');
const BILLING = { subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', sidemal: 'v2',
  publisert_at: '2026-11-01T10:00:00Z', needs_attention: false, cancel_at_period_end: false, current_period_end: '2026-12-27T00:00:00Z', sms_pakke_kan_kjopes: false };
const NAVN = { kort: 'Daniel Ruud', langt: 'Kristoffer Andreassen-Bakkevold' };
const browser = await chromium.launch(); const rader = []; let prod = 0; const errs = [];
for (const bredde of [320, 375]) for (const [nk, navn] of Object.entries(NAVN)) for (const svc of [true, false]) {
  const ctx = await browser.newContext({ viewport: { width: bredde, height: 700 }, deviceScaleFactor: 2, colorScheme: 'dark', reducedMotion: 'reduce', timezoneId: 'Europe/Oslo', hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await page.clock.setFixedTime(NAA); page.on('pageerror', e => errs.push(e.message));
  const b = { id: '00000000-0000-4000-8000-000000000001', name: navn, service: svc ? 'Skin fade' : null, start: '2026-12-03T10:00:00Z', end: '2026-12-03T10:40:00Z',
    status: 'bekreftet', kilde: 'bookingside', phone: '+4791234567', price_nok: 450, price_label: '450 kr', created_at: '2026-11-20T10:00:00Z' };
  await page.route(u => { const x = new URL(u); return x.hostname === 'api.trybarberhq.com' && !x.pathname.startsWith('/api/'); }, r => { prod++; return r.abort(); });
  await page.route('**/api/**', route => { const req = route.request(), p = new URL(req.url()).pathname;
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/oversikt/sett') return J({ forrige: null, sett: NAA.toISOString() });
    if (req.method() !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/billing/status') return J(BILLING);
    if (p === '/api/dashboard/profile') return J({ hasPassword: true, name: 'Test', shop: 'Testsalong', email: 't@example.no', slug: 'testsalong' });
    if (p === '/api/dashboard/stats') return J({ daily: [], months: [], months_with_data: [], completed_all_time: 0, record_customers_month: null, weekly_revenue: [] });
    if (p === '/api/dashboard/bookings') return J([b]);
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: null, antall: 0, vis_banner: false });
    if (/date-overrides/.test(p)) return J({ overrides: [] });   // backendens form
    return J(/images|recent|referrals|winback|customers|hours/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#idagInnhold .idag-neste', { timeout: 15000 }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  if (FALLBACK) await page.evaluate(() => {   // simuler en nettleser uten text-box: slå det av og bruk @supports not-reglene ubetinget
    let inn = '';
    for (const ss of document.styleSheets) { let rs; try { rs = ss.cssRules; } catch (e) { continue; }
      for (const r of rs) if (r instanceof CSSSupportsRule && /not\s*\(text-box/.test(r.conditionText)) for (const x of r.cssRules) inn += x.cssText + '\n'; }
    const st = document.createElement('style'); st.textContent = '.idag-tid,.idag-navn{text-box:normal!important}\n' + inn; document.head.appendChild(st); window.__fallbackRegler = inn; });
  const m = await page.evaluate(() => {
    const tid = document.querySelector('.idag-tid'), navn = document.querySelector('.idag-navn');
    const base = el => { const s = document.createElement('span'); s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.insertBefore(s, el.firstChild); const y = s.getBoundingClientRect().bottom; s.remove(); return y; };
    const ctx = document.createElement('canvas').getContext('2d');
    const asc = (el, tekst) => { const c = getComputedStyle(el); ctx.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; return ctx.measureText(tekst).actualBoundingBoxAscent; };
    const sifreTopp = base(tid) - asc(tid, tid.textContent.replace(/\D/g, ''));
    const navnTopp = base(navn) - asc(navn, 'H');
    const r = document.createRange(); r.selectNodeContents(navn); const tops = [...r.getClientRects()].map(x => Math.round(x.top));
    return { sifreTopp: Math.round(sifreTopp * 10) / 10, navnTopp: Math.round(navnTopp * 10) / 10, avvik: Math.round((navnTopp - sifreTopp) * 10) / 10,
      navnLinjer: new Set(tops).size, textBox: CSS.supports('text-box', 'trim-both cap alphabetic'), fallback: window.__fallbackRegler || null };
  });
  rader.push({ tag: TAG + (FALLBACK ? ' (fallback)' : ''), bredde, navn: nk, tjeneste: svc ? 'ja' : 'nei', linjer: m.navnLinjer, sifreTopp: m.sifreTopp, navnTopp: m.navnTopp, 'navn − sifre (px)': m.avvik, textBox: m.textBox });
  if (svc) { const r = await page.$eval('#ovsIdag', e => { const b = e.getBoundingClientRect(); return { y: b.top + scrollY, h: Math.min(b.height, 260) }; });
    await page.screenshot({ path: path.join(OUT, `TESTDATA-${TAG}${FALLBACK ? '-fallback' : ''}-${bredde}-${nk}.png`), clip: { x: 0, y: r.y, width: bredde, height: r.h } }); }
  if (m.fallback && bredde === 320 && nk === 'kort' && svc) console.log('fallback-regler:', m.fallback.trim().replace(/\n/g, ' | '));
  await ctx.close();
}
await browser.close(); server.close();
console.table(rader); console.log(JSON.stringify({ prod, pageerror: errs }));
const grense = FALLBACK ? 1 : 0.5, feil = rader.filter(r => Math.abs(r['navn − sifre (px)']) > grense);
console.log(feil.length || errs.length || prod ? `✗ ${feil.length} over ${grense} px, ${errs.length} pageerror, ${prod} prod` : `OK ✓ navnet flukter med sifrene (≤ ${grense} px) i alle ${rader.length}`);
process.exit(feil.length || errs.length || prod ? 1 : 0);

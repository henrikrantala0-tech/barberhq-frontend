// tools/render/kom-dagskille.mjs — «Senere i dag»-boksen på Oversikt: dagene skilles med overskrift + hel strek (Henrik 03.12.2026).
//
//   node tools/render/kom-dagskille.mjs
//
// Verifiserer (måler), 320/375:
//   • INGEN merking på radene (ingen prikk, ingen ::before på klokkeslettet, aria-label uendret); klokkeslettene står på linje
//   • dagsoverskriftene har samme stil som «Senere i dag» (størrelse, vekt, farge); hver ny dag har ekstra luft over (padding-top
//     større enn den første) og en HEL strek over — fra rammekant til rammekant (boksens innvendige bredde)
//   • neste dag heter «I morgen»; dager etter beholder datoen; første gruppe heter fortsatt «Senere i dag»
//   • ingen sticky overskrift; boksen ellers uendret: max-height 276 px (var 232, én rad mer 03.12.2026), overflow-y auto, egen scroll, ingen vannrett scroll i boksen
//   • ingen vannrett overflow, ingen pageerror, ingen request mot prod (alt under /api/** mockes)
// Skjermbilder: .render-ut/kom-dagskille/TESTDATA-<bredde>-{topp,i-morgen}.png
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/kom-dagskille');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

const NAA = new Date('2026-12-03T09:20:00Z');   // torsdag 3.12.2026 10:20 Oslo
const UUID = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
let n = 1;
const bk = (name, service, startZ, min) => { const s = new Date(startZ); return { id: UUID(n++), name, service, start: s.toISOString(), end: new Date(s.getTime() + min * 60000).toISOString(),
  status: 'bekreftet', kilde: 'bookingside', phone: '+4791234567', price_nok: 350, price_label: '350 kr', created_at: '2026-11-20T10:00:00Z' }; };
const BOOKINGER = [
  bk('Jonas Berg', 'Klipp', '2026-12-03T08:00:00Z', 30),                       // passert i dag (Siste bookinger)
  bk('Ali Hassan', 'Skin fade', '2026-12-03T10:00:00Z', 40),                   // neste (I DAG, stort)
  bk('Markus Lie', 'Klipp', '2026-12-03T11:00:00Z', 30), bk('Emil Nordby', 'Skjegg', '2026-12-03T12:30:00Z', 20),
  bk('Kristian Aas', 'Klipp + skjegg', '2026-12-03T14:00:00Z', 45), bk('Daniel Ruud', 'Klipp', '2026-12-03T15:30:00Z', 30),
  bk('Thomas Bakke', 'Klipp', '2026-12-04T08:00:00Z', 30), bk('Ola Nordmann', 'Skin fade', '2026-12-04T09:00:00Z', 40),
  bk('Per Hansen', 'Skjegg', '2026-12-04T11:00:00Z', 20), bk('Sindre Moe', 'Klipp', '2026-12-04T13:00:00Z', 30),
  bk('Henrik Dahl', 'Klipp', '2026-12-05T09:00:00Z', 30), bk('Andreas Arnesen', 'Skin fade', '2026-12-05T10:00:00Z', 40),
  bk('Jonas Berg', 'Klipp', '2026-12-07T09:00:00Z', 30),
];
const BILLING = { subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', sidemal: 'v2',
  publisert_at: '2026-11-01T10:00:00Z', needs_attention: false, cancel_at_period_end: false, current_period_end: '2026-12-27T00:00:00Z', sms_pakke_kan_kjopes: false };

let prod = 0;
const browser = await chromium.launch();
const rapport = []; let feil = 0;
const sjekk = (ok, navn, detalj = '') => { rapport.push({ sjekk: navn, resultat: ok ? 'OK ✓' : '✗ ' + String(detalj).slice(0, 220) }); if (!ok) feil++; };

for (const bredde of [320, 375]) {
  const ctx = await browser.newContext({ viewport: { width: bredde, height: bredde === 320 ? 568 : 812 }, deviceScaleFactor: 2, colorScheme: 'dark', reducedMotion: 'reduce', timezoneId: 'Europe/Oslo', hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); await page.clock.setFixedTime(NAA);
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(u => { const x = new URL(u); return x.hostname === 'api.trybarberhq.com' && !x.pathname.startsWith('/api/'); }, r => { prod++; return r.abort(); });
  await page.route('**/api/**', route => { const req = route.request(), u = new URL(req.url()), p = u.pathname;
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/oversikt/sett') return J({ forrige: null, sett: NAA.toISOString() });
    if (req.method() !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/billing/status') return J(BILLING);
    if (p === '/api/dashboard/profile') return J({ hasPassword: true, name: 'Test', shop: 'Testsalong', email: 't@example.no', slug: 'testsalong' });
    if (p === '/api/dashboard/stats') return J({ daily: [], months: [], months_with_data: [], completed_all_time: 142, record_customers_month: null, weekly_revenue: [] });
    if (p === '/api/dashboard/bookings') return J(BOOKINGER);
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 0, vis_banner: false });
    if (/date-overrides/.test(p)) return J({ overrides: [] });   // backendens form
    return J(/images|recent|referrals|winback|customers|hours/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#komBoks .kom-rad', { timeout: 15000 }); await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const boks = document.getElementById('komBoks'), br = boks.getBoundingClientRect(), cs = getComputedStyle(boks);
    const rader = [...boks.querySelectorAll('.kom-rad')].map(r => { const t = r.querySelector('.up-time'), p = getComputedStyle(t, '::before'), tr = t.getBoundingClientRect();
      return { tid: t.textContent, venstre: Math.round(tr.left * 10) / 10, merke: p.content !== 'none' && p.content !== 'normal', aria: r.getAttribute('aria-label') }; });
    const dager = [...boks.querySelectorAll('.kom-dag')].map(d => { const c = getComputedStyle(d);
      return { tekst: d.textContent, pos: c.position, stil: [c.fontSize, c.fontWeight, c.color].join(' '), luft: parseFloat(c.paddingTop) }; });
    const grupper = [...boks.querySelectorAll('.kom-gruppe')].slice(1).map(g => { const r = g.getBoundingClientRect(), c = getComputedStyle(g);
      return { strek: c.borderTopWidth + ' ' + c.borderTopStyle, venstre: Math.round(r.left - br.left - boks.clientLeft), bredde: Math.round(r.width), inne: boks.clientWidth }; });
    return { rader, dager, grupper, maxH: cs.maxHeight, ov: cs.overflowY, vannrett: boks.scrollWidth - boks.clientWidth, ow: document.documentElement.scrollWidth - innerWidth };
  });
  sjekk(m.rader.length > 0 && m.rader.every(r => !r.merke && !/i dag/.test(r.aria)), `${bredde}: ingen merking på radene (ingen prikk, aria-label uendret)`, JSON.stringify(m.rader.filter(r => r.merke || /i dag/.test(r.aria))));
  sjekk(new Set(m.rader.map(r => r.venstre)).size === 1, `${bredde}: klokkeslettene står på linje`, JSON.stringify([...new Set(m.rader.map(r => r.venstre))]));
  sjekk(m.dager.every(d => d.stil === m.dager[0].stil), `${bredde}: dagsoverskriftene har samme stil som «Senere i dag»`, JSON.stringify(m.dager.map(d => [d.tekst, d.stil])));
  sjekk(m.dager.slice(1).every(d => d.luft > m.dager[0].luft + 6), `${bredde}: ekstra luft over hver ny dag`, JSON.stringify(m.dager.map(d => [d.tekst, d.luft])));
  sjekk(m.grupper.length === 3 && m.grupper.every(g => g.strek === '1px solid' && g.venstre === 0 && g.bredde === g.inne), `${bredde}: hel strek over hver ny dag (rammekant til rammekant)`, JSON.stringify(m.grupper));
  sjekk(m.vannrett <= 0, `${bredde}: ingen vannrett scroll i boksen`, m.vannrett);
  sjekk(m.dager.map(d => d.tekst).join('|') === 'Senere i dag|I morgen|Lørdag 5. des|Mandag 7. des', `${bredde}: «Senere i dag», «I morgen», så datoene`, m.dager.map(d => d.tekst).join('|'));
  sjekk(m.dager.every(d => d.pos !== 'sticky' && d.pos !== 'fixed'), `${bredde}: ingen sticky overskrift`, JSON.stringify(m.dager.map(d => d.pos)));
  sjekk(m.maxH === '276px' && m.ov === 'auto', `${bredde}: boksen max-height 276 px (én rad mer enn 232, 03.12.2026), egen scroll`, JSON.stringify([m.maxH, m.ov]));
  sjekk(m.ow <= 0, `${bredde}: ingen vannrett overflow`, m.ow);
  const skudd = async navn => { await page.mouse.move(0, 0); const r = await page.evaluate(() => { const e = document.getElementById('ovsIdag').getBoundingClientRect(); return { y: e.top + scrollY, h: e.height }; });
    await page.screenshot({ path: path.join(OUT, `TESTDATA-${bredde}-${navn}.png`), fullPage: true, clip: { x: 0, y: r.y, width: bredde, height: Math.ceil(r.h) } }); };
  await skudd('topp');
  await page.evaluate(() => { const b = document.getElementById('komBoks'), d = [...b.querySelectorAll('.kom-dag')].find(x => x.textContent === 'I morgen');
    b.scrollTop = d.offsetTop - 70; });
  await page.waitForTimeout(150); await skudd('i-morgen');
  sjekk(errs.length === 0, `${bredde}: ingen pageerror`, errs.join(' | '));
  await ctx.close();
}
sjekk(prod === 0, 'ingen request mot prod', prod);
await browser.close(); server.close();
console.table(rapport); console.log(`\n${rapport.length - feil}/${rapport.length} OK · ${OUT}`);
process.exit(feil ? 1 : 0);

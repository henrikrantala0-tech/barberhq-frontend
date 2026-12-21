// tools/render/bunn-nav.mjs — bunnmenyen på mobil (≤719 px): står fast, og plassen til den reserveres ÉTT sted (02.12.2026).
//
//   node tools/render/bunn-nav.mjs
//
// Verifiserer (måler, ikke bare bilde), på 320/375/402 i telefonhøyde:
//   • .bunn-nav er position:fixed, bunnen = vinduets bunn, også på en kort fane (sticky fulgte dokumentet når iOS bouncet)
//   • scrollet helt ned, på ALLE fem fanene: siste synlige innhold slutter 24–32 px over menyen (før: 88 px på Oversikt —
//     baren tok egen plass i flyten OG panelet hadde --bunn-nav-h i bunnpadding), og ingenting ligger bak menyen
//   • Oversikt med mange bookinger (Siste bookinger med dagsrader, uten egen scroll) og med bare én
//   • ingen vannrett overflow, ingen pageerror, INGEN request mot prod (alt under /api/** mockes)
// Skjermbilder (vinduet, ikke fullPage — det menyen faktisk står over): .render-ut/bunn-nav/TESTDATA-*.png
//   ROOT=<kopi av site/> OUT=<mappe> node tools/render/bunn-nav.mjs   → mål en annen versjon (f.eks. før endringen)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';

const ROOT = process.env.ROOT || path.resolve(import.meta.dirname, '../../site');
const OUT  = process.env.OUT  || path.resolve(import.meta.dirname, '../../.render-ut/bunn-nav');
const KREV = !process.env.ROOT;   // mot en annen versjon: bare rapporter tallene
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.webp':'image/webp',
               '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

const NAA = new Date('2026-12-02T12:20:00Z');   // onsdag 2.12.2026 13:20 Oslo
const PROFIL = { hasPassword: true, name: 'Test', shop: 'Testsalong', email: 't@example.no', slug: 'testsalong' };
const BILLING = { subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription',
  sidemal: 'v2', publisert_at: '2026-11-20T10:00:00Z', trial_start_at: null, trial_days_left: null, trial_ends_at: null, days_left: null,
  needs_attention: false, attention_grunn: null, cancel_at_period_end: false, current_period_end: '2026-12-27T00:00:00Z', sms_pakke_kan_kjopes: false };
const UUID = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const bk = (n, name, service, startZ, min, pris, x = {}) => { const s = new Date(startZ); return { id: UUID(n), name, service, start: s.toISOString(),
  end: new Date(s.getTime() + min * 60000).toISOString(), status: 'bekreftet', kilde: 'bookingside', phone: '+4791234567',
  price_nok: pris, price_label: pris + ' kr', created_at: '2026-11-01T10:00:00Z', ...x }; };
const NAVN = ['Jonas Berg', 'Ali Hassan', 'Markus Lie', 'Emil Nordby', 'Kristian Aas', 'Daniel Ruud', 'Thomas Bakke', 'Henrik Dahl', 'Oskar Strand', 'Sindre Moe'];
function mange() {   // 3 passerte timer per dag de siste 12 dagene + noen kommende → Siste bookinger får dagsrader
  const l = []; let n = 1;
  for (let d = 0; d < 12; d++) for (const t of [8, 10, 11]) {
    const s = new Date(Date.UTC(2026, 11, 2 - d, t, 0)); if (s >= NAA) continue;
    l.push(bk(n, NAVN[n % NAVN.length], n % 2 ? 'Skin fade' : 'Klipp', s.toISOString(), 40, n % 2 ? 450 : 350)); n++;
  }
  l.push(bk(90, 'Per Hansen', 'Klipp', '2026-12-02T14:00:00Z', 30, 350), bk(91, 'Ola Nordmann', 'Skjegg', '2026-12-03T09:00:00Z', 20, 200));
  return l;
}
const HOURS = [1, 2, 3, 4, 5].map(wd => ({ weekday: wd, is_closed: false, open_time: '10:00', close_time: '18:00', breaks: [] }))
  .concat([{ weekday: 6, is_closed: false, open_time: '10:00', close_time: '16:00', breaks: [] }, { weekday: 0, is_closed: true, open_time: null, close_time: null, breaks: [] }]);
const dag = (d, revenue, count) => ({ day: d, revenue, count, new: 1, returning: count - 1 });
const STATS_MANGE = { daily: [dag('2026-11-24', 2100, 5), dag('2026-11-26', 900, 2), dag('2026-11-30', 1350, 3), dag('2026-12-01', 1150, 3)],
  months: [{ ym: '2026-10', customers: 27 }, { ym: '2026-11', customers: 22 }, { ym: '2026-12', customers: 2 }],
  months_with_data: ['2026-10', '2026-11', '2026-12'], completed_all_time: 142, record_customers_month: { ym: '2026-10', customers: 27 },
  current_week_revenue: 2500, best_week_revenue: 6000, best_week_start: '2026-09-07', weekly_revenue: [] };
const STATS_EN = { daily: [dag('2026-12-01', 450, 1)], months: [{ ym: '2026-12', customers: 1 }], months_with_data: ['2026-12'], completed_all_time: 1,
  record_customers_month: null, current_week_revenue: 450, best_week_revenue: 0, best_week_start: null, weekly_revenue: [] };
const SCENARIO = {
  mange: { bookinger: mange, stats: STATS_MANGE },
  en:    { bookinger: () => [bk(1, 'Jonas Berg', 'Skin fade', '2026-12-01T09:00:00Z', 40, 450)], stats: STATS_EN },
};

let prod = 0;
const browser = await chromium.launch();
async function nySide(bredde, hoyde, sc) {
  const ctx = await browser.newContext({ viewport: { width: bredde, height: hoyde }, deviceScaleFactor: 2, colorScheme: 'dark',
    reducedMotion: 'reduce', timezoneId: 'Europe/Oslo', hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(NAA);
  await page.addInitScript(() => { try { localStorage.setItem('bhq-theme', 'dark'); } catch (e) {} });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.dismiss());
  await installerDinSideMock(page, { billing: { ...BILLING } });   // Din side (v2) + bilder/fonter; resten tar handleren under
  // Alt under /api/** besvares av mocken (også mot api.trybarberhq.com, som er API-basen fra localhost). Alt ANNET mot prod-hosten avbrytes og telles.
  await page.route(u => { const x = new URL(u); return x.hostname === 'api.trybarberhq.com' && !x.pathname.startsWith('/api/'); }, r => { prod++; return r.abort(); });
  const bookinger = sc.bookinger();
  await page.route(u => { const x = new URL(u); return x.pathname.startsWith('/api/') || x.hostname === 'api.trybarberhq.com'; }, async route => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname;
    if (p.startsWith('/api/dashboard/din-side') || p === '/api/dashboard/preview') return route.fallback();
    const J = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/oversikt/sett') return J({ forrige: null, sett: NAA.toISOString() });
    if (req.method() !== 'GET') return J({ ok: true });   // besvares lokalt, aldri videre
    if (p === '/api/dashboard/billing/status') return J(BILLING);
    if (p === '/api/dashboard/profile') return J(PROFIL);
    if (p === '/api/dashboard/stats') return J(sc.stats);
    if (p === '/api/dashboard/bookings') return J(bookinger);
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 0, vis_banner: false });
    if (p === '/api/dashboard/story/ledige-timer/data') return J({ tjenester: 2, har_ledige: true, apne_dager: 4, tilgjengelige_dager: 4, dager: [] });
    if (p === '/api/dashboard/loyalty') return J({ enabled: true, threshold: 10, pct: 100, participants: [], eligible: [], totals: { in_progress: 0, ready: 0, redeemed_month: 0, participants: 0, eligible: 0 } });
    if (p === '/api/dashboard/services') return J([{ id: 1, name: 'Klipp', duration_min: 30, price_nok: 350, active: true, sort_order: 0 },
      { id: 2, name: 'Skin fade', duration_min: 40, price_nok: 450, active: true, sort_order: 1 }]);
    if (p === '/api/dashboard/hours') return J(HOURS);
    if (p === '/api/dashboard/booking-settings') return J({ cluster_bookings: false, booking_horizon_days: 28 });
    if (p === '/api/dashboard/google/status') return J({ connected: false, scope_ok: true, missing_scopes: [] });
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/settings') return J({ sms_paaminnelse_enabled: true, sms_rebooking_enabled: false, rebooking_interval_days: 35, payment_methods: ['kort', 'vipps'] });
    return J(/images|recent|referrals|winback|customers|date-overrides|hours/.test(p) ? [] : {});
  });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#idagInnhold .idag-tom, #idagInnhold .idag-neste', { timeout: 15000 }).catch(async e => {
    const h = await page.evaluate(() => (document.getElementById('idagInnhold') || {}).innerHTML).catch(() => '?');
    throw new Error(`I DAG ble ikke tegnet (${bredde}px): ${String(h).slice(0, 200)} · pageerror: ${errs.join(' | ')}`); });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.waitForTimeout(700);
  return { ctx, page, errs };
}

// Siste synlige innhold i aktivt panel: tekst + elementer som faktisk maler (bilde/kontroll/flate/kant) — ikke padding-bokser.
// Klippes av forfedre med overflow ≠ visible (innholdet i en scrollboks under kanten teller ikke). Fixed-elementer telles ikke.
const MAAL = () => {
  const panel = document.querySelector('.panel.active'), nav = document.querySelector('.bunn-nav');
  const synligFarge = c => c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c);
  const klipp = (el, bunn) => { for (let a = el; a && a !== panel; a = a.parentElement) {
      const cs = getComputedStyle(a); if (cs.position === 'fixed') return -1;
      if (a !== el && (cs.overflowY !== 'visible' || cs.overflowX !== 'visible')) bunn = Math.min(bunn, a.getBoundingClientRect().bottom); }
    return bunn; };
  let maks = 0, hvem = '';
  const tell = (el, bunn) => { const b = klipp(el, bunn); if (b > maks) { maks = b; hvem = (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '')); } };
  const w = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  for (let t; (t = w.nextNode());) { if (!t.data.trim()) continue; const el = t.parentElement; if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = document.createRange(); r.selectNodeContents(t); const rs = [...r.getClientRects()].filter(x => x.height > 0); if (rs.length) tell(el, Math.max(...rs.map(x => x.bottom))); }
  for (const el of panel.querySelectorAll('*')) {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const cs = getComputedStyle(el); if (cs.position === 'fixed') continue;
    const r = el.getBoundingClientRect(); if (r.height < 1 || r.width < 1) continue;
    const maler = /^(IMG|SVG|CANVAS|INPUT|SELECT|TEXTAREA|BUTTON|IFRAME|VIDEO)$/i.test(el.tagName) || synligFarge(cs.backgroundColor) || cs.backgroundImage !== 'none'
      || (parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomStyle !== 'none' && synligFarge(cs.borderBottomColor));
    if (maler) tell(el, r.bottom);
  }
  // Reserverte statusplasser («Lagret ✓» i Tjenester står med opacity 0 til man endrer noe) er innhold: plassen holdes med vilje.
  for (const el of panel.querySelectorAll('.bk-status')) if (el.checkVisibility()) tell(el, el.getBoundingClientRect().bottom);
  const st = document.getElementById('dv2Status'), str = st && st.checkVisibility() && getComputedStyle(st).position === 'fixed' ? st.getBoundingClientRect() : null;
  const nr = nav.getBoundingClientRect(), ncs = getComputedStyle(nav);
  return { navPos: ncs.position, navTopp: Math.round(nr.top * 10) / 10, navBunn: Math.round(nr.bottom * 10) / 10, vindu: innerHeight,
    innholdBunn: Math.round(maks * 10) / 10, luft: Math.round((nr.top - maks) * 10) / 10, sist: hvem,
    statusLuft: str ? Math.round((str.top - maks) * 10) / 10 : null, statusBunn: str ? Math.round(str.bottom * 10) / 10 : null,
    overflow: document.documentElement.scrollWidth - innerWidth, scrollY: Math.round(scrollY), maxScroll: document.documentElement.scrollHeight - innerHeight };
};
async function tilBunns(page) {
  for (let i = 0; i < 3; i++) { await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(250); }
}

const rapport = []; let feil = 0;
const sjekk = (ok, navn, detalj = '') => { rapport.push({ sjekk: navn, resultat: ok ? 'OK ✓' : '✗ ' + String(detalj).slice(0, 220) }); if (!ok) feil++; };
const FANER = ['oversikt', 'vekst', 'tjenester', 'design', 'abonnement'];
const STR = [[320, 568], [375, 812], [402, 874]];
const tabell = [];

for (const [bredde, hoyde] of STR) {
  for (const navn of ['mange', 'en']) {
    const { ctx, page, errs } = await nySide(bredde, hoyde, SCENARIO[navn]);
    const faner = navn === 'mange' ? FANER : ['oversikt'];
    for (const fane of faner) {
      if (fane !== 'oversikt') { await page.click(`.bunn-nav .tab[data-panel="${fane}"]`); await page.waitForTimeout(900); }
      // Kort fane: menyen står nede også før man scroller (fixed, ikke avhengig av flyten)
      await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(100);
      const topp = await page.evaluate(MAAL);
      await tilBunns(page);
      const m = await page.evaluate(MAAL);
      tabell.push({ bredde, scenario: navn, fane, luft: m.luft, sist: m.sist, navPos: m.navPos, 'navBunn/vindu': `${m.navBunn}/${m.vindu}` });
      if (KREV) {
        const id = `${bredde} ${navn} ${fane}`;
        // Svevende meny (valg A, 21.12.2026): 12 px over vinduets bunn (ingen iPhone-kant her), samme sted øverst og nederst på siden.
        sjekk(m.navPos === 'fixed' && Math.abs(m.vindu - m.navBunn - 12) < 0.6 && Math.abs(topp.vindu - topp.navBunn - 12) < 0.6, `${id}: menyen fixed, 12 px over vinduets bunn (topp og bunn av siden)`, JSON.stringify({ topp: topp.navBunn, bunn: m.navBunn, v: m.vindu, pos: m.navPos }));
        if (fane === 'design') {   // Din side (v2) holder av plass til den FASTE statuslinja over menyen (dinside-v2.css, Henrik 12.11.2026)
          await page.evaluate(() => { const e = document.getElementById('dv2Status'); e.textContent = 'Lagret ✓'; e.className = 'dv2-status ok'; });
          const ms = await page.evaluate(MAAL);
          await page.evaluate(() => { const e = document.getElementById('dv2Status'); e.textContent = ''; e.className = 'dv2-status'; });
          tabell.push({ bredde, scenario: navn, fane: 'design + statuslinje', luft: ms.statusLuft, sist: ms.sist, navPos: ms.navPos, 'navBunn/vindu': `status ${ms.statusBunn} / nav ${ms.navTopp}` });
          sjekk(ms.statusLuft >= 24 && ms.statusLuft <= 40 && Math.abs(ms.navTopp - ms.statusBunn - 8) < 1.5, `${id}: med statuslinja synlig: innholdet 24–40 px over den, linja svever 8 px over menyen`, JSON.stringify(ms));
        } else sjekk(m.luft >= 24 && m.luft <= 33, `${id}: siste innhold 24–32 px over menyen`, `${m.luft} px (${m.sist})`);
        sjekk(m.innholdBunn <= m.navTopp, `${id}: ingenting bak menyen`, `${m.innholdBunn} > ${m.navTopp} (${m.sist})`);
        sjekk(m.overflow === 0, `${id}: ingen vannrett overflow`, m.overflow);
      }
      if (fane === 'oversikt' || fane === 'abonnement') {
        await page.mouse.move(0, 0);
        await page.screenshot({ path: path.join(OUT, `TESTDATA-${bredde}-${fane === 'oversikt' ? 'oversikt-' + navn : 'konto'}-bunn.png`) });
      }
    }
    if (navn === 'mange') {   // Siste bookinger har ingen egen scroll (dagsgrupper, 03.12.2026) — lista ligger rett på siden
      await page.click('.bunn-nav .tab[data-panel="oversikt"]'); await page.waitForTimeout(500);
      const sb = await page.evaluate(() => { const r = document.querySelector('#ovsSiste .siste-ramme'); if (!r) return null;
        const scroll = [r, ...r.querySelectorAll('*')].filter(e => { const c = getComputedStyle(e); return /(auto|scroll)/.test(c.overflowY) || c.maxHeight !== 'none'; }).length;
        return { scroll, rader: r.querySelectorAll('.siste-rad').length }; });
      if (KREV) sjekk(sb && sb.scroll === 0 && sb.rader > 0, `${bredde}: Siste bookinger uten egen scroll / max-height`, JSON.stringify(sb));
    }
    sjekk(errs.length === 0, `${bredde} ${navn}: ingen pageerror`, errs.join(' | '));
    await ctx.close();
  }
}
// Desktop: menyen er skjult, panelets vanlige bunnpadding gjelder
{
  const { ctx, page, errs } = await nySide(1280, 900, SCENARIO.mange);
  const d = await page.evaluate(() => ({ nav: getComputedStyle(document.querySelector('.bunn-nav')).display, pb: getComputedStyle(document.querySelector('.panel.active')).paddingBottom }));
  if (KREV) sjekk(d.nav === 'none' && d.pb === '50px', '1280: bunnmenyen skjult, panelet har 50 px bunnpadding som før', JSON.stringify(d));
  // Alle fem fanene scrollet helt ned: skjermbilde + posisjonen til hvert synlige element (dokumentkoordinater) → desktop.json.
  // Kjør også med ROOT=<kopi av forrige versjon> og sammenlign json-filene: bare det som er ment å flytte seg, skal flytte seg.
  const pos = {};
  for (const fane of FANER) {
    await page.click(`.nav button[data-panel="${fane}"]`); await page.waitForTimeout(900);
    await tilBunns(page);
    pos[fane] = await page.evaluate(() => {
      const sti = e => { const d = []; for (let x = e; x && x !== document.body; x = x.parentElement) d.unshift(x.id ? '#' + x.id : x.tagName.toLowerCase() + ':' + [...x.parentElement.children].indexOf(x)); return d.join('>'); };
      const el = [...document.querySelectorAll('body *')].filter(e => e.checkVisibility() && getComputedStyle(e).position !== 'fixed').map(e => { const r = e.getBoundingClientRect();
        return [sti(e), Math.round((r.top + scrollY) * 10) / 10, Math.round(r.height * 10) / 10, Math.round(r.left * 10) / 10, Math.round(r.width * 10) / 10]; }).filter(x => x[2] > 0);
      return { hoyde: document.documentElement.scrollHeight, el };
    });
    await page.mouse.move(0, 0);
    await page.screenshot({ path: path.join(OUT, `TESTDATA-1280-${fane === 'abonnement' ? 'konto' : fane === 'design' ? 'dinside' : fane}-bunn.png`) });
  }
  fs.writeFileSync(path.join(OUT, 'desktop.json'), JSON.stringify(pos));
  sjekk(errs.length === 0, '1280: ingen pageerror', errs.join(' | '));
  await ctx.close();
}
sjekk(prod === 0, 'ingen request mot api.trybarberhq.com', prod);
await browser.close(); server.close();
console.table(tabell);
console.table(rapport);
console.log(`\n${rapport.length - feil}/${rapport.length} OK · skjermbilder: ${OUT}`);
process.exit(feil ? 1 : 0);

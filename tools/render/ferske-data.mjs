// tools/render/ferske-data.mjs — ferske data i dashbordet (10.12.2026).
//
//   node tools/render/ferske-data.mjs
//
// Hjemskjerm-appen lastes sjelden på nytt. Vakta sjekker at dataene likevel er ferske:
//   1) Kalenderen: en booking som kommer inn ETTER at kalenderen er åpnet, vises ved neste åpning (før: hentet én gang per økt).
//   2) Forgrunn (visibilitychange): ny booking vises i åpen kalender og i «I dag»; nøyaktig ÉTT /bookings-kall; to forgrunner
//      innen 30 s gir én oppfriskning.
//   3) 5-minutters-hentingen: ny booking vises uten forgrunn; stoppet når appen er skjult.
//   4) Feilet oppfriskning (500) beholder det som står — aldri tomt i stedet for gamle data.
//   5) Første henting feiler: kalenderen viser «Klarte ikke å laste bookinger. Prøv igjen» (ikke en tom kalender), og
//      «Prøv igjen» henter på nytt. Skjermbilder 320/375: .render-ut/ferske-data/TESTDATA-kalender-feil-<bredde>.png
//   6) Datoskifte (23:58 → 00:01 Oslo): datoen i I DAG, «I morgen» → «I dag», kalenderens «i dag» og valgt dag følger med,
//      og tallene hentes på nytt.
//   5a) Oversikt: en 500 ved første lasting viser samme feil («Prøv igjen»), aldri «Ingen bookinger», og «Siste bookinger» er skjult.
//       5b) «Prøv igjen» som lykkes viser bookingene og «Siste bookinger» igjen.
//       Skjermbilder: TESTDATA-oversikt-feil-<bredde>.png
//   8) Vinn tilbake-datoen (wbMonthDay) regnes i Oslo-tid.
//   8b) Ugyldig dato fra backend: osloParts kaster ikke, datoen/klokkeslettet vises som «–», de andre bookingene vises.
//   7) Forgrunn på Vekst henter fanens data på nytt; ikke mens barberen skriver i et felt eller har en åpen bekreftelse.
// Alt under /api/** er mocket; ingen request mot prod; pageerror feiler vakta.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const UT = path.resolve(import.meta.dirname, '../../.render-ut/ferske-data');
fs.mkdirSync(UT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

const UUID = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
let _n = 100;
const booking = (navn, startIso, min = 30) => ({ id: UUID(_n++), name: navn, service: 'Klipp', service_id: 's1', start: startIso,
  end: new Date(new Date(startIso).getTime() + min * 60000).toISOString(), status: 'bekreftet', kilde: 'bookingside', phone: '+4791234567',
  price_nok: 350, price_label: '350 kr', created_at: '2026-12-01T10:00:00Z' });
const HOURS = [0,1,2,3,4,5,6].map(wd => ({ weekday: wd, is_closed: false, open_time: '08:00', close_time: '20:00', breaks: [] }));
const BILLING = { subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', sidemal: 'v2',
  publisert_at: '2026-11-01T10:00:00Z', needs_attention: false, cancel_at_period_end: false, current_period_end: '2026-12-27T00:00:00Z', sms_pakke_kan_kjopes: false };

let prod = 0;
const browser = await chromium.launch();
const rapport = []; let feil = 0;
const sjekk = (ok, navn, detalj = '') => { rapport.push((ok ? 'OK   ' : 'FEIL ') + navn + (ok ? '' : ' — ' + String(detalj).slice(0, 260))); if (!ok) feil++; };

// tilstand: { bookinger:[], bookStatus:200 } — endres av testen underveis (serveren «får» nye bookinger).
async function nySide(naa, tilstand, bredde = 375, tz = 'Europe/Oslo') {
  const ctx = await browser.newContext({ viewport: { width: bredde, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', timezoneId: tz, colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.clock.install({ time: naa });
  const errs = [], api = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(u => new URL(u).hostname === 'api.trybarberhq.com', r => { prod++; return r.abort(); });
  await page.route('**/api/**', route => { const req = route.request(), u = new URL(req.url()), p = u.pathname; api.push(req.method() + ' ' + p);
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/oversikt/sett') return J({ forrige: null, sett: new Date().toISOString() });
    if (req.method() !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/billing/status') return J(BILLING);
    if (p === '/api/dashboard/profile') return J({ hasPassword: true, name: 'Test', shop: 'Testsalong', email: 't@example.no', slug: 'testsalong', grafstil: 'gradient' });
    if (p === '/api/dashboard/stats') return J({ daily: [], months: [], months_with_data: [], completed_all_time: 142, record_customers_month: null, weekly_revenue: [] });
    if (p === '/api/dashboard/bookings') return tilstand.bookStatus === 200 ? J(tilstand.bookinger) : J({ error: 'x' }, tilstand.bookStatus);
    if (p === '/api/dashboard/hours') return J(HOURS);
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/services') return J({ hoved: [{ id: 's1', name: 'Klipp', duration: 30, price: 350, sort: 0 }], tillegg: [] });
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 2, vis_banner: false });
    if (p === '/api/dashboard/story/ledige-timer/data') return J({ tjenester: 1, har_ledige: true, apne_dager: 4, tilgjengelige_dager: 4, dager: [] });
    return J(/images|recent|referrals|winback|customers|anmeldelser/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  // Lastet ELLER feilet med «Prøv igjen» i I dag (første henting kan være satt til å feile).
  await page.waitForFunction(() => (typeof _bookingerLastet !== 'undefined' && _bookingerLastet) || !!document.querySelector('#idagInnhold .retry-lenke'), null, { timeout: 15000 });
  await page.waitForTimeout(600);
  const ant = sti => api.filter(x => x === 'GET ' + sti).length;
  return { ctx, page, errs, api, ant };
}
const synlig = (page, ja) => page.evaluate(ja => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => ja ? 'visible' : 'hidden' });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => !ja });
  document.dispatchEvent(new Event('visibilitychange'));
}, ja);
const ro = page => page.waitForTimeout(500);
const aapneKal = async page => { await page.evaluate(() => document.getElementById('calOpenUpcoming').click());
  await page.waitForFunction(() => { const o = document.getElementById('calOverlay'); return o && !o.hidden; }); await ro(page); };
const lukkKal = page => page.evaluate(() => document.getElementById('calClose').click());
const kalTekst = page => page.evaluate(() => Array.from(document.querySelectorAll('#calDays .cal-block')).map(e => e.textContent).join(' | '));
const idagTekst = page => page.evaluate(() => document.getElementById('idagInnhold').textContent);
const ovsTekst = page => page.evaluate(() => document.getElementById('ovsIdag').textContent);   // neste kunde + «Senere i dag»
const B = '/api/dashboard/bookings';

// ── 1–4: torsdag 10.12.2026 kl. 10:00 Oslo ─────────────────────────────────────────────────────────────
{
  const NAA = new Date('2026-12-10T09:00:00Z');
  const t = { bookStatus: 200, bookinger: [booking('Jonas Berg', '2026-12-10T11:00:00Z'), booking('Ali Hassan', '2026-12-11T09:00:00Z')] };
  const { ctx, page, errs, ant } = await nySide(NAA, t);
  sjekk(ant(B) === 1, '1 oppstart: ett /bookings-kall', ant(B));

  await aapneKal(page);
  sjekk(/Jonas Berg/.test(await kalTekst(page)), '1 kalenderen viser dagens booking', await kalTekst(page));
  await lukkKal(page);
  t.bookinger.push(booking('Ny Kunde', '2026-12-10T13:00:00Z'));          // kommer inn fra bookingsiden
  const for1 = ant(B);
  await aapneKal(page);
  sjekk(/Ny Kunde/.test(await kalTekst(page)), '1 ny booking etter første åpning vises ved neste åpning', await kalTekst(page));
  sjekk(ant(B) === for1 + 1, '1 neste åpning: ett /bookings-kall', ant(B) - for1);
  sjekk(/Ny Kunde/.test(await ovsTekst(page)), '1 … og i «I dag» på Oversikt (samme kilde)', await ovsTekst(page));

  // 2) forgrunn med åpen kalender
  t.bookinger.push(booking('Forgrunn Kunde', '2026-12-10T15:00:00Z'));
  await page.clock.fastForward(31000);
  const for2 = ant(B), stats2 = ant('/api/dashboard/stats');
  await synlig(page, true); await synlig(page, true); await ro(page);
  sjekk(/Forgrunn Kunde/.test(await kalTekst(page)), '2 forgrunn: ny booking i åpen kalender', await kalTekst(page));
  sjekk(/Forgrunn Kunde/.test(await ovsTekst(page)), '2 forgrunn: ny booking i «I dag»', await ovsTekst(page));
  sjekk(ant(B) === for2 + 1, '2 to forgrunner innen 30 s: nøyaktig ett /bookings-kall', ant(B) - for2);
  sjekk(ant('/api/dashboard/stats') === stats2 + 1, '2 forgrunn på Oversikt: tallene hentes én gang', ant('/api/dashboard/stats') - stats2);
  await lukkKal(page);

  // 3) hvert 5. minutt mens appen er synlig; stoppet når skjult
  t.bookinger.push(booking('Stativ Kunde', '2026-12-10T16:00:00Z'));
  const for3 = ant(B);
  await page.clock.fastForward(5 * 60000 + 1000); await ro(page);
  sjekk(ant(B) === for3 + 1, '3 fem minutter synlig: ett /bookings-kall', ant(B) - for3);
  sjekk(/Stativ Kunde/.test(await ovsTekst(page)), '3 … og bookingen vises uten forgrunn', await ovsTekst(page));
  const scr = await page.evaluate(() => { const k = document.getElementById('komBoks'); if (k) k.scrollTop = 40; return k ? k.scrollTop : null; });
  await page.clock.fastForward(5 * 60000 + 1000); await ro(page);
  sjekk(await page.evaluate(() => { const k = document.getElementById('komBoks'); return k ? k.scrollTop : null; }) === scr, '3 like data: Kommende beholder scroll', scr);
  await synlig(page, false);
  const for3b = ant(B);
  await page.clock.fastForward(16 * 60000); await ro(page);
  sjekk(ant(B) === for3b, '3 skjult i 16 minutter: ingen /bookings-kall', ant(B) - for3b);

  // 4) feilet oppfriskning beholder det som står
  t.bookStatus = 500;
  await synlig(page, true); await ro(page);
  sjekk(/Jonas Berg/.test(await idagTekst(page)), '4 feilet oppfriskning (500): «I dag» beholder bookingene', await idagTekst(page));
  await aapneKal(page);
  sjekk(/Jonas Berg/.test(await kalTekst(page)) && await page.evaluate(() => document.getElementById('calFeil').hidden), '4 … og kalenderen viser dem (ingen feiltilstand)', await kalTekst(page));
  await lukkKal(page);
  t.bookStatus = 200;

  // 7) Vekst i forgrunnen
  await page.evaluate(() => switchPanel('vekst')); await ro(page);
  await page.clock.fastForward(31000);
  const v0 = ant('/api/dashboard/winback'), b0 = ant(B);
  await page.evaluate(() => { window.__trendBarn = document.getElementById('trend').firstElementChild; });
  await synlig(page, false); await synlig(page, true); await ro(page);
  sjekk(await page.evaluate(() => !!window.__trendBarn && window.__trendBarn === document.getElementById('trend').firstElementChild && window.__trendBarn.isConnected),
    '7 forgrunn på Vekst med like tall: diagrammet tegnes ikke på nytt (stolpene vokser ikke opp igjen)');
  sjekk(ant('/api/dashboard/winback') === v0 + 1, '7 forgrunn på Vekst: fanens data hentes på nytt', ant('/api/dashboard/winback') - v0);
  sjekk(ant(B) === b0 + 1, '7 … og bookingene (ett kall)', ant(B) - b0);
  // Åpen bekreftelse i selve siden (data-bekreftelse) = barberen holder på, som et åpent ark → fanen tegnes ikke på nytt.
  const merket = await page.evaluate(() => ({ fjern: /class="kl-confirm" data-bekreftelse/.test(loyalConfirmHtml('1', 'Test')),
    ed: document.getElementById('edAdvarsel').hasAttribute('data-bekreftelse'),
    kilde: 0 }));
  merket.kilde = (fs.readFileSync(path.join(ROOT, 'no/dashboard.html'), 'utf8').match(/class="kl-warn-act" data-bekreftelse/g) || []).length;
  sjekk(merket.fjern && merket.ed && merket.kilde >= 2, '7 bekreftelsene er merket (Fjern, slå av, endre terskel, Enkeltdager-advarselen)', JSON.stringify(merket));
  await page.evaluate(() => { const liste = document.getElementById('loyalList') || document.getElementById('vekst');
    liste.insertAdjacentHTML('beforeend', '<div id="tmpBekr">' + loyalConfirmHtml('1', 'Test Kunde') + '</div>'); });
  await page.clock.fastForward(31000);
  const v1 = ant('/api/dashboard/winback'), b1 = ant(B);
  await synlig(page, false); await synlig(page, true); await ro(page);
  sjekk(ant('/api/dashboard/winback') === v1 && await page.evaluate(() => !!document.querySelector('#tmpBekr .kl-confirm') && document.querySelector('#tmpBekr .kl-confirm').checkVisibility()),
    '7 åpen bekreftelse: Vekst lastes ikke på nytt, bekreftelsen står', ant('/api/dashboard/winback') - v1);
  sjekk(ant(B) === b1 + 1, '7 … men bookingene hentes (ett kall)', ant(B) - b1);
  await page.evaluate(() => document.getElementById('tmpBekr').remove());
  await page.evaluate(() => switchPanel('tjenester')); await ro(page);
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'tmpFelt'; document.getElementById('tjenester').appendChild(i); i.focus(); });
  await page.clock.fastForward(31000);
  const h0 = ant('/api/dashboard/hours');
  await synlig(page, false); await synlig(page, true); await ro(page);
  sjekk(ant('/api/dashboard/hours') === h0, '7 barberen skriver i et felt: fanen lastes ikke på nytt under hendene', ant('/api/dashboard/hours') - h0);
  sjekk(errs.length === 0, '1–4, 7: ingen JS-feil', errs.join(' · '));
  await ctx.close();
}

// ── 5: første henting feiler → feilen i kalenderen (320 og 375) ────────────────────────────────────────
for (const bredde of [320, 375]) {
  const t = { bookStatus: 500, bookinger: [booking('Jonas Berg', '2026-12-10T11:00:00Z')] };
  const { ctx, page, errs } = await nySide(new Date('2026-12-10T09:00:00Z'), t, bredde);
  // 5a) Oversikt: en 500 ved FØRSTE lasting er en feil, ikke «Ingen bookinger».
  const o = await page.evaluate(() => { const el = document.getElementById('idagInnhold'), k = el.querySelector('.retry-lenke'), kr = k && k.getBoundingClientRect();
    return { tekst: el.textContent.trim(), alt: document.getElementById('ovsIdag').textContent, knappInne: kr ? kr.left >= 0 && kr.right <= innerWidth : false,
      overflow: document.documentElement.scrollWidth - innerWidth }; });
  sjekk(/Klarte ikke å laste bookinger\.\s*Prøv igjen/.test(o.tekst), `5 @${bredde} Oversikt: 500 ved første lasting viser feilen`, JSON.stringify(o));
  sjekk(!/Ingen bookinger/.test(o.alt), `5 @${bredde} Oversikt: … og ikke «Ingen bookinger»`, o.alt);
  sjekk(o.knappInne && o.overflow <= 0, `5 @${bredde} Oversikt: «Prøv igjen» innenfor skjermen, ingen overflow`, JSON.stringify(o));
  // Siste bookinger skjules helt ved feil (Henrik 14.12.2026): feilen i I dag er nok, ingen tom overskrift.
  sjekk(await page.evaluate(() => !document.getElementById('ovsSiste').checkVisibility()), `5 @${bredde} Oversikt: «Siste bookinger» er skjult når hentingen feilet`);
  await page.screenshot({ path: path.join(UT, `TESTDATA-oversikt-feil-${bredde}.png`) });
  await aapneKal(page);
  const f = await page.evaluate(() => { const el = document.getElementById('calFeil'), r = el.getBoundingClientRect(), k = el.querySelector('.retry-lenke'), kr = k && k.getBoundingClientRect();
    const syn = s => { const e = document.querySelector(s); return !!e && e.checkVisibility({ checkVisibilityCSS: true }); };
    return { tekst: el.textContent.trim(), synlig: el.checkVisibility(), bredde: r.width, knapp: !!k, knappInne: kr ? kr.left >= 0 && kr.right <= innerWidth : false,
      strip: syn('#calDaystrip'), grid: syn('#calOverlay .cal-grid'), dato: syn('#calDateBtn'), lukk: syn('#calClose'), overflow: document.documentElement.scrollWidth - innerWidth }; });
  sjekk(f.synlig && /Klarte ikke å laste bookinger\.\s*Prøv igjen/.test(f.tekst), `5 @${bredde} feilen vises i kalenderen`, JSON.stringify(f));
  sjekk(!f.strip && !f.grid && !f.dato && f.lukk, `5 @${bredde} ingen tom kalender bak feilen; lukkekrysset står`, JSON.stringify(f));
  sjekk(f.knappInne && f.overflow <= 0, `5 @${bredde} «Prøv igjen» innenfor skjermen, ingen overflow`, JSON.stringify(f));
  await page.screenshot({ path: path.join(UT, `TESTDATA-kalender-feil-${bredde}.png`) });
  t.bookStatus = 200;
  await page.evaluate(() => document.querySelector('#calFeil .retry-lenke').click()); await ro(page);
  sjekk(/Jonas Berg/.test(await kalTekst(page)) && await page.evaluate(() => document.getElementById('calFeil').hidden && document.getElementById('calDaystrip').checkVisibility()),
    `5 @${bredde} «Prøv igjen» henter og viser kalenderen`, await kalTekst(page));
  await lukkKal(page);
  sjekk(/Jonas Berg/.test(await ovsTekst(page)), `5 @${bredde} Oversikt får bookingene av samme henting`, await ovsTekst(page));
  sjekk(errs.length === 0, `5 @${bredde} ingen JS-feil`, errs.join(' · '));
  await ctx.close();
}

// ── 6: datoskifte — torsdag 10.12 kl. 23:58 Oslo → fredag 11.12 kl. 00:01 ──────────────────────────────
{
  const t = { bookStatus: 200, bookinger: [booking('Sen Kunde', '2026-12-10T22:59:00Z', 20) /* 23:59 i dag */, booking('Morgen Kunde', '2026-12-11T09:00:00Z')] };
  const { ctx, page, errs, ant } = await nySide(new Date('2026-12-10T22:58:00Z'), t);
  const dato0 = await page.evaluate(() => document.getElementById('idagDato').textContent);
  sjekk(/10\. des/i.test(dato0), '6 før midnatt: I DAG sier 10. des', dato0);
  sjekk(!/Morgen Kunde/.test(await idagTekst(page)), '6 før midnatt: morgendagens booking står ikke i «I dag»', await idagTekst(page));
  await aapneKal(page);
  const chip0 = await page.evaluate(() => document.querySelector('#calDaystrip .cal-chip.is-today .chip-d').textContent);
  const s0 = ant('/api/dashboard/stats'), b0 = ant(B);
  await page.clock.fastForward(3 * 60000 + 1000); await ro(page);            // minutt-tikket ser ny dato
  const e = await page.evaluate(() => ({ dato: document.getElementById('idagDato').textContent,
    chip: document.querySelector('#calDaystrip .cal-chip.is-today .chip-d').textContent,
    aktivErIdag: CAL.active === osloTodayKey(), valgt: document.querySelector('#calDaystrip .cal-chip.active .chip-d').textContent }));
  sjekk(chip0 === '10' && e.chip === '11', '6 kalenderens «i dag» flytter seg 10 → 11', chip0 + ' → ' + e.chip);
  sjekk(e.aktivErIdag && e.valgt === '11', '6 kalenderen sto på i dag → følger med til ny dag', JSON.stringify(e));
  sjekk(/Morgen Kunde/.test(await kalTekst(page)), '6 kalenderen viser den nye dagens booking', await kalTekst(page));
  sjekk(/11\. des/i.test(e.dato), '6 I DAG sier 11. des', e.dato);
  sjekk(/Morgen Kunde/.test(await idagTekst(page)), '6 «I morgen»-bookingen står nå i «I dag»', await idagTekst(page));
  sjekk(ant('/api/dashboard/stats') === s0 + 1 && ant(B) === b0 + 1, '6 datoskifte: tallene og bookingene hentes én gang', `stats +${ant('/api/dashboard/stats') - s0}, bookings +${ant(B) - b0}`);
  sjekk(errs.length === 0, '6 ingen JS-feil', errs.join(' · '));
  await ctx.close();
}

// ── 5b: «Prøv igjen» på Oversikt ───────────────────────────────────────────────────────────────────────
{
  const t = { bookStatus: 500, bookinger: [booking('Jonas Berg', '2026-12-10T11:00:00Z'), booking('Eldre Kunde', '2026-12-09T11:00:00Z')] };
  const { ctx, page, errs } = await nySide(new Date('2026-12-10T09:00:00Z'), t);
  sjekk(await page.evaluate(() => !document.getElementById('ovsSiste').checkVisibility()), '5b «Siste bookinger» skjult mens hentingen har feilet');
  t.bookStatus = 200;
  await page.evaluate(() => document.querySelector('#idagInnhold .retry-lenke').click()); await ro(page);
  sjekk(/Jonas Berg/.test(await ovsTekst(page)), '5b Oversikt: «Prøv igjen» henter og viser bookingene', await ovsTekst(page));
  sjekk(await page.evaluate(() => document.getElementById('ovsSiste').checkVisibility() && /Eldre Kunde/.test(document.getElementById('sisteListe').textContent)),
    '5b … og «Siste bookinger» kommer tilbake med gårsdagens booking', await page.evaluate(() => document.getElementById('ovsSiste').outerHTML.slice(0, 200)));
  sjekk(errs.length === 0, '5b ingen JS-feil', errs.join(' · '));
  await ctx.close();
}

// ── 8: Vinn tilbake-datoen regnes i Oslo-tid (nettleseren står i New York) ─────────────────────────────
{
  const t = { bookStatus: 200, bookinger: [] };
  const { ctx, page } = await nySide(new Date('2026-12-10T09:00:00Z'), t, 375, 'America/New_York');
  const d = await page.evaluate(() => wbMonthDay('2026-12-10T23:30:00Z').replace(/&nbsp;/g, ' '));   // 11. des 00:30 i Oslo, 10. des 18:30 i New York
  sjekk(d === '11. desember', '8 Vinn tilbake: datoen er Oslo-datoen (11. desember), ikke nettleserens (10.)', d);
  await ctx.close();
}

// ── 8b: ugyldig dato fra backend → «–», aldri RangeError (osloParts, 15.12.2026) ──────────────────────────
// Før kastet osloParts (formatToParts på Invalid Date) og tok med seg hele lista som ble tegnet.
{
  const ugyldig = { ...booking('Ugyldig Dato', '2026-12-10T12:00:00Z'), start: 'ikke-en-dato', end: 'ikke-en-dato' };
  const t = { bookStatus: 200, bookinger: [booking('Jonas Berg', '2026-12-10T11:00:00Z'), ugyldig] };
  const { ctx, page, errs } = await nySide(new Date('2026-12-10T09:00:00Z'), t);
  const v = await page.evaluate(() => ({ wb: wbMonthDay('ikke-en-dato'), tid: timeOnly('ikke-en-dato'), tom: wbMonthDay(''),
    parts: (() => { try { return osloParts('ikke-en-dato').ugyldig === true; } catch (e) { return 'kastet: ' + e.message; } })() }));
  sjekk(v.parts === true, '8b osloParts kaster ikke på en ugyldig dato', v.parts);
  sjekk(v.wb === '–' && v.tid === '–' && v.tom === '–', '8b ugyldig dato vises som «–» (Vinn tilbake-datoen og klokkeslettet)', JSON.stringify(v));
  sjekk(/Jonas Berg/.test(await ovsTekst(page)), '8b en booking med ugyldig dato i lista: de andre bookingene vises likevel', await ovsTekst(page));
  await aapneKal(page);
  sjekk(/Jonas Berg/.test(await kalTekst(page)), '8b … også i kalenderen', await kalTekst(page));
  sjekk(errs.length === 0, '8b ingen JS-feil', errs.join(' · '));
  await ctx.close();
}

sjekk(prod === 0, 'ingen request mot api.trybarberhq.com', prod);
await browser.close(); server.close();
console.log(rapport.join('\n'));
console.log(feil ? `\n${feil} FEIL` : `\nferske-data: alt ok (${rapport.length} sjekker) · skjermbilder: ${UT}`);
process.exit(feil ? 1 : 0);

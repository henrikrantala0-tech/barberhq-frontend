// tools/render/midnatt.mjs — arbeidstid forbi midnatt (Henrik 15.12.2026), alle flatene.
//
//   node tools/render/midnatt.mjs        → .render-ut/midnatt/*.png
//
// Backendens egen dagskille.js fra main (fixtures/dagskille.mjs) regner arbeidsdag/natt på bookingene (arbeidsdagFor), neste_dag
// og dagskille i /bookings/dag (erNattVakt, DAGSKILLE), GET /dagskille og avvisningene av arbeidstider (arbeidstidFeil → 400).
// Testdata: tirsdag 29.12.2026 arbeidstid 12:00–01:00 (resten 10–18, søndag stengt); timer tirsdag 19:00, 00:30 natt til onsdag,
// onsdag 11:00, mandag 14:00. Klokka fryses (page.clock) og nettleseren står i Oslo. Alt under /api mocket; ingen kall til prod.
//
// Sjekker:
//  1. Oversikt tirsdag 20:00: neste time er natt-timen, merket «Natt til onsdag».
//  2. Kalenderen: «Natt til onsdag»-streken; natt-timen på tirsdag under streken, ikke på onsdag (1280 viser begge); detaljflaten.
//  3. «I dag» onsdag 00:20 = tirsdag (natt-timen igjen); onsdag 05:30 = onsdag; uten arbeidstid forbi midnatt og uten natt-time:
//     onsdag fra midnatt, som før.
//  4. Siste bookinger onsdag 12:30: natt-timen under «I går» (tirsdag), merket.
//  5. Faste tider: 12:00–01:00 «Slutter 01:00 neste dag» (dempet); 18:00–06:00 feil med dagskillet FRA BACKEND i teksten, Lagre av;
//     pause over midnatt → feil; pause i nattdelen → ingen feil.
//  6. Enkeltdager: én dag «Slutter 01:00 natt til onsdag», flere «… neste dag», ugyldig → feil og Lagre av; backend avviser → teksten.
//  7. Legg til booking: tirsdag 00:00 → «Natt til onsdag 30. desember», sendt { dato:'2026-12-30', klokkeslett:'00:00' };
//     backendens 400-tekst vises; 14:00 → samme dato, ingen natt-linje.
//  7b. Legg til booking onsdag 00:20 (tirsdag åpen til 01:00): tirsdag er forvalgt, 00:45 sendes som 30.12 (ikke 31.12); 14:00 på
//     tirsdag er passert og sperret; onsdag kan velges og gir natt til torsdag. Tirsdag 23:20: 00:45 sendes også som 30.12. Vanlig arbeidstid: onsdag forvalgt, tirsdag valgbar
//     til 05:00. Onsdag 05:30: tirsdag sperret. 7c: dagskillet kommer sent → forvalget følger etter, men aldri over et eget valg.
//  8. Uten dagskille fra backend (404): alt som før (Til før Fra ugyldig, 00:00 = samme dato). 8b: dagskillet kommer sent (3 s) →
//     Faste tider og et åpent Enkeltdager-ark går fra «som før» til natt-linja uten at noe trykkes.
//  9. 320/375/1280 (+ lys 375): ingen horisontal overflyt, ingen JS-feil.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
import { dagskilleLib } from './fixtures/dagskille.mjs';

const D = await dagskilleLib();
const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/midnatt');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const browser = await chromium.launch();
let feil = 0, ok = 0, prod = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d !== '' ? '  ' + String(d).slice(0, 260) : '')); } };
const TZ = 'Europe/Oslo';
const DV_FIL = path.resolve(import.meta.dirname, '../../../barberhq-backend/barberhq-backend/src/klient/datovelger.js');   // bare lest
console.log(`backend dagskille.js: ${D.ref} · DAGSKILLE ${D.DAGSKILLE}`);

let n = 1;
const RAA = [['Kari Mandag', '2026-12-28T13:00:00Z'], ['Jonas Kveld', '2026-12-29T18:00:00Z'], ['Mats Natt', '2026-12-29T23:30:00Z'], ['Ola Onsdag', '2026-12-30T10:00:00Z']]
  .map(([navn, start]) => ({ id: '00000000-0000-4000-8000-' + String(n++).padStart(12, '0'), name: navn, service: 'Skinfade', service_id: 's1', start,
    end: new Date(Date.parse(start) + 30 * 6e4).toISOString(), status: 'bekreftet', kilde: 'bookingside', phone: '+4791234567', price_nok: 350, created_at: '2026-12-01T10:00:00Z' }));
// = backend GET /bookings: arbeidsdag på hver, natt:true bare på nattetimene (arbeidsdagFor)
const medArbeidsdag = b => { const a = D.arbeidsdagFor(b.start, TZ); return a.natt ? { ...b, arbeidsdag: a.arbeidsdag, natt: true } : { ...b, arbeidsdag: a.arbeidsdag }; };
const tider = (natt) => [0, 1, 2, 3, 4, 5, 6].map(wd => wd === 0 ? { weekday: 0, is_closed: true, open_time: null, close_time: null, breaks: [] }
  : { weekday: wd, is_closed: false, open_time: wd === 2 && natt ? '12:00' : '10:00', close_time: wd === 2 && natt ? '01:00' : '18:00', breaks: [] });
const BILLING = { subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', sidemal: 'v2', needs_attention: false, sms_pakke_kan_kjopes: false };

async function side({ bredde = 375, naa, tema = 'dark', dagskille = true, natt = true, bookinger = RAA, dagskilleMs = 0 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: bredde, height: bredde >= 768 ? 900 : 760 }, deviceScaleFactor: 2, timezoneId: TZ, reducedMotion: 'reduce' });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage(); await page.clock.install({ time: new Date(naa) });
  const errs = [], skriv = []; page.on('pageerror', e => errs.push(e.message));
  const HOURS = tider(natt), BK = bookinger.map(medArbeidsdag);
  await page.route(u => new URL(u).hostname === 'api.trybarberhq.com', r => { prod++; return r.abort(); });
  await page.route(u => /^\/(api|book|images)\//.test(new URL(u).pathname), async route => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname, J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (req.method() !== 'GET') {
      const body = JSON.parse(req.postData() || '{}'); skriv.push({ m: req.method(), p, body });
      if (p === '/api/dashboard/date-overrides' && body.closed === false) { const f = dagskille ? D.arbeidstidFeil(body.open_time, body.close_time) : (body.close_time > body.open_time ? null : 'Til må være etter Fra'); if (f) return J({ error: f }, 400); }
      if (p === '/api/dashboard/bookings/manuell') return J({ error: 'Testavvisning fra backend.' }, 400);
      return J({ ok: true, berorte: [] });
    }
    if (p === '/api/dashboard/dagskille' && dagskilleMs) await new Promise(r => setTimeout(r, dagskilleMs));   // tregt kall (8b)
    if (p === '/api/dashboard/dagskille') return dagskille ? J({ dagskille: D.DAGSKILLE }) : J({ error: 'finnes ikke' }, 404);
    if (p === '/api/dashboard/billing/status') return J(BILLING);
    if (p === '/api/dashboard/profile') return J({ booking_horizon_days: 28, hasPassword: true, name: 'Test', shop: 'Grand Barber', email: 't@example.no', slug: 'grand-barber', grafstil: 'gradient' });
    if (p === '/api/dashboard/settings') return J({ sms_paaminnelse_enabled: true, sms_rebooking_enabled: false, rebooking_interval_days: 28 });
    if (p === '/api/dashboard/stats') return J({ daily: [], months: [], months_with_data: [], completed_all_time: 40, weekly_revenue: [] });
    if (p === '/api/dashboard/bookings') return J(BK);
    if (p === '/api/dashboard/bookings/dag') {   // = backend hentDagsoversikt: arbeidsdagens timer (også natta), neste_dag, dagskille
      const d = u.searchParams.get('dato'), wd = new Date(d + 'T12:00:00Z').getUTCDay(), h = HOURS.find(x => x.weekday === wd);
      const aapningstid = h.is_closed ? { is_closed: true } : { is_closed: false, open: h.open_time, close: h.close_time, avvik: false, ...(D.erNattVakt(h.open_time, h.close_time) ? { neste_dag: true } : {}) };
      return J({ dato: d, aapningstid, bookinger: BK.filter(b => b.arbeidsdag === d), pauser: [], ...(dagskille ? { dagskille: D.DAGSKILLE } : {}) });
    }
    if (p === '/api/dashboard/hours') return J(HOURS);
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/services') return J({ hoved: [{ id: 's1', name: 'Skinfade', min: 30, duration: 30, price: 350, sort: 0 }], tillegg: [] });
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 0, vis_banner: false });
    if (p.startsWith('/book/')) return route.fulfill({ status: 404, body: '' });
    return J(/images|recent|referrals|winback|customers|anmeldelser/.test(p) ? [] : {});
  });
  await page.goto(`http://localhost:${server.address().port}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof _bookingerLastet !== 'undefined' && _bookingerLastet, null, { timeout: 20000 }); await page.waitForTimeout(700);
  return { ctx, page, errs, skriv };
}
const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e && e.checkVisibility() ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const idagDato = page => page.evaluate(() => document.getElementById('idagDato').textContent);
const bilde = (page, navn) => page.screenshot({ path: `${OUT}/TESTDATA-${navn}.png` });
const overflyt = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const TIR = new Date(2026, 11, 29).getTime(), ONS = new Date(2026, 11, 30).getTime();

for (const [bredde, tema] of [[320, 'dark'], [375, 'dark'], [1280, 'dark'], [375, 'light']]) {
  const t = `${bredde}-${tema === 'light' ? 'lys' : 'mork'}`;
  // 1–2. Oversikt + kalender tirsdag 20:00
  { const { ctx, page, errs } = await side({ bredde, tema, naa: '2026-12-29T19:00:00Z' });
    const idag = await tekst(page, '#ovsIdag');
    sjekk(/00:30 Mats Natt/.test(idag) && /Natt til onsdag/.test(idag) && /Tirsdag 29/i.test(await idagDato(page)), `${t} 1 I dag tirsdag 20:00: neste time er natt-timen, merket «Natt til onsdag»`, idag);
    await bilde(page, `1-oversikt-${t}`);
    await page.evaluate(() => document.getElementById('calOpenUpcoming').click()); await page.waitForTimeout(800);
    const kal = await page.evaluate(([tir, ons]) => {
      const m = document.querySelector('.cal-day[data-key="' + tir + '"] .cal-midnatt'), blk = document.querySelector('.cal-day[data-key="' + tir + '"] .cal-block[aria-label^="Mats"]');
      return { merke: m && m.innerText, under: !!(m && blk && blk.offsetTop > m.offsetTop), paaOns: !!document.querySelector('.cal-day[data-key="' + ons + '"] .cal-block[aria-label^="Mats"]'),
        strip: document.querySelector('.cal-chip[data-key="' + tir + '"] .chip-ant')?.textContent };
    }, [TIR, ONS]);
    sjekk(kal.merke === 'Natt til onsdag' && kal.under && !kal.paaOns && kal.strip === '2', `${t} 2 kalenderen: «Natt til onsdag», natt-timen under streken på tirsdag, ikke på onsdag, tirsdag teller 2`, JSON.stringify(kal));
    await page.evaluate(() => { const s = document.querySelector('#calOverlay .cal-scroll'), m = document.querySelector('.cal-midnatt'); if (s && m) s.scrollTop = m.offsetTop - 260; }); await page.waitForTimeout(150);
    await bilde(page, `2-kalender-${t}`);
    await page.click('.cal-block[aria-label^="Mats"]'); await page.waitForTimeout(250);
    const det = await page.evaluate(() => document.getElementById('bkDetailBackdrop').innerText);
    sjekk(/00:30–01:00 · natt til onsdag/.test(det), `${t} 2 detaljflaten: «00:30–01:00 · natt til onsdag»`, det.replace(/\s+/g, ' ').slice(0, 160));
    sjekk(await overflyt(page) <= 0, `${t} ingen horisontal overflyt (kalender)`, await overflyt(page));
    sjekk(errs.length === 0, `${t} 1–2 ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
  if (tema === 'light') continue;
  // 3. «I dag» om natta
  { const { ctx, page, errs } = await side({ bredde, naa: '2026-12-29T23:20:00Z' });
    sjekk(/Tirsdag 29/i.test(await idagDato(page)) && /00:30 Mats Natt/.test(await tekst(page, '#ovsIdag')), `${t} 3 onsdag 00:20: «I dag» er fortsatt tirsdag med natt-timen`, await idagDato(page));
    await bilde(page, `3-oversikt-natt-${t}`);
    await ctx.close(); }
  if (bredde === 375) {
    { const { ctx, page } = await side({ bredde, naa: '2026-12-30T04:30:00Z' });   // onsdag 05:30
      sjekk(/Onsdag 30/i.test(await idagDato(page)), '375 3 onsdag 05:30: «I dag» er onsdag (etter dagskillet)', await idagDato(page)); await ctx.close(); }
    { const { ctx, page } = await side({ bredde, naa: '2026-12-29T23:20:00Z', natt: false, bookinger: RAA.filter(b => !/Natt/.test(b.name)) });
      sjekk(/Onsdag 30/i.test(await idagDato(page)), '375 3 uten arbeidstid forbi midnatt og uten natt-time: «I dag» skifter ved midnatt, som før', await idagDato(page)); await ctx.close(); }
  }
  // 4. Siste bookinger onsdag 12:30
  { const { ctx, page, errs } = await side({ bredde, naa: '2026-12-30T11:30:00Z' });
    const s = await tekst(page, '#sisteListe');
    sjekk(/I går 00:30 Mats Natt Skinfade natt til onsdag 350 kr 19:00 Jonas Kveld/.test(s), `${t} 4 Siste bookinger: natt-timen under «I går» (tirsdag), før kveldstimen, merket`, s);
    await page.evaluate(() => { const e = document.getElementById('ovsSiste'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 20); }); await bilde(page, `4-siste-${t}`);
    sjekk(errs.length === 0, `${t} 3–4 ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
  // 5–6. Faste tider + Enkeltdager
  { const { ctx, page, errs } = await side({ bredde, naa: '2026-12-28T09:00:00Z' });
    await page.evaluate(() => switchPanel('tjenester')); await page.waitForTimeout(700);
    const rad = i => page.evaluate(i => { const p = document.getElementById('tidFeil' + i); return p.checkVisibility() ? { t: p.textContent, natt: p.classList.contains('natt') } : null; }, i);
    sjekk(JSON.stringify(await rad(1)) === JSON.stringify({ t: 'Slutter 01:00 neste dag', natt: true }), `${t} 5 Faste tider 12:00–01:00: «Slutter 01:00 neste dag», dempet`, JSON.stringify(await rad(1)));
    await page.locator('#hoursList input[data-i="3"][data-f="start"]').fill('18:00'); await page.locator('#hoursList input[data-i="3"][data-f="end"]').fill('06:00'); await page.waitForTimeout(100);
    sjekk((await rad(3))?.t === `Slutt må være etter start, eller senest ${D.DAGSKILLE} neste dag.` && await page.$eval('#saveHours', b => b.disabled),
      `${t} 5 Faste tider 18:00–06:00: feil med dagskillet fra backend (${D.DAGSKILLE}), «Lagre arbeidstider» av`, JSON.stringify(await rad(3)));
    await page.evaluate(() => { const w = document.querySelectorAll('#hoursList .day-wrap')[1]; window.scrollTo(0, w.getBoundingClientRect().top + scrollY - 120); }); await bilde(page, `5-faste-tider-${t}`);
    await page.locator('#hoursList input[data-i="3"][data-f="end"]').fill('23:00');
    // pauser: over midnatt → feil; i nattdelen → gyldig. hours[] er UI-rekkefølge (0 = mandag): hours[1] = tirsdag
    await page.evaluate(() => { hours[1].breaks = [{ start: '23:30', end: '00:30' }]; oppdaterTidFeil(); });
    sjekk((await rad(1))?.t === 'En pause kan ikke gå over midnatt.' && await page.$eval('#saveHours', b => b.disabled), `${t} 5 pause over midnatt: feil, Lagre av`, JSON.stringify(await rad(1)));
    await page.evaluate(() => { hours[1].breaks = [{ start: '00:10', end: '00:20' }]; oppdaterTidFeil(); });
    sjekk((await rad(1))?.natt === true && !(await page.$eval('#saveHours', b => b.disabled)), `${t} 5 pause i nattdelen: gyldig (som backend pauseInnenfor)`, JSON.stringify(await rad(1)));
    await page.evaluate(() => { hours[1].breaks = []; oppdaterTidFeil(); });
    await page.click('#edGrid .ed-dag[data-ymd="2026-12-29"]'); await page.waitForTimeout(250); await page.click('#edArk [data-ed="apen"]');
    await page.fill('#edFra', '18:00'); await page.fill('#edTil', '01:00'); await page.waitForTimeout(100);
    sjekk(await tekst(page, '#edTidFeil') === 'Slutter 01:00 natt til onsdag' && !(await page.$eval('#edLagre', b => b.disabled)), `${t} 6 Enkeltdager én dag: «Slutter 01:00 natt til onsdag»`, await tekst(page, '#edTidFeil'));
    await bilde(page, `6-enkeltdager-${t}`);
    await page.click('#edGrid .ed-dag[data-ymd="2026-12-31"]'); await page.waitForTimeout(200);
    sjekk(await tekst(page, '#edTidFeil') === 'Slutter 01:00 neste dag', `${t} 6 Enkeltdager to dager: «Slutter 01:00 neste dag»`, await tekst(page, '#edTidFeil'));
    await page.click('#edGrid .ed-dag[data-ymd="2026-12-31"]');
    await page.fill('#edTil', '07:00'); await page.waitForTimeout(100);
    sjekk(/eller senest/.test(await tekst(page, '#edTidFeil') || '') && await page.$eval('#edLagre', b => b.disabled), `${t} 6 Enkeltdager 18:00–07:00: feil, Lagre av`, await tekst(page, '#edTidFeil'));
    await page.fill('#edTil', '01:00'); await page.waitForTimeout(80);
    await page.route('**/api/dashboard/date-overrides', r => r.request().method() === 'PUT' ? r.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"Avvist av backend i testen."}' }) : r.fallback());
    await page.click('#edLagre'); await page.waitForTimeout(400);
    sjekk(await tekst(page, '#edFeil') === 'Avvist av backend i testen.', `${t} 6 Enkeltdager: backend avviser → teksten vises (ikke «Klarte ikke å sjekke bookingene»)`, await tekst(page, '#edFeil'));
    sjekk(await overflyt(page) <= 0, `${t} ingen horisontal overflyt (Tjenester)`, await overflyt(page));
    sjekk(errs.length === 0, `${t} 5–6 ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
  // 7. Legg til booking
  { const { ctx, page, errs, skriv } = await side({ bredde, naa: '2026-12-28T09:00:00Z' });
    await page.evaluate(() => aapneNyBooking(new Date(2026, 11, 29).getTime(), 'oversikt')); await page.waitForTimeout(600);
    await page.fill('#bkNyTid', '00:00'); await page.fill('#bkNyNavn', 'Test Natt'); await page.waitForTimeout(150);
    sjekk(await tekst(page, '#bkNyNatt') === 'Natt til onsdag 30. desember' && !(await page.$eval('#bkNyLagre', b => b.disabled)), `${t} 7 Legg til tirsdag 00:00: «Natt til onsdag 30. desember»`, await tekst(page, '#bkNyNatt'));
    await bilde(page, `7-legg-til-${t}`);
    await page.click('#bkNyLagre'); await page.waitForTimeout(400);
    const post = skriv.find(s => s.p === '/api/dashboard/bookings/manuell');
    sjekk(post && post.body.dato === '2026-12-30' && post.body.klokkeslett === '00:00', `${t} 7 sendt neste dato og klokkeslettet`, JSON.stringify(post && post.body));
    sjekk(await tekst(page, '#bkNyFeil') === 'Testavvisning fra backend.', `${t} 7 backendens avvisning vises`, await tekst(page, '#bkNyFeil'));
    await page.fill('#bkNyTid', '00:30'); await page.waitForTimeout(100);
    sjekk(/Overlapper med Mats Natt/.test(await tekst(page, '#bkNyUnder') || ''), `${t} 7 00:30 overlapper natt-timen (lista fra /bookings/dag har natta)`, await tekst(page, '#bkNyUnder'));
    await page.fill('#bkNyTid', '14:00'); await page.waitForTimeout(100);
    sjekk(await tekst(page, '#bkNyNatt') === null && await page.evaluate(() => bknValgt().startDato) === '2026-12-29', `${t} 7 14:00: samme dato, ingen natt-linje`);
    sjekk(errs.length === 0, `${t} 7 ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
}
// 7b. Legg til booking etter midnatt: natten som pågår, ikke neste
const DV = fs.existsSync(DV_FIL) ? fs.readFileSync(DV_FIL, 'utf8').replace('__IKON_chevronVenstre__', '‹').replace('__IKON_chevronHoyre__', '›') : null;
sjekk(!!DV, '7b fant backendens datovelger', DV_FIL);
const medVelger = async page => { await page.addScriptTag({ content: DV }); };
const dagAv = (page, d) => page.$eval('#bkNyKal [data-date="' + d + '"]', b => b.disabled);
for (const bredde of [320, 375, 1280]) {
  const { ctx, page, errs, skriv } = await side({ bredde, naa: '2026-12-29T23:20:00Z' }); await medVelger(page);
  await page.click('#upLeggTil'); await page.waitForTimeout(600);
  sjekk(await page.$eval('#bkNyDato', e => e.value) === '2026-12-29', bredde + ' 7b onsdag 00:20: tirsdag er forvalgt', await page.$eval('#bkNyDato', e => e.value));
  await page.fill('#bkNyTid', '14:00'); await page.fill('#bkNyNavn', 'Test Natt'); await page.waitForTimeout(150);
  sjekk(/har passert/.test(await tekst(page, '#bkNyUnder') || '') && await page.$eval('#bkNyLagre', b => b.disabled), bredde + ' 7b tirsdag 14:00 er passert: tekst, Lagre av', await tekst(page, '#bkNyUnder'));
  await bilde(page, '7b-passert-' + bredde);
  await page.fill('#bkNyTid', '01:15'); await page.waitForTimeout(150);
  sjekk(await tekst(page, '#bkNyNatt') === 'Natt til onsdag 30. desember' && !(await page.$eval('#bkNyLagre', b => b.disabled)), bredde + ' 7b 01:15: «Natt til onsdag 30. desember», Lagre på', await tekst(page, '#bkNyNatt'));
  sjekk(await overflyt(page) <= 0, bredde + ' 7b ingen horisontal overflyt', await overflyt(page));
  await bilde(page, '7b-natt-' + bredde);
  await page.click('#bkNyLagre'); await page.waitForTimeout(400);
  const post = skriv.find(s => s.p === '/api/dashboard/bookings/manuell');
  sjekk(post && post.body.dato === '2026-12-30' && post.body.klokkeslett === '01:15', bredde + ' 7b sendt 30.12 kl. 01:15, ikke 31.12', JSON.stringify(post && post.body));
  await page.click('#bkNyDatoKnapp'); await page.waitForTimeout(150);
  sjekk(await dagAv(page, '2026-12-28') && !(await dagAv(page, '2026-12-29')) && !(await dagAv(page, '2026-12-30')), bredde + ' 7b datovelgeren: mandag sperret, tirsdag og onsdag åpne');
  await page.click('#bkNyKal [data-date="2026-12-30"]'); await page.waitForTimeout(400);
  sjekk(await page.evaluate(() => bknValgt().startDato) === '2026-12-31', bredde + ' 7b onsdag valgt: 01:15 er natt til torsdag');
  sjekk(errs.length === 0, bredde + ' 7b ingen JS-feil', errs.join(' | ')); await ctx.close();
}
{ const { ctx, page } = await side({ naa: '2026-12-29T23:20:00Z', natt: false, bookinger: RAA.filter(b => !/Natt/.test(b.name)) }); await medVelger(page);
  await page.click('#upLeggTil'); await page.waitForTimeout(600); await page.click('#bkNyDatoKnapp');
  sjekk(await page.$eval('#bkNyDato', e => e.value) === '2026-12-30' && !(await dagAv(page, '2026-12-29')), '7b vanlig arbeidstid 00:20: onsdag forvalgt, tirsdag kan velges'); await ctx.close(); }
{ const { ctx, page } = await side({ naa: '2026-12-30T04:30:00Z' }); await medVelger(page);
  await page.click('#upLeggTil'); await page.waitForTimeout(600); await page.click('#bkNyDatoKnapp');
  sjekk(await page.$eval('#bkNyDato', e => e.value) === '2026-12-30' && await dagAv(page, '2026-12-29'), '7b onsdag 05:30: onsdag forvalgt, tirsdag sperret'); await ctx.close(); }
// Før midnatt: tirsdag 23:20 legges 00:45 inn på kvelden som pågår → natt til onsdag, og gårsdagen er sperret
for (const bredde of [320, 375]) {
  const { ctx, page, errs, skriv } = await side({ bredde, naa: '2026-12-29T22:20:00Z', bookinger: RAA.filter(b => !/Natt/.test(b.name)) }); await medVelger(page);
  await page.click('#upLeggTil'); await page.waitForTimeout(600);
  await page.fill('#bkNyTid', '00:45'); await page.fill('#bkNyNavn', 'Test Natt'); await page.waitForTimeout(150);
  sjekk(await page.$eval('#bkNyDato', e => e.value) === '2026-12-29' && await tekst(page, '#bkNyNatt') === 'Natt til onsdag 30. desember', bredde + ' 7b tirsdag 23:20, 00:45: tirsdag, «Natt til onsdag 30. desember»', await tekst(page, '#bkNyNatt'));
  await bilde(page, '7b-foer-midnatt-' + bredde);
  await page.click('#bkNyDatoKnapp'); await page.waitForTimeout(150);
  sjekk(await dagAv(page, '2026-12-28'), bredde + ' 7b tirsdag 23:20: mandag er sperret');
  await page.click('#bkNyDatoKnapp'); await page.click('#bkNyLagre'); await page.waitForTimeout(400);
  const post = skriv.find(s => s.p === '/api/dashboard/bookings/manuell');
  sjekk(post && post.body.dato === '2026-12-30' && post.body.klokkeslett === '00:45', bredde + ' 7b tirsdag 23:20: sendt 30.12 kl. 00:45', JSON.stringify(post && post.body));
  // skjemaet står åpent over midnatt: samme valg, samme natt
  await page.clock.setFixedTime(new Date('2026-12-29T23:20:00Z')); await page.fill('#bkNyTid', '01:15'); await page.waitForTimeout(150);
  sjekk(await page.evaluate(() => bknValgt().startDato) === '2026-12-30' && !(await page.$eval('#bkNyLagre', b => b.disabled)), bredde + ' 7b skjemaet åpent over midnatt: fortsatt natt til onsdag, Lagre på');
  sjekk(errs.length === 0, bredde + ' 7b før midnatt: ingen JS-feil', errs.join(' | ')); await ctx.close();
}
// 7c. Dagskillet kommer etter at skjemaet er åpnet
for (const eget of [false, true]) {
  const { ctx, page } = await side({ naa: '2026-12-29T23:20:00Z', dagskilleMs: 4000 }); await medVelger(page);
  await page.route('**/api/dashboard/bookings/dag*', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"bookinger":[],"pauser":[]}' }));
  await page.click('#upLeggTil'); await page.waitForTimeout(200);
  const foer = await page.$eval('#bkNyDato', e => e.value);
  if (eget) { await page.click('#bkNyDatoKnapp'); await page.click('#bkNyKal [data-date="2026-12-30"]'); }
  await page.waitForFunction(() => DAGSKILLE, null, { timeout: 8000 }); await page.waitForTimeout(600);
  const etter = await page.$eval('#bkNyDato', e => e.value);
  sjekk(foer === '2026-12-30' && etter === (eget ? '2026-12-30' : '2026-12-29'), '7c sent dagskille: ' + (eget ? 'eget valg står' : 'forvalget følger til tirsdag'), foer + ' → ' + etter); await ctx.close();
}
// 8. Uten dagskille fra backend: som før
{ const { ctx, page, errs } = await side({ naa: '2026-12-28T09:00:00Z', dagskille: false });
  await page.evaluate(() => switchPanel('tjenester')); await page.waitForTimeout(700);
  const r = await page.evaluate(() => { const p = document.getElementById('tidFeil1'); return p.checkVisibility() ? p.textContent : null; });
  sjekk(r === 'Slutt må være etter start.' && await page.$eval('#saveHours', b => b.disabled), '8 uten dagskille: 12:00–01:00 er ugyldig, som før', r);
  await page.evaluate(() => switchPanel('oversikt')); await page.evaluate(() => aapneNyBooking(new Date(2026, 11, 29).getTime(), 'oversikt')); await page.waitForTimeout(600);
  await page.fill('#bkNyTid', '00:00'); await page.waitForTimeout(100);
  sjekk(await tekst(page, '#bkNyNatt') === null && await page.evaluate(() => bknValgt().startDato) === '2026-12-29', '8 uten dagskille: 00:00 er samme dato, ingen natt-linje');
  sjekk(errs.length === 0, '8 ingen JS-feil', errs.join(' | ')); await ctx.close(); }

// 8b. /dagskille kommer sent (3 s): Faste tider og et åpent Enkeltdager-ark viser først «som før», så natt-linja når svaret er inne
{ const { ctx, page, errs } = await side({ naa: '2026-12-28T09:00:00Z', dagskilleMs: 3000 });
  await page.evaluate(() => switchPanel('tjenester')); await page.waitForTimeout(400);
  const tir = () => page.evaluate(() => { const p = document.getElementById('tidFeil1'); return p && p.checkVisibility() ? p.textContent : null; });
  const foer = await tir();
  await page.click('#edGrid .ed-dag[data-ymd="2026-12-29"]'); await page.waitForTimeout(200); await page.click('#edArk [data-ed="apen"]');
  await page.fill('#edFra', '18:00'); await page.fill('#edTil', '01:00'); await page.waitForTimeout(100);
  const edFoer = await tekst(page, '#edTidFeil');
  await page.waitForFunction(() => typeof DAGSKILLE !== 'undefined' && DAGSKILLE, null, { timeout: 8000 }); await page.waitForTimeout(150);
  sjekk(foer === 'Slutt må være etter start.' && await tir() === 'Slutter 01:00 neste dag' && !(await page.$eval('#saveHours', b => b.disabled)),
    '8b dagskillet kommer sent: Faste tider først «som før», så «Slutter 01:00 neste dag» og Lagre på', foer + ' → ' + await tir());
  sjekk(edFoer === 'Slutt må være etter start.' && await tekst(page, '#edTidFeil') === 'Slutter 01:00 natt til onsdag' && !(await page.$eval('#edLagre', b => b.disabled)),
    '8b … og det åpne Enkeltdager-arket følger etter uten at noe trykkes', edFoer + ' → ' + await tekst(page, '#edTidFeil'));
  sjekk(errs.length === 0, '8b ingen JS-feil', errs.join(' | ')); await ctx.close(); }

sjekk(prod === 0, 'ingen request mot api.trybarberhq.com', prod);
await browser.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto. Skjermbilder: ${OUT}`);
process.exit(feil ? 1 : 0);

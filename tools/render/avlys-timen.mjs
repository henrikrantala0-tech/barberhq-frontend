// tools/render/avlys-timen.mjs — «Fjern timen» i bookingdetaljene (17.12.2026). Backend kaller det å avlyse (POST …/avlys), dashbordet sier «fjern».
//
//   node tools/render/avlys-timen.mjs        → .render-ut/avlys-timen/*.png + ARK-avlys-timen.png
//
// Kontrakt: backend docs/kontrakt-avlys-timen.md (main, ute i prod 6fff59a): POST /api/dashboard/bookings/:id/avlys (ingen body) →
// { …, status:'avlyst', avlyst_av:'barber', kunde:{ navn, fornavn, telefon|null }, melding, bookinglenke } · 409 { error }.
// Sjekker (måler, ikke bare bilde): «Fjern timen» nederst i detaljvinduet — rød tekst, søppelbøtte (inline SVG), ingen boks, midtstilt, ≥ 44 px —
// BARE på kommende timer (ikke passert, pågående, «Kom ikke» eller avlyst); bekreftelsen ordrett («Fjerne timen til Madhav fredag
// 18.12 kl 15:00? Tiden blir ledig for andre.» + «Avbryt» / «Fjern timen»), Avbryt sender ingenting; POST uten body; «Timen er fjernet»
// og under den en liten dempet linje «Husk å si fra til Madhav.» — INGEN knapp, ingen sms:-lenke, ingen tekst om telefonnummer (Henrik
// 17.12.2026), likt med og uten telefonnummer; timen er borte fra kalenderen og Oversikt (som en time kunden har avbestilt); 409 → grunnen;
// 500 → «Kunne ikke fjerne timen. Prøv igjen.»; lukket vindu mens kallet går → listene oppdateres likevel. Chromium 320/375 × mørk/lys,
// PC 1280, WebKit 375 (for-push: Docker). Fast klokke: tirsdag 15.12.2026 kl. 12:00 Oslo. Alt mocket; ingen request når prod.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { lagArk } from './fixtures/ark.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/avlys-timen');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html`;

const NAA = new Date('2026-12-15T11:00:00Z');   // tirsdag 15.12.2026 kl. 12:00 i Oslo
const PROFIL = { booking_horizon_days: 28, hasPassword: true, name: 'Sander', shop: 'Saxe Cuts', email: 's@example.no', slug: 'saxe-cuts' };
const BILLING = { subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', trial_start_at: null, trial_days_left: null,
  trial_ends_at: null, days_left: null, needs_attention: false, attention_grunn: null, cancel_at_period_end: false, current_period_end: '2026-12-27T00:00:00Z', sms_pakke_kan_kjopes: false };
const UUID = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const bk = (n, name, service, startZ, min, x = {}) => { const s = new Date(startZ); return { id: UUID(n), name, service, start: s.toISOString(), end: new Date(s.getTime() + min * 60000).toISOString(),
  status: 'bekreftet', kilde: 'bookingside', phone: '+4791234567', price_label: '450 kr', avlyst_av: null, avlyst_at: null, ...x }; };
const MADHAV = UUID(1), OLA = UUID(2), JONAS = UUID(3), ALI = UUID(4), EMIL = UUID(5), KARI = UUID(6), IDA = UUID(7);
const BOOKINGER = () => [
  bk(1, 'Madhav Singh', 'Skin fade', '2026-12-18T14:00:00Z', 40),                                  // fredag 18.12 kl 15:00 — kommende
  bk(2, 'Ola Nordmann', 'Klipp', '2026-12-16T09:00:00Z', 30, { kilde: 'manuell', phone: null }),   // i morgen, manuell uten telefon
  bk(3, 'Jonas Berg', 'Klipp', '2026-12-15T08:00:00Z', 30),                                        // i dag 09:00 — passert
  bk(4, 'Ali Hassan', 'Skjegg', '2026-12-15T13:00:00Z', 20),                                       // i dag 14:00 — kommende i dag
  bk(5, 'Emil Olsen', 'Skin fade', '2026-12-15T10:45:00Z', 40),                                    // i dag 11:45 — pågår
  bk(6, 'Kari Lie', 'Klipp', '2026-12-15T07:00:00Z', 30, { status: 'ikke_mott' }),                 // «Kom ikke»
  bk(7, 'Ida Moe', 'Klipp', '2026-12-17T10:00:00Z', 30, { status: 'avlyst', avlyst_av: 'kunde' }), // avbestilt av kunden (vises ikke i dag)
];
const svarFor = b => { const fornavn = b.name.split(' ')[0], d = new Date(b.start);
  const naar = new Intl.DateTimeFormat('nb-NO', { weekday: 'long', timeZone: 'Europe/Oslo' }).format(d) + ' ' + new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'numeric', timeZone: 'Europe/Oslo' }).format(d).replace(/\.$/, '')
    + ' kl ' + new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' }).format(d);
  return { id: b.id, name: b.name, phone: b.phone, service: b.service, start: b.start, end: b.end, status: 'avlyst', avlyst_av: 'barber', avlyst_at: NAA.toISOString(),
    kunde: { navn: b.name, fornavn, telefon: b.phone }, melding: `Hei ${fornavn}! Jeg må dessverre avlyse timen din ${naar}. Book ny tid her: https://trybarberhq.com/saxe-cuts`, bookinglenke: 'https://trybarberhq.com/saxe-cuts' }; };

const br = await chromium.launch(); let wk = null, prod = 0;
let feil = 0, ok = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d ? '  ' + String(d).slice(0, 320) : '')); } };

async function apne({ bredde = 375, tema = 'dark', motor = 'chromium', mobil = bredde < 768, hoyde = 900, st = {} } = {}) {
  st.bookinger = st.bookinger || BOOKINGER();
  const nett = motor === 'webkit' ? (wk ||= await webkit.launch()) : br;
  const ctx = await nett.newContext({ viewport: { width: bredde, height: hoyde }, deviceScaleFactor: 2, timezoneId: 'Europe/Oslo', reducedMotion: 'reduce', hasTouch: mobil, isMobile: mobil && motor === 'chromium',
    ...(motor === 'chromium' ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}) });
  const page = await ctx.newPage(), s = { errs: [], avlys: [], skriv: [] };
  await page.clock.setFixedTime(NAA);
  await page.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  page.on('pageerror', e => s.errs.push(e.message));
  await page.route(u => /trybarberhq\.com$/.test(u.hostname) && !u.pathname.startsWith('/api/'), r => { prod++; return r.abort(); });
  await page.route('**/api/**', async route => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
    const J = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    const av = p.match(/^\/api\/dashboard\/bookings\/([^/]+)\/avlys$/);
    if (av) {
      s.avlys.push({ metode: m, id: av[1], body: req.postData() });
      if (st.forsinkelse) await new Promise(r => setTimeout(r, st.forsinkelse));
      if (st.avlys409) return J({ error: st.avlys409 }, 409);
      if (st.avlysFeil) return J({ error: 'intern feil' }, st.avlysFeil);
      const b = st.bookinger.find(x => x.id === av[1]); if (!b) return J({ error: 'Fant ikke bookingen' }, 404);
      b.status = 'avlyst'; b.avlyst_av = 'barber'; b.avlyst_at = NAA.toISOString();
      return J(svarFor(b));
    }
    if (m !== 'GET') { if (p !== '/api/dashboard/oversikt/sett') s.skriv.push(m + ' ' + p); return J({ ok: true }); }   // oversikt/sett: dashbordets vanlige «sist sett»
    if (p === '/api/dashboard/billing/status') return J(BILLING);
    if (p === '/api/dashboard/profile') return J(PROFIL);
    if (p === '/api/dashboard/bookings') return J(st.bookinger);
    if (p === '/api/dashboard/stats') return J({ daily: [], months: [], months_with_data: [], completed_all_time: 40, record_customers_month: null, weekly_revenue: [] });
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/hours') return J([0, 1, 2, 3, 4, 5, 6].map(d => ({ weekday: d, is_closed: d === 0, open_time: '09:00', close_time: '18:00' })));
    if (p === '/api/dashboard/services') return J({ hoved: [{ id: 1, name: 'Klipp', sort: 0 }, { id: 2, name: 'Skin fade', sort: 1 }], tillegg: [] });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 0, vis_banner: false });
    if (p === '/api/dashboard/story/ledige-timer/data') return J({ tjenester: 2, har_ledige: true, apne_dager: 4, tilgjengelige_dager: 4, dager: [] });
    if (p === '/api/dashboard/loyalty') return J({ enabled: false, threshold: 10, pct: 100, participants: [], eligible: [], totals: {} });
    if (/date-overrides/.test(p)) return J({ overrides: [] });   // backendens form
    return J(/images|recent|referrals|winback|customers/.test(p) ? [] : {});
  });
  await page.goto(URL0, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#idagInnhold .idag-tom, #idagInnhold .idag-neste', { timeout: 15000 });
  await page.waitForTimeout(400);
  return { ctx, page, s, st, trykk: sel => (mobil && motor === 'chromium') ? page.tap(sel) : page.click(sel) };
}
const detalj = (page, id) => page.evaluate(id => openDetalj(id), id).then(() => page.waitForTimeout(150));
const D = '#bkDetailBackdrop';
const tilstand = page => page.evaluate(() => { const d = document.querySelector('#bkDetailBackdrop'); if (!d || d.hidden) return null; const q = s => d.querySelector(s), t = s => q(s)?.textContent.trim() ?? null;
  return { navn: t('.bk-detail-name'), tag: t('.tag'), avlys: t('.bk-avlys'), spm: t('.bk-avlys-spm'), knapper: [...d.querySelectorAll('.at-bekr-knapper button')].map(b => b.textContent + (b.disabled ? ' (av)' : '')),
    ok: t('.bk-avlyst-ok'), husk: t('.bk-avlys-husk'), feil: t('.bk-avlys-bekreft .fld-err'), komIkke: !!q('[data-ki]'),
    kontroller: q('.bk-avlys-bekreft') ? q('.bk-avlys-bekreft').querySelectorAll('a,button').length : null, sms: d.querySelectorAll('a[href^="sms:"]').length, tlfTekst: /telefonnummer|Gi beskjed/.test(d.textContent) }; });
const iKalender = (page, id) => page.evaluate(id => (CAL.alle || []).some(b => String(b.id) === id), id);
const iOversikt = (page, navn) => page.evaluate(navn => (document.getElementById('ovsIdag')?.innerText || '').includes(navn), navn);
const bilder = [];
const bilde = async (page, navn, tekst) => { await page.mouse.move(0, 0); const fil = `${OUT}/${navn}.png`; await page.screenshot({ path: fil }); bilder.push({ fil, tekst }); };

// ── 1. Hvem får «Fjern timen», og hvordan den ser ut (375 mørk) ──
{
  const { ctx, page, s } = await apne();
  await detalj(page, MADHAV);
  let t = await tilstand(page);
  sjekk(t && t.avlys === 'Fjern timen' && !t.komIkke, 'kommende time: «Fjern timen» i detaljvinduet (ingen «Kom ikke»)', JSON.stringify(t));
  const m = await page.evaluate(() => { const d = document.querySelector('#bkDetailBackdrop .bk-detail'), b = d.querySelector('.bk-avlys'), c = getComputedStyle(b), r = b.getBoundingClientRect(), dr = d.getBoundingClientRect();
    const x = document.createElement('span'); x.style.color = 'var(--bad)'; d.appendChild(x); const bad = getComputedStyle(x).color; x.remove();
    const tekst = document.createRange(); tekst.selectNodeContents(b.lastChild); const tr = tekst.getBoundingClientRect(), alt = document.createRange(); alt.selectNodeContents(b); const ar = alt.getBoundingClientRect();
    const sv = b.querySelector('svg'), sc = getComputedStyle(sv), sr = sv.getBoundingClientRect(), d0 = [...sv.querySelectorAll('path')].map(p => p.getAttribute('d')).join(' ');
    return { rod: c.color === bad, boks: c.borderTopWidth + ' ' + c.backgroundColor, h: Math.round(r.height), sist: d.lastElementChild === b, midt: Math.round((ar.left + ar.right) / 2 - (dr.left + dr.right) / 2),
      inline: b.firstElementChild === sv && !sv.querySelector('use') && sv.classList.contains('ikon'), foran: sr.right <= tr.left, ikonB: Math.round(sr.width), strek: sc.strokeLinecap + ' ' + sc.strokeLinejoin + ' ' + sc.strokeWidth + ' ' + sc.fill,
      strekRod: sc.stroke === bad, loddrette: (d0.match(/M[\d.]+ [\d.]+v[\d.]+/g) || []).length, haandtak: /V[\d.]+A/.test(d0), lokk: /M4 [\d.]+h16/.test(d0), aapen: !/z/i.test(d0) }; });
  sjekk(m.rod && m.boks === '0px rgba(0, 0, 0, 0)' && m.h >= 44 && m.sist && Math.abs(m.midt) <= 2, '«Fjern timen»: rød tekst, ingen boks, nederst i vinduet, midtstilt, ≥ 44 px trykkflate', JSON.stringify(m));
  sjekk(m.inline && m.foran && m.ikonB === 16 && m.strek === 'round round 2px none' && m.strekRod, 'søppelbøtte foran teksten: inline SVG i dashbordets strekstil (16 px, strek 2, runde ender, rød)', JSON.stringify(m));
  sjekk(m.lokk && m.haandtak && m.loddrette === 2 && m.aapen, 'ikonet: lokk med håndtak, åpen bøtte, to loddrette streker', JSON.stringify(m));
  for (const [id, hva] of [[JONAS, 'passert'], [EMIL, 'pågående'], [KARI, '«Kom ikke»'], [IDA, 'avbestilt av kunden']]) {
    await detalj(page, id); t = await tilstand(page);
    sjekk(t && t.avlys === null, `${hva} time: ingen «Fjern timen»`, JSON.stringify(t));
  }
  await detalj(page, ALI);
  sjekk((await tilstand(page)).avlys === 'Fjern timen', 'kommende time SENERE I DAG: «Fjern timen»');
  sjekk(s.avlys.length === 0 && s.errs.length === 0, '1 ingen kall, ingen JS-feil', s.errs.join(' | '));
  await ctx.close();
}
// ── 2. Bekreftelse → avlyst → «Gi beskjed til Madhav» (mobil), timen borte fra kalenderen og Oversikt ──
{
  const { ctx, page, s, trykk } = await apne();
  await page.click('#calOpenUpcoming'); await page.waitForSelector('#calOverlay .cal-block', { timeout: 8000 });
  sjekk(await iKalender(page, MADHAV) && await iKalender(page, ALI) && await iOversikt(page, 'Ali Hassan'), 'før: timene står i kalenderen og i I dag');
  await detalj(page, MADHAV);
  await trykk(`${D} .bk-avlys`); await page.waitForTimeout(150);
  let t = await tilstand(page);
  sjekk(t.spm === 'Fjerne timen til Madhav fredag 18.12 kl 15:00? Tiden blir ledig for andre.' && t.knapper.join('|') === 'Avbryt|Fjern timen' && t.avlys === null,
    'bekreftelsen: «Fjerne timen til Madhav fredag 18.12 kl 15:00? Tiden blir ledig for andre.» + «Avbryt» / «Fjern timen»', JSON.stringify(t));
  sjekk(s.avlys.length === 0 && await page.$eval(`${D} .bk-avlys-bekreft`, e => e.hasAttribute('data-bekreftelse')), 'ingenting er sendt ennå; bekreftelsen er merket data-bekreftelse');
  const kn = await page.$$eval(`${D} .at-bekr-knapper button`, b => b.map(x => Math.round(x.getBoundingClientRect().height)));
  sjekk(kn.every(h => h >= 44), 'bekreftelsesknappene ≥ 44 px', kn.join(','));
  await trykk(`${D} [data-avlys="avbryt"]`); await page.waitForTimeout(150);
  t = await tilstand(page);
  sjekk(t.avlys === 'Fjern timen' && t.spm === null && s.avlys.length === 0, '«Avbryt»: tilbake, ingenting avlyst', JSON.stringify(t));
  await trykk(`${D} .bk-avlys`); await page.waitForTimeout(100); await trykk(`${D} [data-avlys="ja"]`); await page.waitForTimeout(400);
  sjekk(s.avlys.length === 1 && s.avlys[0].metode === 'POST' && s.avlys[0].id === MADHAV && !s.avlys[0].body, 'POST /bookings/:id/avlys uten body, én gang', JSON.stringify(s.avlys));
  t = await tilstand(page);
  sjekk(t.ok === 'Timen er fjernet' && t.tag === 'Fjernet' && t.husk === 'Husk å si fra til Madhav.' && t.avlys === null && t.spm === null, 'etterpå: «Timen er fjernet» og «Husk å si fra til Madhav.»', JSON.stringify(t));
  sjekk(t.kontroller === 0 && t.sms === 0 && !t.tlfTekst, 'ingen knapp, ingen sms:-lenke og ingen «Gi beskjed» i vinduet', JSON.stringify(t));
  const hu = await page.evaluate(() => { const d = document.querySelector('#bkDetailBackdrop .bk-detail'), o = d.querySelector('.bk-avlyst-ok'), h = d.querySelector('.bk-avlys-husk'), x = document.createElement('span'); x.style.color = 'var(--mut)'; d.appendChild(x);
    const mut = getComputedStyle(x).color; x.remove(); const co = getComputedStyle(o), ch = getComputedStyle(h);
    return { dempet: ch.color === mut && ch.color !== co.color, liten: parseFloat(ch.fontSize) < parseFloat(co.fontSize), under: h.getBoundingClientRect().top >= o.getBoundingClientRect().bottom, sist: d.lastElementChild.lastElementChild === h }; });
  sjekk(hu.dempet && hu.liten && hu.under && hu.sist, 'linja er liten og dempet, rett under «Timen er fjernet», sist i vinduet', JSON.stringify(hu));
  sjekk(!(await iKalender(page, MADHAV)) && !(await page.$(`#calOverlay .cal-block[data-id="${MADHAV}"]`)), 'timen er borte fra kalenderen (som en time kunden har avbestilt)');
  await page.click(`${D} .bk-detail-close`); await page.waitForTimeout(150);
  // I dag: avlys en time senere i dag via kalenderblokka (ekte åpner) → borte fra Oversikt
  await page.click(`#calOverlay .cal-block[data-id="${ALI}"]`); await page.waitForTimeout(200);
  await trykk(`${D} .bk-avlys`); await page.waitForTimeout(100);
  sjekk((await tilstand(page)).spm === 'Fjerne timen til Ali tirsdag 15.12 kl 14:00? Tiden blir ledig for andre.', 'bekreftelsen for en time i dag', (await tilstand(page)).spm);
  await trykk(`${D} [data-avlys="ja"]`); await page.waitForTimeout(400);
  await page.click(`${D} .bk-detail-close`); await page.click('#calClose'); await page.waitForTimeout(250);
  sjekk(!(await iOversikt(page, 'Ali Hassan')) && !(await page.evaluate(() => (_upcoming || []).some(b => /Ali|Madhav/.test(b.name)))), 'den avlyste timen er borte fra Oversikt (I dag og Kommende)');
  sjekk(s.skriv.length === 0 && s.errs.length === 0, '2 ingen andre skrivekall, ingen JS-feil', s.skriv.concat(s.errs).join(' | '));
  await ctx.close();
}
// ── 3. Uten telefonnummer: samme linje, ingen egen tekst ──
{
  const { ctx, page, s, trykk } = await apne();
  await detalj(page, OLA); await trykk(`${D} .bk-avlys`); await page.waitForTimeout(100); await trykk(`${D} [data-avlys="ja"]`); await page.waitForTimeout(400);
  const t = await tilstand(page);
  sjekk(t.ok === 'Timen er fjernet' && t.husk === 'Husk å si fra til Ola.' && t.kontroller === 0 && !t.tlfTekst, 'uten telefonnummer: «Husk å si fra til Ola.», ingen tekst om telefonnummer, ingen knapp', JSON.stringify(t));
  sjekk(s.errs.length === 0, '3 ingen JS-feil', s.errs.join(' | '));
  await ctx.close();
}
// ── 4. Feil: 409 med grunnen, 500, og lukket vindu mens kallet går ──
{
  const st = { avlys409: 'Timen har startet og kan ikke avlyses.' };
  const { ctx, page, s, trykk } = await apne({ st });
  await page.click('#calOpenUpcoming'); await page.waitForSelector('#calOverlay .cal-block', { timeout: 8000 });
  await detalj(page, MADHAV); await trykk(`${D} .bk-avlys`); await page.waitForTimeout(100); await trykk(`${D} [data-avlys="ja"]`); await page.waitForTimeout(400);
  let t = await tilstand(page);
  sjekk(t.feil === 'Timen har startet og kan ikke avlyses.' && t.ok === null && t.knapper.join('|') === 'Avbryt|Fjern timen', '409: backendens grunn vises, ingenting er avlyst, knappene virker igjen', JSON.stringify(t));
  sjekk(await iKalender(page, MADHAV) && t.tag === 'Booket', '409: timen står som før i kalenderen');
  delete st.avlys409; st.avlysFeil = 500;
  await trykk(`${D} [data-avlys="ja"]`); await page.waitForTimeout(400);
  t = await tilstand(page);
  sjekk(t.feil === 'Kunne ikke fjerne timen. Prøv igjen.' && await iKalender(page, MADHAV), '500: «Kunne ikke fjerne timen. Prøv igjen.», timen står', JSON.stringify(t));
  delete st.avlysFeil;
  await trykk(`${D} [data-avlys="ja"]`); await page.waitForTimeout(400);
  sjekk((await tilstand(page)).ok === 'Timen er fjernet', 'nytt forsøk etter feil: avlyst');
  // Lukket vindu mens kallet går
  st.forsinkelse = 600;
  await page.click(`${D} .bk-detail-close`); await detalj(page, OLA); await trykk(`${D} .bk-avlys`); await page.waitForTimeout(100); await trykk(`${D} [data-avlys="ja"]`); await page.waitForTimeout(100);
  sjekk((await tilstand(page)).knapper.join('|') === 'Avbryt (av)|Fjerner … (av)', 'mens kallet går: «Fjerner …», knappene av', JSON.stringify((await tilstand(page)).knapper));
  await page.click(`${D} .bk-detail-close`); await page.waitForTimeout(900);
  sjekk(!(await iKalender(page, OLA)) && await tilstand(page) === null, 'vinduet lukket mens kallet gikk: timen er likevel borte fra kalenderen, vinduet åpnes ikke igjen');
  sjekk(s.errs.length === 0, '4 ingen JS-feil', s.errs.join(' | '));
  await ctx.close();
}
// ── 5. PC: samme kvittering, ingenting kopieres ──
{
  const { ctx, page, s } = await apne({ bredde: 1280 });
  await page.evaluate(() => navigator.clipboard.writeText('urørt'));
  await detalj(page, MADHAV); await page.click(`${D} .bk-avlys`); await page.waitForTimeout(100); await page.click(`${D} [data-avlys="ja"]`); await page.waitForTimeout(400);
  const klipp = await page.evaluate(() => navigator.clipboard.readText()).catch(e => 'FEIL ' + e.message), t = await tilstand(page);
  sjekk(t.ok === 'Timen er fjernet' && t.husk === 'Husk å si fra til Madhav.' && t.kontroller === 0 && klipp === 'urørt', 'PC: «Timen er fjernet» + linja, ingen knapp, utklippstavla urørt', `${klipp} · ${JSON.stringify(t)}`);
  await bilde(page, 'pc-fjernet-1280-mork', 'PC 1280: «Timen er fjernet» + «Husk å si fra til Madhav.»');
  sjekk(s.errs.length === 0, '5 ingen JS-feil', s.errs.join(' | '));
  await ctx.close();
}
// ── 6. Bilder 320/375 × mørk/lys + WebKit 375: knappen, bekreftelsen, fjernet (linja, ingen knapp), 409 ──
for (const [bredde, tema, motor = 'chromium'] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light'], [375, 'dark', 'webkit']]) {
  const T = `${motor === 'webkit' ? 'WebKit ' : ''}${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`, n = x => `${x}-${motor === 'webkit' ? 'webkit-' : ''}${bredde}-${tema === 'light' ? 'lys' : 'mork'}`;
  const st = {}; const { ctx, page, s, trykk } = await apne({ bredde, tema, motor, st });
  await page.click('#calOpenUpcoming'); await page.waitForSelector('#calOverlay .cal-block', { timeout: 8000 });
  await detalj(page, MADHAV); await bilde(page, n('1-knapp'), `«Fjern timen» nederst (${T})`);
  const inn = async () => page.evaluate(() => { const d = document.querySelector('#bkDetailBackdrop .bk-detail').getBoundingClientRect(); return d.left >= 0 && d.right <= innerWidth + 1 && d.bottom <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth; });
  sjekk(await inn(), `${T}: detaljvinduet innenfor skjermen`);
  await trykk(`${D} .bk-avlys`); await page.waitForTimeout(150); await bilde(page, n('2-bekreft'), `Bekreftelsen (${T})`);
  const k = await page.$$eval(`${D} .at-bekr-knapper button`, b => b.map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.height), Math.round(r.right)]; }));
  sjekk(await inn() && k.every(x => x[0] >= 44 && x[1] <= bredde), `${T}: bekreftelsen innenfor skjermen, knappene ≥ 44 px`, JSON.stringify(k));
  st.avlys409 = 'Timen har startet og kan ikke avlyses.'; await trykk(`${D} [data-avlys="ja"]`); await page.waitForTimeout(400);
  if (bredde === 375 && motor === 'chromium') await bilde(page, n('5-feil-409'), `409 fra backend med grunnen (${T})`);
  delete st.avlys409; await trykk(`${D} [data-avlys="ja"]`); await page.waitForTimeout(400);
  const t = await tilstand(page);
  sjekk(t.ok === 'Timen er fjernet' && t.husk === 'Husk å si fra til Madhav.' && t.kontroller === 0, `${T}: «Timen er fjernet» + «Husk å si fra til Madhav.», ingen knapp`, JSON.stringify(t));
  const hl = await page.$eval(`${D} .bk-avlys-husk`, e => { const r = e.getBoundingClientRect(); return { linjer: Math.round(r.height / parseFloat(getComputedStyle(e).lineHeight)), h: r.right <= innerWidth }; });
  sjekk(hl.linjer === 1 && hl.h && await inn(), `${T}: linja på én linje, innenfor skjermen`, JSON.stringify(hl));
  await bilde(page, n('3-fjernet'), `«Timen er fjernet» + «Husk å si fra til Madhav.» (${T})`);
  sjekk(s.errs.length === 0, `${T}: ingen JS-feil`, s.errs.join(' | '));
  await ctx.close();
}
// ── Lav skjerm, langt innhold: hvert trinn i «Fjern timen» er synlig uten at barberen ruller, og en oppfriskning flytter ikke arket (26.12.2026) ──
await Promise.all([[375, 553, 'dark'], [320, 568, 'light'], [320, 460, 'dark']].map(async ([bredde, hoyde, tema]) => {
  const T = `lav skjerm ${bredde}x${hoyde}`, liste = BOOKINGER(), b = liste.find(x => x.id === MADHAV);
  Object.assign(b, { name: 'Christoffer Alexander Wilhelmsen-Bjørnstad', service: 'Klipp, skjegg og varmt håndkle med barbering', addons: ['Hårvask', 'Varmt håndkle'], price_label: '690 kr', price_nok: 690, referral_discount: { pct: 15, price_after_nok: 587 },
    kundenotat: 'Kort på sidene, la det være litt lengde på toppen. Har sensitiv hud, så helst uten barberskum. Kommer kanskje fem minutter for sent.' });
  const { ctx, page, s, st, trykk } = await apne({ bredde, hoyde, tema, st: { bookinger: liste } }); await detalj(page, MADHAV);
  const synlig = (...v) => page.evaluate(v => { const a = document.querySelector('#bkDetailBackdrop .bk-detail').getBoundingClientRect(); return v.map(x => [...document.querySelectorAll('#bkDetailBackdrop ' + x)]).every(l => l.length && l.every(e => { const r = e.getBoundingClientRect(); return r.top >= a.top - 1 && r.bottom <= Math.min(a.bottom, innerHeight) + 1; })); }, v);
  const topp = () => page.$eval(`${D} .bk-detail`, e => Math.round(e.scrollTop));
  sjekk(await page.$eval(`${D} .bk-detail`, e => e.scrollHeight > e.clientHeight + 20), `${T}: arket er lengre enn skjermen (testen tester noe)`);
  await trykk(`${D} .bk-avlys`); sjekk(await synlig('.bk-avlys-spm', '.at-bekr-knapper button'), `${T}: spørsmålet, «Avbryt» og «Fjern timen» er synlige rett etter trykket`, await topp());
  const y = await topp(); await page.evaluate(id => renderDetalj(id), MADHAV); sjekk(y > 0 && await topp() === y, `${T}: ferske data flytter ikke arket`, `${y}→${await topp()}`);
  await trykk(`${D} [data-avlys="avbryt"]`); sjekk(await synlig('.bk-avlys'), `${T}: «Avbryt» → «Fjern timen» er fortsatt synlig`, await topp());
  await trykk(`${D} .bk-avlys`); st.avlys409 = 'Timen har startet og kan ikke avlyses.'; await trykk(`${D} [data-avlys="ja"]`); await page.waitForSelector(`${D} .bk-avlys-bekreft .fld-err`);
  sjekk(await synlig('.at-bekr-knapper button', '.bk-avlys-bekreft .fld-err'), `${T}: feilen og knappene er synlige`, await topp());
  delete st.avlys409; await trykk(`${D} [data-avlys="ja"]`); await page.waitForSelector(`${D} .bk-avlyst-ok`); sjekk(await synlig('.bk-avlyst-ok', '.bk-avlys-husk'), `${T}: «Timen er fjernet» er synlig`, await topp());
  await page.click(`${D} .bk-detail-close`); await detalj(page, ALI); sjekk(await topp() === 0, `${T}: en annen booking åpnes fra toppen`, await topp());
  sjekk(s.errs.length === 0, `${T}: ingen JS-feil`, s.errs.join(' | ')); await ctx.close();
}));
sjekk(prod === 0, 'ingen request mot trybarberhq.com', prod);
console.log('ark: ' + await lagArk(br, { tittel: 'Kalenderen — «Fjern timen» i detaljvinduet (320/375, mørk/lys)', bilder, ut: `${OUT}/ARK-avlys-timen.png`, kolonner: 4,
  merknad: 'TESTDATA i formen til backend-kontrakten (docs/kontrakt-avlys-timen.md) — mocket API, fast klokke tirsdag 15.12 kl. 12.' }));
await br.close(); if (wk) await wk.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

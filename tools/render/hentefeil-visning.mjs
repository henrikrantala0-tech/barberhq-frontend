// tools/render/hentefeil-visning.mjs — når en henting feiler, sier dashbordet at det ikke fikk hentet. Aldri en fast verdi (Henrik 25.12.2026).
// Alt går gjennom hentSvar() (dashboard.html): svaret, eller null = ukjent. Hver del prøver fire feil: 500, brutt nett, ødelagt JSON og 200 uten
// innholdet. 1 Kalenderen: arbeidstider og enkeltdager (aldri 08–20 som fasit, aldri «Stengt» på gjett, bookingene står). 2 «Kundene kan booke
// frem til» (aldri 28 dager på gjett). 3 Google Kalender (aldri «ikke tilkoblet» på gjett, knappen er borte). 4 Lag innlegg (aldri «ingen bilder»
// eller mørk plakat på gjett). I alle: «Prøv igjen» henter på nytt, og ekte tomme svar vises som før. Alt er mocket.   node … [--del 1,2,3,4]
// Bilder: .render-ut/hentefeil-visning/TESTDATA-*.png
import { chromium } from 'playwright'; import fs from 'node:fs'; import path from 'node:path';
import { apneDashbord, stoppServer, DATA, bookinger } from './fixtures/dashbord-full.mjs';
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/hentefeil-visning'); fs.mkdirSync(OUT, { recursive: true });
const DEL = (process.argv.includes('--del') ? process.argv[process.argv.indexOf('--del') + 1] : '1,2,3,4').split(',');
const br = await chromium.launch(); let feil = 0, ant = 0; const sjekk = (t, v, d = '') => { ant++; if (!v) feil++; console.log(`${v ? '  ok  ' : '  FEIL'}  ${t}${v ? '' : '  ' + d}`); };
const KLOKKE = '2026-11-26T10:00:00+01:00', FRI = '2026-11-27', SON = '2026-11-29';   // torsdag; fredag 27. er en fridag (enkeltdag), søndag er fast stengt
// Ingen bookinger på fridagen og søndagen, så de skal stå som stengt når vi VET det
const BK = bookinger(Date.parse(KLOKKE)).filter(b => ![b.start, b.end].some(t => [FRI, SON].includes(new Date(t).toLocaleDateString('sv', { timeZone: 'Europe/Oslo' }))));
const J = (r, o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
const FEIL = { '500': r => J(r, { error: 'x' }, 500), 'brutt nett': r => r.abort('failed'), 'ødelagt JSON': r => r.fulfill({ status: 200, contentType: 'application/json', body: '<h1>Feil' }), 'uten innhold': r => J(r, {}) };
// st.nede: stiene som feiler (null = alle svarer). st.svar: ekte svar per sti. st.kall: antall GET per sti.
async function aapne({ bredde, tema = 'dark', nede = [], hva = '500', svar = {}, data = {} }) {
  const st = { nede: new Set(nede), hva, svar, kall: {} };
  const d = await apneDashbord(br, { bredde, hoyde: bredde === 320 ? 568 : 812, tema, klokke: KLOKKE, mock: { data, bookinger: BK }, foerGoto: p => p.route(u => new URL(u).pathname.startsWith('/api/dashboard/'), r => {
    const q = new URL(r.request().url()).pathname.replace('/api/dashboard', ''); if (r.request().method() !== 'GET') return r.fallback(); st.kall[q] = (st.kall[q] || 0) + 1;
    return st.nede.has(q) ? FEIL[st.hva](r) : q in st.svar ? J(r, st.svar[q]) : r.fallback(); }) });
  d.page.setDefaultTimeout(8000); return { ...d, st, p: d.page, bilde: n => d.page.screenshot({ path: `${OUT}/TESTDATA-${bredde}-${tema}-${n}.png` }) };
}
const ferdig = async (T, d) => { sjekk(`${T}: ingen JS-feil`, !d.feil.length, d.feil.join()); await d.ctx.close(); };
const les = (p, q) => p.evaluate(q => { const e = document.querySelector(q); return e && e.checkVisibility() ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, q);
const flate = (p, q) => p.evaluate(q => { const b = document.querySelector(q), a = getComputedStyle(b, '::after'), r = b.getBoundingClientRect(); return Math.max(r.height, a.content === 'none' ? 0 : parseFloat(a.height) || 0); }, q);
const inni = (p, q) => p.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }, q);
const OVERRIDES = { overrides: [{ date: FRI, closed: true, open_time: null, close_time: null }] };
const jobber = []; const jobb = (del, f) => { if (DEL.includes(String(del))) jobber.push(f); };

// ── 1. Kalenderen ──
const kal = p => p.evaluate(([fri, son]) => { const chip = d => { const c = [...document.querySelectorAll('#calDaystrip .cal-chip')].find(c => { const x = new Date(+c.dataset.key); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${x.getDate()}` === d; }); return c ? c.getAttribute('aria-label') : 'mangler'; };
  const m = document.getElementById('calMangler'); return { stripe: m.checkVisibility() ? m.innerText.replace(/\s+/g, ' ').trim() : '', stengt: /stengt/i.test(document.getElementById('calOverlay').innerText + [...document.querySelectorAll('.cal-chip')].map(c => c.getAttribute('aria-label')).join()), fri: chip(fri), son: chip(son), bookinger: CAL.alle.length, feilskjerm: document.getElementById('calFeil').checkVisibility() }; }, [FRI, SON]);
const aapneKal = async p => { await p.evaluate(() => openKalender('today')); await p.waitForSelector('#calDaystrip .cal-chip', { state: 'attached' }); await p.waitForTimeout(200); };
const HVA = Object.keys(FEIL);
for (const [i, [bredde, tema, nede, tekst]] of [[320, 'dark', ['/hours'], 'arbeidstidene'], [375, 'dark', ['/date-overrides'], 'enkeltdagene'], [375, 'light', ['/hours', '/date-overrides'], 'arbeidstidene og enkeltdagene'],
  [1280, 'dark', ['/hours', '/date-overrides', '/services'], 'arbeidstidene, enkeltdagene og fargene på tjenestene'], [320, 'light', ['/date-overrides'], 'enkeltdagene'], [375, 'dark', ['/hours'], 'arbeidstidene']].entries()) jobb(1, async () => {
  const hva = HVA[i % 4], T = `kalenderen ${bredde} ${tema}, ${nede.join(' og ')} (${hva})`, d = await aapne({ bredde, tema, nede, hva, svar: { '/date-overrides': OVERRIDES } }), { p, st } = d; await aapneKal(p); const a = await kal(p);
  sjekk(`${T}: sier hva som mangler`, a.stripe === `Klarte ikke å hente ${tekst}. Prøv igjen`, JSON.stringify(a)); const vetFri = !nede.includes('/date-overrides'); sjekk(`${T}: bare det vi vet, står som stengt`, !/stengt/.test(a.son) && /stengt/.test(a.fri) === vetFri && a.stengt === vetFri, JSON.stringify(a));
  sjekk(`${T}: bookingene står`, a.bookinger > 0 && !a.feilskjerm, JSON.stringify(a)); sjekk(`${T}: 44 px trykkflate, innenfor skjermen`, await flate(p, '#calMangler .retry-lenke') >= 44 && await inni(p, '#calMangler'), String(await flate(p, '#calMangler .retry-lenke'))); await d.bilde(`1-kalender-${nede.map(x => x.slice(1)).join('-')}`);
  const n = st.kall[nede[0]]; await p.click('#calMangler .retry-lenke'); await p.waitForTimeout(500); const b = await kal(p); sjekk(`${T}: feiler det igjen, står beskjeden med en knapp som virker`, st.kall[nede[0]] > n && b.stripe === a.stripe && await p.isEnabled('#calMangler .retry-lenke'), JSON.stringify(b));
  st.nede.clear(); await p.click('#calMangler .retry-lenke'); await p.waitForFunction(() => document.getElementById('calMangler').hidden); const c = await kal(p); sjekk(`${T}: «Prøv igjen» gir riktige dager`, !c.stripe && /, stengt$/.test(c.fri) && /, stengt$/.test(c.son), JSON.stringify(c)); await d.bilde('1-kalender-hentet');
  nede.forEach(x => st.nede.add(x)); await p.evaluate(() => calFetch(true)); const e = await kal(p); sjekk(`${T}: feiler en senere oppfriskning, står det vi sist fikk`, !e.stripe && e.fri === c.fri && e.son === c.son, JSON.stringify(e)); await ferdig(T, d); });

// ── 2. «Kundene kan booke frem til» ──
const UTEN = { ...DATA.profile, booking_horizon_days: undefined };
for (const [bredde, tema, hva] of [[320, 'dark', '500'], [375, 'dark', 'brutt nett'], [375, 'light', 'ødelagt JSON'], [1280, 'dark', 'uten innhold']]) jobb(2, async () => {
  const T = `horisonten ${bredde} ${tema} (${hva})`, d = await aapne({ bredde, tema, nede: ['/booking-settings'], hva, svar: { '/profile': UTEN, '/date-overrides': OVERRIDES, '/booking-settings': { cluster_bookings: false, booking_horizon_days: 14 } } }), { p, st } = d;
  await p.evaluate(() => switchPanel('tjenester')); await p.waitForSelector('#edHorisont .retry-lenke', { state: 'attached', timeout: 8000 }).catch(() => {}); const a = await les(p, '#edHorisont');
  sjekk(`${T}: ingen dato, men beskjed`, a === 'Klarte ikke å hente hvor langt frem kundene kan booke. Prøv igjen', a); sjekk(`${T}: ingen dag tegnes som utenfor vinduet`, await p.evaluate(() => !document.querySelector('.ed-dag.vindu')));
  sjekk(`${T}: valget over er låst og tomt`, await p.evaluate(() => { const s = document.getElementById('bkHorisont'); return s.disabled && s.value === ''; })); await p.evaluate(() => document.getElementById('edHorisont').scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); sjekk(`${T}: innenfor skjermen`, await inni(p, '#edHorisont')); await d.bilde('2-horisont');
  st.nede.clear(); await p.click('#edHorisont .retry-lenke'); await p.waitForFunction(() => /frem til/.test(document.getElementById('edHorisont').textContent)); const b = await les(p, '#edHorisont'); sjekk(`${T}: «Prøv igjen» gir riktig dato`, b === 'Kundene kan booke frem til 10. desember.', b); await ferdig(T, d); });
jobb(2, async () => { const T = 'horisonten 375, bare innstillingen feiler', d = await aapne({ bredde: 375, nede: ['/booking-settings'], svar: { '/profile': { ...DATA.profile, booking_horizon_days: 7 }, '/date-overrides': OVERRIDES } }), { p } = d;
  await p.evaluate(() => switchPanel('tjenester')); await p.waitForFunction(() => document.getElementById('edHorisont').textContent, null, { timeout: 8000 }).catch(() => {}); const a = await les(p, '#edHorisont'); sjekk(`${T}: bruker barberens eget tall fra profilen`, a === 'Kundene kan booke frem til 3. desember.', a); await ferdig(T, d); });

// ── 3. Google Kalender ──
const G = p => p.evaluate(() => { const v = q => document.querySelector(q).checkVisibility(); return { tekst: document.getElementById('gcalStatus').innerText.replace(/\s+/g, ' ').trim(), knapp: v('#gcalBtn') ? document.getElementById('gcalBtn').innerText.trim() : '', tips: v('#gcalCtx') }; });
for (const [bredde, tema, hva] of [[320, 'dark', '500'], [375, 'dark', 'brutt nett'], [375, 'light', 'ødelagt JSON'], [1280, 'dark', 'uten innhold']]) jobb(3, async () => {
  const T = `Google ${bredde} ${tema} (${hva})`, d = await aapne({ bredde, tema, nede: ['/google/status'], hva, svar: { '/date-overrides': OVERRIDES, '/google/status': { connected: true, google_email: 'test@example.com', scope_ok: true, missing_scopes: [] } } }), { p, st } = d;
  await p.evaluate(() => switchPanel('tjenester')); await p.waitForSelector('#gcalStatus .retry-lenke', { state: 'attached', timeout: 8000 }).catch(() => {}); const a = await G(p);
  sjekk(`${T}: beskjed, aldri «ikke tilkoblet»`, a.tekst === 'Klarte ikke å sjekke Google Kalender. Prøv igjen', JSON.stringify(a)); sjekk(`${T}: ingen knapp å koble til eller fra med`, !a.knapp && !a.tips, JSON.stringify(a));
  await p.evaluate(() => document.getElementById('gcal').scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); sjekk(`${T}: innenfor skjermen`, await inni(p, '#gcal')); await d.bilde('3-google'); const url = p.url(); await p.evaluate(() => document.getElementById('gcalBtn').click()); sjekk(`${T}: knappen gjør ingenting når statusen er ukjent`, p.url() === url);
  st.nede.clear(); await p.click('#gcalStatus .retry-lenke'); await p.waitForFunction(() => !document.getElementById('gcalBtn').hidden); const b = await G(p); sjekk(`${T}: «Prøv igjen» viser at hen er koblet til`, /test@example\.com/.test(b.tekst) && /Koble fra/.test(b.knapp) && !b.tips, JSON.stringify(b)); await d.bilde('3-google-hentet'); await ferdig(T, d); });
jobb(3, async () => { const T = 'Google 375, faktisk ikke tilkoblet', d = await aapne({ bredde: 375, svar: { '/date-overrides': OVERRIDES } }), { p } = d; await p.evaluate(() => switchPanel('tjenester')); await p.waitForFunction(() => !/Sjekker/.test(document.getElementById('gcalStatus').textContent)); const a = await G(p);
  sjekk(`${T}: knappen «Koble til» står som før`, /Koble til/.test(a.knapp) && a.tips && !/Klarte/.test(a.tekst), JSON.stringify(a)); await ferdig(T, d); });

// ── 4. Lag innlegg ──
const P = p => p.evaluate(() => ({ tekst: document.getElementById('plakatScroll').innerText.replace(/\s+/g, ' ').trim(), maler: document.querySelectorAll('.plakat-kort').length }));
for (const [bredde, tema, nede, hva, tekst] of [[320, 'dark', ['/images'], '500', 'bildene dine'], [375, 'dark', ['/images', '/din-side'], 'brutt nett', 'bildene og utseendet ditt'], [375, 'light', ['/din-side'], 'uten innhold', 'utseendet ditt'], [1280, 'dark', ['/images'], 'ødelagt JSON', 'bildene dine'], [320, 'light', ['/plakat/regler'], '500', 'utseendet ditt']]) jobb(4, async () => {
  const T = `Lag innlegg ${bredde} ${tema}, ${nede.join(' og ')} (${hva})`, d = await aapne({ bredde, tema, nede, hva }), { p, st } = d; const lag = () => p.evaluate(() => document.getElementById('plakatOpenVerving').click());
  await p.evaluate(() => switchPanel('vekst')); await p.waitForTimeout(150); await lag(); await p.waitForSelector('#plakatOverlay.open'); await p.waitForTimeout(200); const a = await P(p);
  sjekk(`${T}: beskjed i stedet for malene`, a.tekst === `Klarte ikke å hente ${tekst}. Prøv igjen` && !a.maler, JSON.stringify(a)); sjekk(`${T}: 44 px trykkflate, innenfor skjermen`, await flate(p, '#plakatScroll .retry-lenke') >= 44 && await inni(p, '#plakatScroll .retry-lenke'), String(await flate(p, '#plakatScroll .retry-lenke'))); await d.bilde('4-innlegg');
  const n = st.kall[nede[0]]; await p.click('#plakatScroll .retry-lenke'); await p.waitForTimeout(400); const b = await P(p); sjekk(`${T}: feiler det igjen, står beskjeden`, st.kall[nede[0]] > n && b.tekst === a.tekst, JSON.stringify(b));
  st.nede.clear(); await p.click('#plakatScroll .retry-lenke'); await p.waitForSelector('.plakat-kort'); const c = await P(p); sjekk(`${T}: «Prøv igjen» viser malene`, c.maler === 3 && !/Klarte|Laster/.test(c.tekst), JSON.stringify(c)); await d.bilde('4-innlegg-hentet'); await ferdig(T, d); });
jobb(4, async () => { const T = 'Lag innlegg 375, faktisk ingen bilder', d = await aapne({ bredde: 375, svar: { '/images': [] } }), { p } = d; await p.evaluate(() => switchPanel('vekst')); await p.waitForTimeout(150); await p.evaluate(() => document.getElementById('plakatOpenVerving').click()); await p.waitForSelector('.plakat-kort'); const a = await P(p);
  sjekk(`${T}: malene med tomme bildeplasser, som før`, a.maler === 3 && /Tom bildeplass/.test(a.tekst), JSON.stringify(a)); await ferdig(T, d); });

const ko = [...jobber]; await Promise.all(Array.from({ length: 4 }, async () => { while (ko.length) { const j = ko.shift(); try { await j(); } catch (e) { feil++; console.log('  FEIL  ' + String(e.message).slice(0, 400)); } } }));
await br.close(); stoppServer(); console.log(`\n${ant - feil} av ${ant} ok${feil ? ` · ${feil} FEIL` : ''}   bilder: ${OUT}`); process.exit(feil ? 1 : 0);

// tools/render/kalender-dagstripe.mjs — kalenderens dagstripe (Henrik valgte forslag 1, 03.12.2026).
//
//   node tools/render/kalender-dagstripe.mjs
//
// «Nå» = lørdag 28.11.2026 10:20 Oslo, så stripa krysser inn i desember og søndag 29. er stengt.
// Verifiserer (måler, ikke bare bilde), 320/375/1280:
//   • BLÅTT BETYR BARE «I DAG»: ingen tekst i stripa er blå (dato, ukedag, antall); i dag = blå ring (inset), og utenfor
//     brikken (med luft) når i dag også er valgt; valgt dag fylt hvit som før
//   • antall i grått; «–» på stengt dag uten bookinger; tomt på åpen dag uten bookinger
//   • passerte dager dempet (ikke når valgt); loddrett månedsetikett («des») foran den første dagen i ny måned
//   • ingen «I dag»-knapp ved datoen; «I dag» øverst i datovelgeren går tilbake til i dag og lukker velgeren
//   • i dag har aria-current="date"; aria-label sier dag, «i dag», antall/stengt
//   • ingen prototype-rester (ProtoKal, ?dag, ?kort); ingen vannrett overflow; ingen pageerror; ingen request mot prod
// Skjermbilder: .render-ut/kalender-dagstripe/TESTDATA-<bredde>-{idag,annen-dag,datovelger}.png
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/kalender-dagstripe');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

const NAA = new Date('2026-11-28T09:20:00Z');
const SVC = [['s1','Klipp',30,350],['s2','Skin fade',40,450],['s3','Klipp + skjegg',45,550],['s4','Skjegg',20,200]];
const UUID = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
let nr = 1;
const bk = (name, si, startZ, x = {}) => { const [sid, svc, min, pris] = SVC[si]; const s = new Date(startZ);
  return { id: UUID(nr++), name, service: svc, service_id: sid, start: s.toISOString(), end: new Date(s.getTime() + min * 60000).toISOString(), status: 'bekreftet',
    kilde: 'bookingside', phone: '+4791234567', price_nok: pris, price_label: pris + ' kr', created_at: '2026-10-20T10:00:00Z', ...x }; };
function data(){
  const l = [bk('Jonas Berg', 0, '2026-11-28T08:00:00Z'), bk('Andreas Arnesen', 1, '2026-11-28T08:45:00Z', { status: 'ikke_mott' }),
    bk('Markus Lie', 2, '2026-11-28T09:30:00Z'), bk('Emil Nordby', 3, '2026-11-28T10:30:00Z'), bk('Ali Hassan', 1, '2026-11-28T11:00:00Z'),
    bk('Kristian Aas', 0, '2026-11-28T11:15:00Z'), bk('Daniel Ruud', 0, '2026-11-28T12:30:00Z')];
  const NAVN = ['Thomas Bakke','Ola Nordmann','Per Hansen','Sindre Moe','Henrik Dahl'];
  for (let d = -12; d <= 20; d++) { if (d === 0) continue; const dag = new Date(Date.UTC(2026, 10, 28 + d)); if (dag.getUTCDay() === 0) continue;
    const antall = [2, 5, 3, 6, 1, 4, 0][(d + 14) % 7]; for (let j = 0; j < antall; j++) l.push(bk(NAVN[(d + j + 20) % 5], (j + d + 20) % 4, new Date(Date.UTC(2026, 10, 28 + d, 7 + j, 0)).toISOString())); }
  return l;
}
const HOURS = [1,2,3,4,5].map(wd => ({ weekday: wd, is_closed: false, open_time: '08:00', close_time: '17:00', breaks: [] }))
  .concat([{ weekday: 6, is_closed: false, open_time: '09:00', close_time: '15:00', breaks: [] }, { weekday: 0, is_closed: true, open_time: null, close_time: null, breaks: [] }]);
const BILLING = { subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', sidemal: 'v2',
  publisert_at: '2026-11-01T10:00:00Z', needs_attention: false, cancel_at_period_end: false, current_period_end: '2026-12-27T00:00:00Z', sms_pakke_kan_kjopes: false };

let prod = 0;
const browser = await chromium.launch();
const rapport = []; let feil = 0;
const sjekk = (ok, navn, detalj = '') => { rapport.push({ sjekk: navn, resultat: ok ? 'OK ✓' : '✗ ' + String(detalj).slice(0, 220) }); if (!ok) feil++; };
async function aapne(bredde, hoyde){
  const ctx = await browser.newContext({ viewport: { width: bredde, height: hoyde }, deviceScaleFactor: 2, colorScheme: 'dark', reducedMotion: 'reduce', timezoneId: 'Europe/Oslo', hasTouch: bredde < 720, isMobile: bredde < 720 });
  const page = await ctx.newPage(); await page.clock.setFixedTime(NAA);
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(u => { const x = new URL(u); return x.hostname === 'api.trybarberhq.com' && !x.pathname.startsWith('/api/'); }, r => { prod++; return r.abort(); });
  const bookinger = data();
  await page.route('**/api/**', route => { const req = route.request(), u = new URL(req.url()), p = u.pathname;
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/oversikt/sett') return J({ forrige: null, sett: NAA.toISOString() });
    if (req.method() !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/billing/status') return J(BILLING);
    if (p === '/api/dashboard/profile') return J({ booking_horizon_days: 28, hasPassword: true, name: 'Test', shop: 'Testsalong', email: 't@example.no', slug: 'testsalong' });
    if (p === '/api/dashboard/stats') return J({ daily: [], months: [], months_with_data: [], completed_all_time: 142, record_customers_month: null, weekly_revenue: [] });
    if (p === '/api/dashboard/bookings') return J(bookinger);
    if (p === '/api/dashboard/hours') return J(HOURS);
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/services') return J({ hoved: SVC.map(([id, name, duration, price], i) => ({ id, name, duration, price, sort: i })), tillegg: [] });
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 2, vis_banner: false });
    return J(/images|recent|referrals|winback|customers/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof _bookingerLastet !== 'undefined' && _bookingerLastet, null, { timeout: 15000 });
  await page.click('#calOpenUpcoming'); await page.waitForSelector('#calDays .cal-day'); await page.waitForTimeout(400);
  return { ctx, page, errs };
}
const BLA = /rgb\((77, 139, 255|47, 128, 237|0, 113, 227)\)/;
const stripe = page => page.evaluate(() => {
  const ch = [...document.querySelectorAll('#calDaystrip .cal-chip')];
  const info = c => { const cs = getComputedStyle(c), t = s => getComputedStyle(c.querySelector(s));
    return { key: +c.dataset.key, wd: c.querySelector('.chip-wd').textContent, d: c.querySelector('.chip-d').textContent, ant: c.querySelector('.chip-ant').textContent,
      idag: c.classList.contains('is-today'), valgt: c.classList.contains('active'), forbi: c.classList.contains('forbi'), skygge: cs.boxShadow, bg: cs.backgroundColor,
      farger: [t('.chip-wd').color, t('.chip-d').color, t('.chip-ant').color], opac: +t('.chip-d').opacity, aria: c.getAttribute('aria-label'), cur: c.getAttribute('aria-current') }; };
  const mnd = [...document.querySelectorAll('#calDaystrip .chip-mnd')].map(m => ({ tekst: m.textContent, wm: getComputedStyle(m).writingMode, neste: m.nextElementSibling && m.nextElementSibling.querySelector('.chip-d').textContent }));
  return { ch: ch.map(info), mnd, knapp: !!document.getElementById('calToday'), proto: typeof window.ProtoKal !== 'undefined' || /[?&](dag|kort)=/.test(document.documentElement.innerHTML.replace(/<!--[\s\S]*?-->/g, '')),
    ow: document.documentElement.scrollWidth - innerWidth, dato: document.getElementById('calDateBtn').textContent.trim() };
});

for (const [b, h] of [[320, 568], [375, 812], [1280, 900]]) {
  const { ctx, page, errs } = await aapne(b, h); const id = String(b);
  let s = await stripe(page);
  const idag = s.ch.find(c => c.idag);
  sjekk(!s.knapp, `${id}: ingen «I dag»-knapp ved datoen`);
  sjekk(!s.proto, `${id}: ingen prototype-rester (ProtoKal / ?dag / ?kort)`);
  sjekk(idag && idag.valgt && BLA.test(idag.skygge) && /^rgb\(\S+ \S+ \S+\) 0px 0px 0px 2px, /.test(idag.skygge), `${id}: i dag valgt = hvit fylling + blå ring utenfor (med luft)`, idag && idag.skygge);
  sjekk(s.ch.every(c => c.farger.every(f => !BLA.test(f))), `${id}: ingen blå tekst i stripa (blått = bare i dag-ringen)`, JSON.stringify(s.ch.filter(c => c.farger.some(f => BLA.test(f))).map(c => [c.d, c.farger])));
  const son = s.ch.find(c => c.wd === 'Søn' && c.d === '29'), tom = s.ch.find(c => !c.idag && c.ant === '' );
  sjekk(son && son.ant === '–' && /stengt/.test(son.aria), `${id}: stengt dag uten bookinger viser «–»`, JSON.stringify(son));
  sjekk(s.ch.filter(c => /^\d+$/.test(c.ant)).every(c => /, \d+ booking/.test(c.aria)), `${id}: antall i grått med aria-label`);
  sjekk(!tom || /ingen bookinger/.test(tom.aria), `${id}: åpen dag uten bookinger: tomt antall`, JSON.stringify(tom));
  sjekk(idag.cur === 'date' && /, i dag/.test(idag.aria), `${id}: i dag har aria-current="date" og «i dag» i aria-label`, JSON.stringify([idag.cur, idag.aria]));
  sjekk(s.mnd.length >= 1 && s.mnd[0].tekst === 'des' && s.mnd[0].neste === '1' && /vertical/.test(s.mnd[0].wm), `${id}: loddrett månedsetikett «des» foran 1. desember`, JSON.stringify(s.mnd));
  sjekk(s.ow <= 0, `${id}: ingen vannrett overflow`, s.ow);
  await page.screenshot({ path: path.join(OUT, `TESTDATA-${b}-idag.png`) });
  // Annen dag (to dager tilbake): passerte dager dempet, i dag = blå ring INNENFOR kanten (ikke valgt)
  await page.evaluate(() => calGoto(calNesteKey(osloTodayKey(), -2))); await page.waitForTimeout(250);
  s = await stripe(page);
  const id2 = s.ch.find(c => c.idag), valgt = s.ch.find(c => c.valgt), forbi = s.ch.filter(c => c.forbi && !c.valgt);
  sjekk(!id2.valgt && /inset/.test(id2.skygge) && BLA.test(id2.skygge), `${id}: i dag (ikke valgt) = blå ring innenfor kanten`, id2.skygge);
  sjekk(valgt && valgt.d === '26' && valgt.forbi && valgt.opac === 1, `${id}: valgt passert dag er ikke dempet`, JSON.stringify(valgt));
  sjekk(forbi.length > 0 && forbi.every(c => c.opac < 0.5), `${id}: passerte dager dempet`, JSON.stringify(forbi.map(c => [c.d, c.opac])));
  sjekk(s.dato.startsWith('Torsdag 26. nov'), `${id}: datoknappen viser valgt dag`, s.dato);
  await page.screenshot({ path: path.join(OUT, `TESTDATA-${b}-annen-dag.png`) });
  // Datovelgeren: «I dag» øverst → tilbake til i dag og lukket
  await page.click('#calDateBtn'); await page.waitForTimeout(200);
  const mp = await page.evaluate(() => { const f = document.querySelector('#calMonthpick').firstElementChild; return { forst: f && f.matches('[data-mp-idag]'), tekst: f && f.textContent }; });
  sjekk(mp.forst && /^I dag/.test(mp.tekst), `${id}: «I dag» øverst i datovelgeren`, JSON.stringify(mp));
  await page.screenshot({ path: path.join(OUT, `TESTDATA-${b}-datovelger.png`) });
  await page.click('[data-mp-idag]'); await page.waitForTimeout(200);
  sjekk(await page.evaluate(() => CAL.active === osloTodayKey() && document.getElementById('calMonthpick').hidden && document.querySelector('#calDaystrip .cal-chip.active.is-today') !== null),
    `${id}: «I dag» i datovelgeren går tilbake til i dag og lukker velgeren`);
  // Desktop: piltastene bytter fortsatt dag
  if (b === 1280) { const for1 = await page.evaluate(() => CAL.active); await page.focus('#calOverlay'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
    sjekk(await page.evaluate(k => CAL.active === calNesteKey(k, 1), for1), `${id}: piltast høyre bytter til neste dag`); }
  sjekk(errs.length === 0, `${id}: ingen pageerror`, errs.join(' | '));
  await ctx.close();
}
sjekk(prod === 0, 'ingen request mot prod', prod);
await browser.close(); server.close();
console.table(rapport); console.log(`\n${rapport.length - feil}/${rapport.length} OK · ${OUT}`);
process.exit(feil ? 1 : 0);

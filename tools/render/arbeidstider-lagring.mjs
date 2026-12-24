// tools/render/arbeidstider-lagring.mjs — «Lagre arbeidstider» og ulagrede tider (24.12.2026).
//
//   node tools/render/arbeidstider-lagring.mjs        → .render-ut/arbeidstider-lagring/*.png
//
// Mocken svarer som backend: PUT /hours med dry_run:true gir { ok, dry_run, berorte } uten å lagre; uten dry_run lagres tidene.
//  1. Ingen berørte: dry_run, så lagring. 2. Innkortet dag (18 → 17) med time 17:30: varsel, ingenting lagret; Avbryt lar tidene stå
//     som ulagret; «Lagre likevel» sender det samme. En time som ALT lå utenfor, varsles ikke. 3. Stengt dag, flere timer.
//  4. Sjekken feiler (500, uleselig, nett): ingenting lagres; «Prøv igjen» bruker tidene som står nå. 5. 400-tekst vises ordrett.
//  6. Sjekken av de gamle tidene feiler → alle vises. 7. 409 ved «Lagre likevel»: teksten i dialogen, ingenting lukkes. 7b/7c. Pause oppå en time: aldri «Lagre likevel», men hva barberen må gjøre.
//  8. Endring mens tidene hentes: står. 9. Endring mens de lagres: står som ulagret. 10. Bryter/pause endret + ny versjon: stripe, ikke
//     ny lasting; er endringen lagret, lastes siden på nytt. 11. Enkeltdager: «Prøv igjen» bruker tidene som står nå.
// Alt under /api mocket; ingen kall til prod.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/arbeidstider-lagring');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const br = await chromium.launch();
let feil = 0, ok = 0, prod = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d !== '' ? '  ' + String(d).slice(0, 300) : '')); } };
const vent = ms => new Promise(r => setTimeout(r, ms));
// Uka fra mandag 28.12.2026. wd = backendens ukedag (0 = søndag).
const BK = [
  { id: 'b1', name: 'Jonas Berg', wd: 5, fra: '17:30', til: '18:00', dato: '2027-01-08' },
  { id: 'b2', name: 'Kristoffer Alexander Østensen-Grimstad', wd: 5, fra: '12:00', til: '12:30', dato: '2027-01-08' },
  { id: 'b3', name: 'Mats Lie', wd: 5, fra: '14:00', til: '14:30', dato: '2027-01-15' },
  { id: 'gml', name: 'Sent Avtalt', wd: 4, fra: '20:00', til: '20:30', dato: '2027-01-07' },   // utenfor også med de gamle tidene
];
const iPause = (b, breaks) => (breaks || []).some(p => p.weekday === b.wd && p.start_time < b.til && p.end_time > b.fra);   // som backend: også timer i en pause er med i berorte
const berorteAv = (days, breaks) => BK.filter(b => { const d = days.find(x => x.weekday === b.wd); return d.is_closed || b.fra < d.open_time || b.til > d.close_time || iPause(b, breaks); })
  .map(b => ({ id: b.id, name: b.name, service: 'Skinfade', kilde: 'bookingside', dato: b.dato, start: `${b.dato}T${b.fra}:00+01:00`, end: `${b.dato}T${b.til}:00+01:00` }));
async function side({ bredde = 375, tema = 'dark', o = {} } = {}) {
  const ctx = await br.newContext({ viewport: { width: bredde, height: bredde >= 768 ? 900 : 700 }, deviceScaleFactor: 2, timezoneId: 'Europe/Oslo', reducedMotion: 'reduce' });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); await page.clock.install({ time: new Date('2026-12-28T09:00:00Z') });
  const errs = [], put = [], ed = [], st = { etag: '"a-ssl"', lastinger: 0, dry: 0 }; page.on('pageerror', e => errs.push(e.message));
  let lagret = [0, 1, 2, 3, 4, 5, 6].map(wd => ({ weekday: wd, is_closed: wd === 0, open_time: '10:00', close_time: '18:00', breaks: [] }));
  page.on('request', q => { if (q.resourceType() === 'document' && q.method() === 'GET' && /dashboard\.html/.test(q.url())) st.lastinger++; });
  await page.route(u => u.hostname === 'api.trybarberhq.com', r => { prod++; return r.abort(); });
  await page.route('**/no/dashboard.html', r => r.request().method() === 'HEAD' ? r.fulfill({ status: 200, headers: { ETag: st.etag }, body: '' }) : r.continue());
  await page.route(u => /^\/(api|book|images)\//.test(u.pathname), async route => {
    const q = route.request(), p = new URL(q.url()).pathname, J = (x, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) });
    if (p === '/api/dashboard/hours') {
      if (q.method() === 'GET') { const svar = JSON.parse(JSON.stringify(lagret)); if (o.getMs) await vent(o.getMs); return J(svar); }
      const b = JSON.parse(q.postData()); put.push(b);
      if (b.dry_run) { st.dry++;
        if (o.dry === 'nett') return route.abort(); if (o.dry === 'tull') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":tr' });
        if (o.dry === 'uten') return J({ ok: true, dry_run: true });
        if (typeof o.dry === 'number' || (o.dryAndre && st.dry === 2)) return J({ error: 'Avvist av backend i testen.' }, o.dry || o.dryAndre);
        return J({ ok: true, dry_run: true, berorte: berorteAv(b.days, b.breaks) }); }
      if (o.putMs) await vent(o.putMs);
      if (o.put409) return J({ error: 'Du har en booking fredag 8. jan. kl. 12:00. Flytt den før du legger inn pausen.' }, 409);
      const kol = BK.find(x => iPause(x, b.breaks)); if (kol) return J({ error: `Du har en booking ${kol.dato} ${kol.fra}. Flytt den før du legger inn pausen.` }, 409);
      lagret = b.days.map(d => ({ ...d, breaks: (b.breaks || []).filter(x => x.weekday === d.weekday) })); return J({ ok: true });
    }
    if (p === '/api/dashboard/date-overrides' && q.method() !== 'GET') { const b = JSON.parse(q.postData()); ed.push(b); if (b.dry_run && o.edFeil) return J({ error: 'x' }, 500); return J({ ok: true, ...(b.dry_run ? { dry_run: true } : {}), berorte: [] }); }
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (q.method() !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/dagskille') return J({ dagskille: '05:00' });
    if (p === '/api/dashboard/billing/status') return J({ subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', sidemal: 'v2', needs_attention: false, sms_pakke_kan_kjopes: false });
    if (p === '/api/dashboard/profile') return J({ hasPassword: true, name: 'Test', shop: 'Grand Barber', email: 't@example.no', slug: 'grand-barber', grafstil: 'gradient' });
    if (p === '/api/dashboard/services') return J({ hoved: [{ id: 's1', name: 'Skinfade', min: 30, price: 350, sort: 0 }], tillegg: [] });
    if (p.startsWith('/book/')) return route.fulfill({ status: 404, body: '' });
    return J(/images|bookings|recent|referrals|winback|customers|anmeldelser/.test(p) ? [] : {});
  });
  await page.goto(`http://localhost:${server.address().port}/no/dashboard.html`, { waitUntil: 'networkidle' });
  if (!o.vent) { await page.evaluate(() => switchPanel('tjenester')); await page.waitForSelector('#hoursList .day-wrap'); await page.waitForTimeout(250); }
  return { ctx, page, errs, put, ed, st, o };
}
const til = (page, i, v) => page.fill(`#hoursList input[data-i="${i}"][data-f="end"]`, v);   // i: 0 = mandag
const bryter = (page, n) => page.$eval(`#hoursList .day-wrap:nth-child(${n}) input[type="checkbox"]`, e => e.click());
const tilV = (page, i) => page.$eval(`#hoursList input[data-i="${i}"][data-f="end"]`, e => e.value);
const lagre = async page => { await page.click('#saveHours'); await page.waitForFunction(() => document.getElementById('saveHours').textContent !== 'Lagrer …'); await page.waitForTimeout(250); };
const synlig = (page, s) => page.$eval(s, e => e.checkVisibility());
const feilSynlig = page => page.$eval('#hoursErr', e => e.checkVisibility() && e.getBoundingClientRect().height > 0);
const txt = (page, s) => page.$eval(s, e => e.innerText.replace(/\s+/g, ' ').trim());
const slag = put => put.map(b => b.dry_run ? 'sjekk' : 'LAGRE').join();
const ferdig = async (navn, s) => { sjekk(s.errs.length === 0, navn + ': ingen JS-feil', s.errs.join(' | ')); await s.ctx.close(); };

const tester = [
  async () => { const s = await side(), { page, put } = s; await til(page, 0, '17:00'); await lagre(page);
    sjekk(slag(put) === 'sjekk,sjekk,LAGRE' || slag(put) === 'sjekk,LAGRE', '1 ingen nye berørte: sjekkes, så lagres', slag(put));
    sjekk(!(await synlig(page, '#htBekreft')) && put.at(-1).days.find(d => d.weekday === 1).close_time === '17:00' && put.at(-1).dry_run === undefined, '1 lagret uten varsel (timen som alt lå utenfor, varsles ikke)');
    sjekk(!(await page.evaluate(() => _ulagret.timer)), '1 ikke lenger ulagret'); await ferdig('1', s); },
  ...[[320, 'dark'], [375, 'dark'], [375, 'light'], [1280, 'dark']].map(([bredde, tema]) => async () => { const t = `2 ${bredde} ${tema}`, s = await side({ bredde, tema }), { page, put } = s;
    await til(page, 4, '17:00'); await lagre(page);
    sjekk(await synlig(page, '#htBekreft') && !put.some(b => !b.dry_run), `${t}: varsel, ingenting lagret`, slag(put));
    sjekk(await txt(page, '#htBekreftH') === '1 booking havner utenfor' && /^Jonas Berg/.test(await txt(page, '#htBekreftListe')) && !/Sent Avtalt/.test(await txt(page, '#htBekreftListe')), `${t}: bare timen endringen rammer`, await txt(page, '#htBekreftListe'));
    await page.screenshot({ path: `${OUT}/TESTDATA-en-${bredde}-${tema}.png` });
    await page.click('#htBekreftAvbryt'); await page.waitForTimeout(150);
    sjekk(!(await synlig(page, '#htBekreft')) && !put.some(b => !b.dry_run) && await tilV(page, 4) === '17:00' && await page.evaluate(() => _ulagret.timer), `${t}: Avbryt lagrer ingenting, tiden står som ulagret`);
    await bryter(page, 5); await lagre(page);
    sjekk(await txt(page, '#htBekreftH') === '3 bookinger havner utenfor', `${t}: 3 stengt fredag, tre timer`, await txt(page, '#htBekreftH'));
    const m = await page.evaluate(() => { const r = document.querySelector('#htBekreft .pause-modal').getBoundingClientRect(); return { inne: r.top >= 0 && r.bottom <= innerHeight + 1, sw: document.documentElement.scrollWidth - innerWidth, knapp: Math.min(...[...document.querySelectorAll('#htBekreft .at-bekr-knapper button')].map(b => b.getBoundingClientRect().height)) }; });
    sjekk(m.inne && m.sw <= 0 && m.knapp >= 44, `${t}: dialogen innenfor skjermen, ingen overflyt, knapper ≥ 44 px`, JSON.stringify(m));
    await page.screenshot({ path: `${OUT}/TESTDATA-flere-${bredde}-${tema}.png` });
    await page.click('#htBekreftOk'); await page.waitForTimeout(500);
    sjekk(put.at(-1).dry_run === undefined && put.at(-1).days.find(d => d.weekday === 5).is_closed && !(await synlig(page, '#htBekreft')) && !(await page.evaluate(() => _ulagret.timer)), `${t}: «Lagre likevel» lagrer og lukker`);
    await ferdig(t, s); }),
  ...['nett', 'tull', 'uten', 500].map(dry => async () => { const t = '4 ' + dry, s = await side({ o: { dry } }), { page, put, o } = s;
    await til(page, 0, '17:00'); await lagre(page);
    sjekk(!put.some(b => !b.dry_run) && await txt(page, '#hoursErr') === 'Klarte ikke å sjekke bookingene. Ingenting er lagret. Prøv igjen', `${t}: ingenting lagret, feilen vises`, await txt(page, '#hoursErr')); sjekk(await feilSynlig(page), `${t}: feilen er synlig på skjermen`);
    if (dry === 500) for (const b of [320, 375]) { await page.setViewportSize({ width: b, height: 700 }); await page.locator('#hoursErr').evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/TESTDATA-sjekk-feilet-${b}.png` }); }
    o.dry = null; await til(page, 0, '16:00'); await page.click('#hoursErr .retry-lenke'); await page.waitForTimeout(500);
    sjekk(put.at(-1).dry_run === undefined && put.at(-1).days.find(d => d.weekday === 1).close_time === '16:00' && await txt(page, '#hoursErr') === '', `${t}: «Prøv igjen» lagrer tiden som står nå`, JSON.stringify(put.at(-1).days[0])); await ferdig(t, s); }),
  async () => { const s = await side({ o: { dry: 400 } }), { page, put } = s; await til(page, 0, '17:00'); await lagre(page);
    sjekk(await txt(page, '#hoursErr') === 'Avvist av backend i testen.' && slag(put) === 'sjekk', '5 400: teksten ordrett, ingenting lagret', await txt(page, '#hoursErr')); sjekk(await feilSynlig(page), '5 400: teksten er synlig på skjermen'); await ferdig('5', s); },
  async () => { const s = await side({ o: { dryAndre: 500 } }), { page, put } = s; await til(page, 4, '17:00'); await lagre(page);
    sjekk(await txt(page, '#htBekreftH') === '2 bookinger havner utenfor' && !put.some(b => !b.dry_run), '6 gamle tider kan ikke sjekkes: alle vises', await txt(page, '#htBekreftH')); await ferdig('6', s); },
  async () => { const s = await side({ o: { put409: true } }), { page } = s; await til(page, 4, '17:00'); await lagre(page); await page.click('#htBekreftOk'); await page.waitForTimeout(300);
    sjekk(await synlig(page, '#htBekreft') && /Flytt den før/.test(await txt(page, '#htBekreftFeil')) && !(await synlig(page, '#htBekreftOk')), '7 409: teksten i dialogen, «Lagre likevel» er borte');
    await page.keyboard.press('Escape'); await page.waitForTimeout(100); sjekk(!(await synlig(page, '#htBekreft')) && await page.evaluate(() => _ulagret.timer), '7 Escape lukker, fortsatt ulagret'); await ferdig('7', s); },
  async () => { const s = await side(), { page, o } = s; await page.evaluate(() => switchPanel('oversikt')); await page.clock.fastForward(40000); o.getMs = 900;
    await page.evaluate(() => { switchPanel('tjenester'); }); await page.waitForTimeout(150); await til(page, 0, '16:30'); await page.waitForTimeout(1300);
    sjekk(await tilV(page, 0) === '16:30' && await page.evaluate(() => hours[0].end) === '16:30' && !(await page.$eval('#saveHours', b => b.disabled)), '8 endring mens tidene hentes: står, og kan lagres', await tilV(page, 0)); await ferdig('8', s); },
  async () => { const s = await side({ o: { putMs: 700 } }), { page, put } = s; await til(page, 0, '17:00'); await page.click('#saveHours'); await page.waitForTimeout(350); await til(page, 0, '15:00'); await page.waitForTimeout(1200);
    sjekk(put.at(-1).days.find(d => d.weekday === 1).close_time === '17:00' && await tilV(page, 0) === '15:00' && await page.evaluate(() => _ulagret.timer), '9 endring under lagring: det sjekkede lagres, resten står som ulagret', await tilV(page, 0)); await ferdig('9', s); },
  // 7b/7c: ny pause oppå en time. Backend avviser all lagring, så «Lagre likevel» skal ALDRI vises. 7c: samme time havner også utenfor.
  ...[['7b', 320, 'dark', false], ['7b', 375, 'dark', false], ['7b', 375, 'light', false], ['7c', 375, 'dark', true]].map(([nr, bredde, tema, ute]) => async () => { const t = `${nr} ${bredde} ${tema}`, s = await side({ bredde, tema }), { page, put } = s;
    if (ute) await til(page, 4, '17:45');
    await page.evaluate(([a, b]) => { hours[4].breaks = [{ start: a, end: b }]; merkUlagret('timer'); }, ute ? ['17:15', '17:45'] : ['12:00', '12:30']); await lagre(page);
    sjekk(await synlig(page, '#htBekreft') && !(await synlig(page, '#htBekreftOk')) && !put.some(b => !b.dry_run), `${t}: dialogen uten «Lagre likevel», ingenting lagret`, slag(put));
    sjekk(await txt(page, '#htBekreftH') === 'Pausen treffer en booking' && await txt(page, '#htBekreftTekst') === 'Ingenting er lagret. Velg en annen tid på pausen, eller fjern timen i kalenderen først.' && new RegExp('^' + (ute ? 'Jonas Berg' : 'Kristoffer')).test(await txt(page, '#htBekreftListe')), `${t}: hvilken time, og hva barberen må gjøre`, await txt(page, '#htBekreft'));
    const m = await page.evaluate(() => { const r = document.querySelector('#htBekreft .pause-modal').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth; }); sjekk(m, `${t}: innenfor skjermen`);
    if (!ute) await page.screenshot({ path: `${OUT}/TESTDATA-pause-${bredde}-${tema}.png` });
    await page.click('#htBekreftAvbryt'); await page.waitForTimeout(100); sjekk(!(await synlig(page, '#htBekreft')) && await page.evaluate(() => _ulagret.timer), `${t}: «Lukk» lukker, fortsatt ulagret`);
    await page.evaluate(() => { hours[4].breaks = []; hours[4].end = '17:00'; merkUlagret('timer'); }); await lagre(page);
    sjekk(await synlig(page, '#htBekreftOk') && await txt(page, '#htBekreftTekst') === 'Bookingene avlyses ikke automatisk.', `${t}: neste varsel uten pausetreff har «Lagre likevel» igjen`); await ferdig(t, s); }),
  // 7d: pausen treffer flere: tittelen sier hvor mange, og alle vises.
  ...[320, 375].map(bredde => async () => { const t = '7d ' + bredde, s = await side({ bredde }), { page, put } = s;
    await page.evaluate(() => { hours[4].breaks = [{ start: '12:00', end: '14:30' }]; merkUlagret('timer'); }); await lagre(page);
    const l = await txt(page, '#htBekreftListe'), rader = await page.$$eval('#htBekreftListe .ed-adv-rad', e => { const b = document.getElementById('htBekreftListe').getBoundingClientRect(); return e.map(x => { const r = x.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }); });
    sjekk(await txt(page, '#htBekreftH') === 'Pausen treffer 2 bookinger' && /^Kristoffer.*Fre 8\. jan · 12:00 Mats Lie Fre 15\. jan · 14:00$/.test(l) && rader.length === 2 && rader.every(Boolean), `${t}: «Pausen treffer 2 bookinger», begge vises`, l);
    sjekk(!(await synlig(page, '#htBekreftOk')) && !put.some(b => !b.dry_run), `${t}: ingen «Lagre likevel», ingenting lagret`);
    await page.screenshot({ path: `${OUT}/TESTDATA-pause-to-${bredde}-dark.png` }); await ferdig(t, s); }),
  ...['bryter', 'pause'].map(hva => async () => { const t = '10 ' + hva, s = await side(), { page, st } = s;
    if (hva === 'bryter') await bryter(page, 1);
    else { await page.click('#pauseBtn'); await page.locator('#pauseModalList input[type="checkbox"]').first().evaluate(e => e.click()); await page.click('#pauseFerdig'); }
    const ny = async e => { st.etag = e; await page.clock.fastForward(61000); await page.evaluate(() => nyVersjonSjekk()).catch(() => {}); await page.waitForTimeout(900); };
    await ny('"b-ssl"'); sjekk(st.lastinger === 1 && await synlig(page, '#nyVersjon'), `${t}: ny versjon → stripe, ikke ny lasting`, st.lastinger);
    await ferdig(t, s);
    const s2 = await side(), p2 = s2.page; await bryter(p2, 1); await lagre(p2); await p2.waitForTimeout(400);
    s2.st.etag = '"b-ssl"'; await p2.clock.fastForward(61000); await p2.evaluate(() => nyVersjonSjekk()).catch(() => {}); await p2.waitForTimeout(900);
    sjekk(s2.st.lastinger === 2, `${t}: lagret → ny versjon lastes av seg selv`, s2.st.lastinger); await ferdig(t, s2); }),
  async () => { const s = await side({ o: { edFeil: true } }), { page, ed, o } = s; await page.click('#edGrid .ed-dag[data-ymd="2026-12-30"]'); await page.waitForTimeout(200);
    await page.fill('#edFra', '10:00'); await page.fill('#edTil', '16:00'); await page.click('#edLagre'); await page.waitForTimeout(300);
    sjekk(/Klarte ikke å sjekke bookingene/.test(await txt(page, '#edFeil')), '11 Enkeltdager: sjekken feiler'); o.edFeil = false;
    await page.evaluate(() => { window.__igjen = document.querySelector('#edFeil .retry-lenke'); }); await page.fill('#edTil', '17:00');
    sjekk(!(await synlig(page, '#edFeil')), '11 feilen forsvinner når tiden endres');
    await page.evaluate(() => window.__igjen.click()); await page.waitForTimeout(400);   // også den gamle knappen leser feltene på nytt
    sjekk(ed.at(-1).close_time === '17:00' && ed.at(-1).dry_run === undefined, '11 «Prøv igjen» lagrer 17:00, ikke 16:00', JSON.stringify(ed.at(-1))); await ferdig('11', s); },
];
const ko = tester.slice(); await Promise.all([0, 1, 2, 3].map(async () => { for (let f; (f = ko.shift());) try { await f(); } catch (e) { feil++; console.log('  FEIL  avbrutt: ' + String(e.message).split('\n')[0]); } }));
sjekk(prod === 0, 'ingen request mot api.trybarberhq.com', prod);
await br.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto. Skjermbilder: ${OUT}`);
process.exit(feil ? 1 : 0);

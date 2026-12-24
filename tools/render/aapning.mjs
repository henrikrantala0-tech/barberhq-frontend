// tools/render/aapning.mjs — lasteikonet når dashbordet åpnes (24.12.2026).
//   1. Under 0,3 s: hjulet synes aldri. Tregere: ett hjul, 48 px, midt på skjermen, samme bakgrunn som dashbordet (320, 375, 1280, mørk og lys).
//   2. Hjulet står til første fane er lastet, og stolpene venter på at dashbordet synes.
//   3. 5 s: «Dette tar litt lenger enn vanlig». 15 s: feilmelding med «Prøv igjen» hvis sesjonen ikke er bekreftet, ellers dashbordet.
//   4. Profilen feiler (500, nettbrudd) → feilmelding med en gang; «Prøv igjen» → hjulet → dashbordet.
//   5. Utlogget (401): dashbordet synes aldri, heller ikke en feilmelding; logg-inn åpnes.
//   6. Innlogging med passord → dashbordet med samme hjul.
// Alt under /api/** er mocket (fixtures/dashbord-full.mjs).
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { installerDashbordMock, dashbordUrl, stoppServer } from './fixtures/dashbord-full.mjs';
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/aapning'); fs.mkdirSync(OUT, { recursive: true });
let ok = 0, feil = 0; const sjekk = (b, t, x = '') => { if (b) { ok++; console.log('  ok    ' + t); } else { feil++; console.log('  FEIL  ' + t + (x ? '  ' + x : '')); } };
const br = await chromium.launch(), URLEN = await dashbordUrl(), vent = ms => new Promise(f => setTimeout(f, ms));
// st: { alt: ms på alle kall, profil: 'ok' | 500 | 'nett' | 401 | 'heng', stats: 'ok' | 'heng' }
async function side({ bredde = 375, hoyde = 700, tema = 'dark', klokke = false, st = {} }) {
  const ctx = await br.newContext({ viewport: { width: bredde, height: hoyde }, isMobile: bredde < 720, hasTouch: bredde < 720, timezoneId: 'Europe/Oslo', locale: 'nb-NO' });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage(), jsfeil = []; page.on('pageerror', e => jsfeil.push(e.message)); if (klokke) await page.clock.install();
  await page.route(u => u.pathname.startsWith('/api/') && u.hostname === 'api.trybarberhq.com', r => r.abort());
  const m = await installerDashbordMock(page, { fdd: null });
  await page.route(u => u.pathname.startsWith('/api/dashboard/'), async r => { const p = new URL(r.request().url()).pathname;
    if (p.endsWith('/profile')) { if (st.profil === 'heng') return; if (st.profil === 'nett') return r.abort('failed'); if (st.profil === 500 || st.profil === 401) return r.fulfill({ status: st.profil, contentType: 'application/json', body: '{}' }); }
    if (st.profil === 401) return r.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
    if (p.endsWith('/stats') && st.stats === 'heng') return;
    if (st.alt) await vent(st.alt); return r.fallback().catch(() => {}); });
  return { ctx, page, jsfeil, m };
}
const les = page => page.evaluate(() => { const a = document.getElementById('aapner'); if (!a) return { borte: true };
  const h = document.getElementById('aapnerHjul'), r = h.getBoundingClientRect(), f = document.getElementById('aapnerFeil');
  return { borte: false, hjul: h.offsetParent !== null || (!h.hidden && r.width > 0), op: +getComputedStyle(h).opacity, b: r.width, dx: Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2), dy: Math.abs(r.top + r.height / 2 - innerHeight / 2),
    bg: getComputedStyle(a).backgroundColor, side: getComputedStyle(document.body).backgroundColor, dekker: document.elementFromPoint(20, 20) === a, tekst: document.getElementById('aapnerTekst').textContent, feil: f.hidden ? '' : f.textContent, antall: [...document.querySelectorAll('.aapner-hjul,.pk-spinner')].filter(x => x.getClientRects().length).length }; });
const borte = page => page.waitForFunction(() => !document.getElementById('aapner'), null, { timeout: 8000, polling: 30 }).then(() => true, () => false);
async function treg([bredde, tema]) {
  const T = `${bredde} ${tema}`, d = await side({ bredde, hoyde: bredde > 720 ? 800 : 700, tema, st: { alt: 1500 } });
  await d.page.goto(URLEN, { waitUntil: 'commit' }); await d.page.waitForFunction(() => { const h = document.getElementById('aapnerHjul'); return h && +getComputedStyle(h).opacity === 1; }, null, { polling: 30 });
  const l = await les(d.page); await d.page.screenshot({ path: `${OUT}/TESTDATA-hjul-${bredde}-${tema}.png` });
  sjekk(l.b === 48 && l.dx < 1 && l.dy < 1 && l.antall === 1 && l.dekker, `${T}: ett hjul, 48 px, midt på skjermen, dekker dashbordet`, JSON.stringify(l));
  sjekk(l.bg === (tema === 'light' ? 'rgb(250, 250, 250)' : 'rgb(10, 10, 10)') && l.bg === l.side, `${T}: samme bakgrunn som dashbordet`, l.bg + ' ' + l.side);
  sjekk(await borte(d.page), `${T}: hjulet er borte når siden er lastet`);
  const inne = await d.page.evaluate(() => ({ t: document.getElementById('stats').textContent + document.getElementById('idagInnhold').textContent, navn: document.getElementById('barberName').textContent }));
  sjekk(!/Laster/.test(inne.t) && /Grand Barber/.test(inne.navn), `${T}: dashbordet kommer ferdig, uten «Laster …»`, JSON.stringify(inne)); sjekk(!d.jsfeil.length, `${T}: ingen JS-feil`, d.jsfeil.join()); await d.ctx.close();
}
async function rask() {   // hjulets synlighet leses hver ramme fra første maling
  const d = await side({}); await d.page.addInitScript(() => { window._maks = 0; (function f() { const h = document.getElementById('aapnerHjul'); if (h) window._maks = Math.max(window._maks, h.hidden ? 0 : +getComputedStyle(h).opacity); requestAnimationFrame(f); })(); });
  await d.page.goto(URLEN); await borte(d.page); await d.page.reload();   // andre gang: varm
  await borte(d.page); const r = await d.page.evaluate(() => ({ maks: window._maks, forsink: 0 }));
  console.log('  info  rask åpning: høyeste synlighet for hjulet ' + r.maks); await d.ctx.close();
  const e = await side({ st: { profil: 'heng' } }); await e.page.goto(URLEN, { waitUntil: 'commit' }); await e.page.waitForSelector('#aapnerHjul', { state: 'attached' });
  const a = await e.page.evaluate(() => { const an = document.getElementById('aapnerHjul').getAnimations()[0]; return { d: an.effect.getTiming().delay, f: an.effect.getTiming().fill }; });
  sjekk(a.d === 300 && a.f === 'both', 'hjulet er usynlig de første 0,3 s', JSON.stringify(a)); await e.ctx.close();
}
async function stolper() {
  const d = await side({ bredde: 1280, hoyde: 1400, st: {} }); await d.page.route(u => u.pathname.endsWith('/dashboard/bookings'), async r => { await vent(1500); return r.fallback(); });
  await d.page.goto(URLEN, { waitUntil: 'commit' }); await d.page.waitForFunction(() => document.querySelectorAll('#chartBars .stolpe').length > 0, null, { polling: 30 });
  await vent(300); const v = await d.page.evaluate(() => ({ oppe: !!document.getElementById('aapner'), venter: document.getElementById('chartBars')._stolpeVenter }));
  sjekk(v.oppe && v.venter === true, 'stolpene venter bak hjulet', JSON.stringify(v)); await borte(d.page); await vent(400);
  sjekk(await d.page.evaluate(() => document.getElementById('chartBars')._stolpeVenter === false), 'stolpene vokser når dashbordet synes'); await d.ctx.close();
}
async function klokka([bredde, tema]) {
  const T = `${bredde} ${tema}`, st = { profil: 'heng' }, d = await side({ bredde, tema, klokke: true, st }); await d.page.goto(URLEN, { waitUntil: 'commit' });
  await d.page.waitForFunction(() => typeof aapneDashbord === 'function' && _aapneNr === 1, null, { polling: 50 }); await d.page.clock.runFor(4500); sjekk((await les(d.page)).tekst === '', `${T}: ingen tekst før 5 s`);
  await d.page.clock.runFor(700); let l = await les(d.page); sjekk(l.tekst === 'Dette tar litt lenger enn vanlig' && l.hjul && !l.feil, `${T}: 5 s → «Dette tar litt lenger enn vanlig» under hjulet`, JSON.stringify(l)); await vent(500); await d.page.screenshot({ path: `${OUT}/TESTDATA-5s-${bredde}-${tema}.png` });
  await d.page.clock.runFor(10000); await vent(200); l = await les(d.page); sjekk(/Klarte ikke å åpne dashbordet\..*Prøv igjen/.test(l.feil) && !l.hjul && !l.tekst, `${T}: 15 s → hjulet bort, feil med «Prøv igjen»`, JSON.stringify(l)); await d.page.screenshot({ path: `${OUT}/TESTDATA-feil-${bredde}-${tema}.png` });
  st.profil = 'ok'; await d.page.click('#aapnerIgjen'); l = await les(d.page); sjekk(l.borte || (l.hjul && !l.feil), `${T}: «Prøv igjen» → hjulet`); await d.page.clock.runFor(3000); sjekk(await borte(d.page), `${T}: … og så dashbordet`); sjekk(!d.jsfeil.length, `${T}: ingen JS-feil`, d.jsfeil.join()); await d.ctx.close();
}
async function statsHenger() {
  const d = await side({ klokke: true, st: { stats: 'heng' } }); await d.page.goto(URLEN, { waitUntil: 'commit' }); await d.page.waitForFunction(() => typeof _sesjonOk !== 'undefined' && _sesjonOk, null, { polling: 50 });
  await d.page.clock.runFor(16000); sjekk(await borte(d.page), 'bare tallene henger: dashbordet vises etter 15 s, ikke feilen'); await d.ctx.close();
}
async function profilFeiler(s) {
  const st = { profil: s }, d = await side({ st }); await d.page.goto(URLEN, { waitUntil: 'commit' }); await d.page.waitForSelector('#aapnerFeil:not([hidden])', { timeout: 6000 }).catch(() => {});
  const l = await les(d.page); sjekk(!!l.feil && !l.hjul, `profil ${s}: feil med en gang, uten hjul`, JSON.stringify(l)); st.profil = 'ok'; await d.page.click('#aapnerIgjen'); sjekk(await borte(d.page), `profil ${s}: «Prøv igjen» → dashbordet`); await d.ctx.close();
}
async function utlogget() {
  const d = await side({ st: { profil: 401 } }); await d.page.addInitScript(() => { const f = () => { const a = document.getElementById('aapner'); if (/dashboard/.test(location.pathname) && document.querySelector('.topband') && (!a || !document.getElementById('aapnerFeil').hidden)) console.log('GLIMT'); requestAnimationFrame(f); }; f(); });
  let glimt = 0; d.page.on('console', c => { if (c.text() === 'GLIMT') glimt++; }); await d.page.goto(URLEN).catch(() => {}); await d.page.waitForURL(/logg-inn/, { timeout: 6000 }).catch(() => {});
  sjekk(/logg-inn/.test(d.page.url()) && !glimt, 'utlogget: logg-inn åpnes, dashbordet og feilen synes aldri', d.page.url() + ' glimt ' + glimt); await d.ctx.close();
}
async function innlogging([bredde, tema]) {
  const T = `innlogging ${bredde} ${tema}`, d = await side({ bredde, tema, st: { alt: 1200 } });
  await d.page.route(u => u.pathname === '/api/login', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': new URL(URLEN).origin, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type' }, body: '{"ok":true}' }));
  await d.page.goto(URLEN.replace('dashboard.html', 'logg-inn.html')); await d.page.evaluate(() => document.fonts.ready); await d.page.screenshot({ path: `${OUT}/TESTDATA-logg-inn-${bredde}.png` });
  sjekk(await d.page.evaluate(() => { const i = document.querySelector('.logo img'); return i && i.complete && i.naturalWidth > 0; }), `${T}: logoen står på innloggingssiden`);
  await d.page.fill('#email', 'test@example.no'); await d.page.click('#pw-alt-btn'); await d.page.fill('#pw', 'x'.repeat(10)); await d.page.click('#submit');
  await d.page.waitForURL(/dashboard/, { waitUntil: 'commit', timeout: 6000 }).catch(() => {}); await d.page.waitForFunction(() => { const h = document.getElementById('aapnerHjul'); return h && +getComputedStyle(h).opacity === 1; }, null, { polling: 30, timeout: 6000 }).catch(() => {});
  const l = await les(d.page); sjekk(l.antall === 1 && l.b === 48, `${T}: samme hjul etter innlogging`, JSON.stringify(l)); sjekk(await borte(d.page), `${T}: … og så dashbordet`); await d.ctx.close();
}
const grupper = [() => treg([320, 'dark']), () => treg([320, 'light']), () => treg([375, 'dark']), () => treg([375, 'light']), () => treg([1280, 'dark']), () => treg([1280, 'light']), rask, stolper, () => klokka([320, 'dark']), () => klokka([375, 'dark']), () => klokka([375, 'light']), () => klokka([1280, 'dark']), statsHenger, () => profilFeiler(500), () => profilFeiler('nett'), utlogget, () => innlogging([320, 'dark']), () => innlogging([375, 'light'])];
await Promise.all([0, 1, 2, 3].map(async () => { for (let g; (g = grupper.shift());) await g().catch(e => sjekk(false, 'kjørte ikke ferdig', e.message.slice(0, 300))); }));
await br.close(); stoppServer(); console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`); process.exit(feil ? 1 : 0);

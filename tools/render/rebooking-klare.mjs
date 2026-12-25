// tools/render/rebooking-klare.mjs — Vekst → Rebooking: «23 kunder er klare for ny klipp nå» under bryteren når den står AV (17.12.2026).
//
//   node tools/render/rebooking-klare.mjs        → .render-ut/rebooking-klare/*.png + ARK-rebooking-klare.png
//
// Kontrakt: backend docs/kontrakt-for-du-drar.md (tillegget 17.12.2026): GET /api/dashboard/settings har rebooking_klare_naa (null på Gratis).
// Sjekker: bryteren av + tall over 0 på Vekst → linje under bryteren (som «3 kunder kom tilbake», men tallet er lyst og ikke grønt), inne i raden
// (over hårlinja), ingen overflyt; entall «1 kunde er klar …»; 0 / null / feltet mangler → ingen linje; bryteren på → ingen linje;
// slås bryteren på, forsvinner linja straks (PUT /settings { sms_rebooking_enabled:true }), av igjen → tilbake; feiler lagringen, er linja
// tilbake; Gratis → ingen linje (selv om tallet skulle komme); GET /settings feiler → ingen linje. 320/375 × mørk/lys.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { v2, vekst } from './fixtures/billing.mjs';
import { lagArk } from './fixtures/ark.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/rebooking-klare');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html#vekst`;
const br = await chromium.launch();
let feil = 0, ok = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d ? '  ' + String(d).slice(0, 300) : '')); } };
const VEKST = vekst({ sidemal: 'v2', page_status: 'live', publisert_at: new Date(Date.now() - 3 * 864e5).toISOString() });

// settings: { sms_rebooking_enabled, rebooking_klare_naa } (klare 'mangler' → feltet er ikke med i svaret)
async function apne({ bredde = 375, tema = 'dark', billing = VEKST, paa = false, klare = 23, getFeil = 0, putFeil = 0 } = {}) {
  const ctx = await br.newContext({ viewport: { width: bredde, height: 900 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage(), errs = [], put = [];
  page.on('pageerror', e => { if (!/as a font/.test(e.message)) errs.push(e.message); });
  const ds = await installerDinSideMock(page, { billing });
  const s = { sms_paaminnelse_enabled: true, sms_rebooking_enabled: paa, rebooking_interval_days: 35, ...(klare === 'mangler' ? {} : { rebooking_klare_naa: klare }) };
  await page.route(u => new URL(u).pathname === '/api/dashboard/settings', route => { const q = route.request();
    const svar = (st, b) => route.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(b) });
    if (q.method() === 'GET') return getFeil ? svar(getFeil, { error: 'x' }) : svar(200, s);
    const b = q.postDataJSON(); put.push(b); if (putFeil) return svar(putFeil, { error: 'Kunne ikke lagre.' });
    Object.assign(s, b); return svar(200, s); });
  await page.goto(URL0, { waitUntil: 'networkidle' }); await page.waitForTimeout(500);
  return { ctx, page, errs, put, prod: () => ds.stoppet };
}
const linje = page => page.evaluate(() => { const p = document.getElementById('rebookKlare'); return p && p.checkVisibility() ? p.textContent : null; });
const bilder = [];

// ── 1. Vekst, bryteren av, 23 klare ──
{
  const { ctx, page, errs, put, prod } = await apne();
  sjekk(await linje(page) === '23 kunder er klare for ny klipp nå', 'bryteren av + 23 klare: «23 kunder er klare for ny klipp nå»', await linje(page));
  const m = await page.evaluate(() => { const p = document.getElementById('rebookKlare'), c = getComputedStyle(p), sub = getComputedStyle(document.querySelector('#accRebook .acc-sub')), q = p.getBoundingClientRect();
    const acc = document.getElementById('accRebook').getBoundingClientRect(), sw = document.querySelector('#accRebook .acc-sw').getBoundingClientRect(), rad = document.querySelector('#accRebook .acc-row').getBoundingClientRect();
    return { stil: c.fontSize + ' ' + c.fontWeight + ' ' + c.color, sub: sub.fontSize + ' ' + sub.fontWeight + ' ' + sub.color, underBryter: q.top >= sw.bottom, underRad: Math.round(q.top - rad.bottom), iRaden: q.bottom <= acc.bottom, bunnluft: Math.round(acc.bottom - q.bottom),
      venstre: Math.round(q.left - acc.left), sw: document.documentElement.scrollWidth, av: !document.getElementById('tog-rebook').checked, piller: document.getElementById('rebookIntervallRad').checkVisibility() }; });
  const s = await page.evaluate(() => { const g = e => { const c = getComputedStyle(e); return [c.fontSize, c.fontWeight, c.color, c.lineHeight, c.margin].join(' '); }, b = document.querySelector('#rebookKlare b'), farge = v => { const x = document.createElement('i'); x.style.color = `var(${v})`; b.parentNode.appendChild(x); const f = getComputedStyle(x).color; x.remove(); return f; };
    return { lik: g(document.getElementById('rebookKlare')) === g(document.getElementById('rebookRes')), tall: b.textContent, vekt: getComputedStyle(b).fontWeight, farge: getComputedStyle(b).color, ink: farge('--ink'), good: farge('--good') }; });
  sjekk(m.stil.startsWith('14px 400') && s.lik, 'samme linje som «3 kunder kom tilbake»', JSON.stringify([m.stil, s]));
  sjekk(s.tall === '23 kunder' && s.vekt === '700' && s.farge === s.ink && s.farge !== s.good, '«23 kunder» i fet, lys tekst — ikke grønn (det har ikke skjedd ennå)', JSON.stringify(s));
  sjekk(m.underBryter && m.iRaden && m.venstre === 0 && m.bunnluft >= 12 && m.bunnluft <= 16 && m.av, 'står under bryteren, inne i Rebooking-raden (over hårlinja), venstrestilt', JSON.stringify(m));
  sjekk(m.sw <= 375, 'ingen overflyt', m.sw);
  // slå på → linja forsvinner straks, PUT sendes
  await page.tap('#accRebook .acc-sw'); await page.waitForTimeout(400);
  sjekk(await linje(page) === null && put.length === 1 && put[0].sms_rebooking_enabled === true, 'bryteren slås på: linja forsvinner, PUT /settings { sms_rebooking_enabled:true }', JSON.stringify(put));
  await page.tap('#accRebook .acc-sw'); await page.waitForTimeout(400);
  sjekk(await linje(page) === '23 kunder er klare for ny klipp nå' && put.length === 2 && put[1].sms_rebooking_enabled === false, 'av igjen: linja er tilbake', await linje(page));
  // åpent trekkspill: linja står mellom raden og innholdet
  await page.tap('#accRebook .acc-head'); await page.waitForTimeout(300);
  sjekk(await linje(page) !== null && await page.evaluate(() => document.getElementById('rebookKlare').getBoundingClientRect().bottom <= document.querySelector('#accRebook .acc-body').getBoundingClientRect().top), 'utfoldet rad: linja står over innholdet');
  sjekk(errs.length === 0 && prod().length === 0, '1 ingen JS-feil, ingen kall mot prod', errs.concat(prod()).join(' | '));
  await ctx.close();
}
// ── 2. Når linja IKKE vises ──
for (const [navn, o, tekst] of [['entall', { klare: 1 }, '1 kunde er klar for ny klipp nå'], ['tallet er 0', { klare: 0 }, null], ['tallet er null', { klare: null }, null], ['feltet mangler', { klare: 'mangler' }, null],
  ['bryteren står på', { paa: true, klare: 23 }, null], ['Gratis (selv med tall i svaret)', { billing: v2(), klare: 23 }, null], ['GET /settings feiler', { getFeil: 500 }, null]]) {
  const { ctx, page, errs } = await apne(o);
  sjekk(await linje(page) === tekst, `${navn}: ${tekst ? '«' + tekst + '»' : 'ingen linje'}`, await linje(page));
  sjekk(errs.length === 0, `2 (${navn}) ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
{   // lagringen feiler → bryteren ruller tilbake til av, og linja står igjen
  const { ctx, page, errs } = await apne({ putFeil: 500 });
  await page.tap('#accRebook .acc-sw'); await page.waitForTimeout(500);
  sjekk(await linje(page) === '23 kunder er klare for ny klipp nå' && !(await page.$eval('#tog-rebook', t => t.checked)) && await page.$eval('#rebookErr', p => p.checkVisibility()), 'lagringen feiler: bryteren er av igjen, linja står, feilen vises');
  sjekk(await page.evaluate(() => document.getElementById('rebookErr').getBoundingClientRect().top >= document.getElementById('rebookKlare').getBoundingClientRect().bottom - 8), 'feilen står under linja');
  sjekk(errs.length === 0, '2b ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 3. Bilder 320/375 × mørk/lys ──
for (const [bredde, tema] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light']]) {
  const T = `${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`, n = s => `${s}-${bredde}-${tema === 'light' ? 'lys' : 'mork'}`;
  for (const [nr, o, tekst] of [['1-av', {}, 'Rebooking av, 23 klare'], ['2-paa', { paa: true }, 'Rebooking på: ingen linje']]) {
    const { ctx, page, errs } = await apne({ bredde, tema, ...o });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    sjekk(sw <= bredde && (nr === '2-paa' || await page.evaluate(b => document.getElementById('rebookKlare').getBoundingClientRect().right <= b, bredde)), `${T} ${tekst}: ingen overflyt`, sw);
    await page.evaluate(() => { const a = document.getElementById('vkAutoH') || document.getElementById('accPaam'); window.scrollTo(0, Math.max(0, a.getBoundingClientRect().top + scrollY - 90)); });
    await page.mouse.move(0, 0); await page.waitForTimeout(150);
    const fil = `${OUT}/${n(nr)}.png`; await page.screenshot({ path: fil, clip: { x: 0, y: 0, width: bredde, height: 460 } }); bilder.push({ fil, tekst: `${tekst} (${T})` });
    sjekk(errs.length === 0, `${T} ${nr}: ingen JS-feil`, errs.join(' | '));
    await ctx.close();
  }
}
const KOL = ['320-mork', '320-lys', '375-mork', '375-lys'];
const tilArk = ['1-av', '2-paa'].flatMap(s => KOL.map(k => bilder.find(b => b.fil.endsWith(`${s}-${k}.png`)))).filter(Boolean);
console.log('ark: ' + await lagArk(br, { tittel: 'Vekst — Rebooking: «23 kunder er klare for ny klipp nå» når bryteren står av (320/375, mørk/lys)', bilder: tilArk, ut: `${OUT}/ARK-rebooking-klare.png`, kolonner: 4,
  merknad: 'TESTDATA — mocket API, ingen prod-data. Kolonnene: 320 mørk · 320 lys · 375 mørk · 375 lys.' }));
await br.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

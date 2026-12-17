// tools/render/for-du-drar.mjs — «Før du drar» på Oversikt (16.12.2026, gren for-du-drar).
//
//   node tools/render/for-du-drar.mjs        → .render-ut/for-du-drar/*.png + ARK-oversikt.png
//
// Kontrakt: backend docs/kontrakt-info-og-for-du-drar.md (fixtures/for-du-drar.mjs har samme form).
// Sjekker: Lag story → Borte: lastet ned/delt og «Steng dagene» lagrer perioden (POST /for-du-drar/periode { fra, til, kilde });
// seksjonen under I DAG (rammefri, .up-row) med overskrift + «Skjul», teksten «Du er borte 27.–30. des. …», maks 5 rader + «Vis alle 7»,
// «N uker siden sist» regnet av siste_besok; «Send melding» på mobil = sms: med ferdig tekst og booking-lenka, på PC kopieres teksten og
// nummeret vises; etterpå «Sendt» (dempet) + POST /kunder/:id/sendt; uten telefon ingen knapp; «Skjul» → borte + POST /skjul;
// Gratis (tilgang 'antall'): antallet (≥ 3) + «Se hvem med Vekst» → Konto, INGEN navn i siden (heller ikke om svaret skulle ha dem);
// under 3 / ikke aktiv / tom liste / fra = i dag / skjult / feil → ingenting. Chromium 320/375 × mørk/lys + 1280 + WebKit 375 (for-push: Docker).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium, webkit } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { installerForDuDrarMock, fddData, kundeId, FDD_NAVN, FDD_UKER } from './fixtures/for-du-drar.mjs';
import { v2, vekst } from './fixtures/billing.mjs';
import { lagArk } from './fixtures/ark.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/for-du-drar');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html`;
const br = await chromium.launch(); let wk = null;
let feil = 0, ok = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d ? '  ' + String(d).slice(0, 300) : '')); } };
const KJENT_JS = /Could not resolve '' as a font/;
const VEKST = vekst({ sidemal: 'v2', page_status: 'live', publisert_at: new Date(Date.now() - 3 * 864e5).toISOString() });
const MND = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];
const spenn = (a, b) => a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}.–${+b.slice(8)}. ${MND[+b.slice(5, 7) - 1]}` : `${+a.slice(8)}. ${MND[+a.slice(5, 7) - 1]} – ${+b.slice(8)}. ${MND[+b.slice(5, 7) - 1]}`;

async function apne({ bredde = 375, tema = 'dark', motor = 'chromium', billing = VEKST, data = fddData(), feilGet = 0, hoyde = 800, story = false, mobil = bredde < 768 } = {}) {
  const nett = motor === 'webkit' ? (wk ||= await webkit.launch()) : br;
  // mobil: hasTouch + isMobile → (pointer: coarse), som dashbordet bruker for å velge sms: (mobil) eller kopiering (PC)
  const ctx = await nett.newContext({ viewport: { width: bredde, height: hoyde }, deviceScaleFactor: 2, acceptDownloads: true, hasTouch: mobil, isMobile: mobil && motor === 'chromium',
    ...(motor === 'chromium' ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}) });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  await ctx.addInitScript(() => { const fs = typeof FontFaceSet !== 'undefined' && FontFaceSet.prototype; if (!fs || fs.__telt) return; const o = fs.load; fs.__telt = true;
    fs.load = function (f, ...a) { if (f === '') try { top.__tomFontLoad = (top.__tomFontLoad || 0) + 1; } catch (_) {} return o.call(this, f, ...a); }; });
  const page = await ctx.newPage(), errs = []; let wkFont = 0;
  page.on('pageerror', async e => {
    if (KJENT_JS.test(e.message)) return;
    if (/^(SyntaxError: )?The string did not match the expected pattern\.$/.test(e.message) && ++wkFont <= await page.evaluate(() => window.__tomFontLoad || 0).catch(() => 0)) return;
    errs.push(e.message);
  });
  await installerDinSideMock(page, { billing, ...(story ? { story: { scenario: 'vanlig', borteMock: true } } : {}) });
  if (story) await page.route(u => new URL(u).pathname === '/api/dashboard/hours', r => r.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify([0, 1, 2, 3, 4, 5, 6].map(wd => ({ weekday: wd, is_closed: wd === 0, open_time: '10:00', close_time: '18:00', breaks: [] }))) }));
  const m = await installerForDuDrarMock(page, data, { feil: feilGet });
  await page.goto(URL0, { waitUntil: 'networkidle' }); await page.waitForTimeout(500);
  // sms:-lenka skal ikke navigere i testen (dashbordets egen klikk-handler kjører fortsatt)
  await page.evaluate(() => document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.fdd-send')) e.preventDefault(); }, true));
  return { ctx, page, errs, m };
}
const seksjon = page => page.evaluate(() => { const s = document.getElementById('forDuDrar'); return s && !s.hidden ? s.textContent.replace(/\s+/g, ' ').trim() : null; });   // textContent: overskriften uten CSS-versaler
const deler = page => page.evaluate(() => { const s = document.getElementById('forDuDrar'); if (!s || s.hidden) return null; const t = id => document.getElementById(id).textContent.trim();
  return { h: t('fddH'), skjul: t('fddSkjul'), tekst: t('fddTekst'), liste: t('fddListe') }; });
const rader = page => page.$$eval('#forDuDrar .fdd-rad', r => r.map(x => ({ navn: x.querySelector('.up-name').textContent, sist: x.querySelector('.fdd-sist')?.textContent || '',
  knapp: x.querySelector('.fdd-send')?.textContent || '', href: x.querySelector('.fdd-send')?.getAttribute('href') || '', sendt: x.classList.contains('sendt') })));
const bilder = [];
async function bilde(page, navn, tekst) {
  await page.evaluate(() => { const s = document.getElementById('forDuDrar'); const a = (s && !s.hidden ? s : document.getElementById('ovsIdag')); window.scrollTo(0, Math.max(0, a.getBoundingClientRect().top + scrollY - 160)); });
  await page.mouse.move(0, 0); const fil = `${OUT}/${navn}.png`; await page.screenshot({ path: fil }); bilder.push({ fil, tekst });
}

// ── 1. Vekst (tilgang full), 2 kunder, mobil ──
const MNDL = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const melding = (fornavn, p) => `Hei ${fornavn}! Jeg er borte fra ${+p.fra.slice(8)}.${p.fra.slice(0, 7) === p.til.slice(0, 7) ? '' : ' ' + MNDL[+p.fra.slice(5, 7) - 1]} til ${+p.til.slice(8)}. ${MNDL[+p.til.slice(5, 7) - 1]}. Vil du ha klipp før det, kan du booke her: trybarberhq.com/grand-barber`;
{
  const data = fddData({ antall: 2 }), per = data.periode;
  const { ctx, page, errs, m } = await apne({ data });
  sjekk(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'testen kjører som mobil (pointer: coarse)');
  const t = await deler(page);
  sjekk(t && t.h === 'Før du drar' && t.skjul === 'Skjul' && t.tekst === `Du er borte ${spenn(per.fra, per.til)}. Disse pleier å klippe seg omtrent nå og har ikke booket.`,
    'Vekst: overskrift, «Skjul», teksten med perioden (periode.fra/til)', JSON.stringify(t));
  const plass = await page.evaluate(() => { const s = document.getElementById('forDuDrar'), f = [...s.parentNode.children].filter(x => x.classList.contains('ovs-sek') && !x.hidden);
    return { før: f[f.indexOf(s) - 1]?.id, etter: f[f.indexOf(s) + 1]?.id, ramme: getComputedStyle(s).borderTopWidth + '/' + getComputedStyle(s).borderLeftWidth + '/' + getComputedStyle(s).backgroundColor }; });
  sjekk(plass.før === 'ovsIdag' && plass.ramme.startsWith('0px/0px/rgba(0, 0, 0, 0)'), 'under I DAG (dagens og kommende), uten ramme eller flate', JSON.stringify(plass));
  const r = await rader(page);
  sjekk(r.length === 2 && r[0].navn === 'Jonas Berg' && r[0].sist === `${FDD_UKER[0]} uker siden sist` && r[0].knapp === 'Send melding', `rad: navn, «${FDD_UKER[0]} uker siden sist» (regnet av siste_besok), «Send melding»`, JSON.stringify(r[0]));
  const body = decodeURIComponent((r[0].href.split('body=')[1] || ''));
  sjekk(r[0].href.startsWith('sms:+479') && body === melding('Jonas', per), 'mobil «Send melding»: sms: med ferdig tekst og booking-lenka', `${body}  ≠  ${melding('Jonas', per)}`);
  const radStil = await page.$eval('#forDuDrar .fdd-rad', x => getComputedStyle(x).borderTopStyle + ' ' + x.classList.contains('up-row'));
  sjekk(radStil === 'solid true', 'radene er Oversikts rader (.up-row, hårlinje)', radStil);
  await page.tap('#forDuDrar .fdd-send >> nth=0'); await page.waitForTimeout(250);
  const r2 = await rader(page);
  sjekk(r2[0].sendt && /Sendt/.test(await page.$eval('#forDuDrar .fdd-rad', x => x.innerText)) && !r2[0].knapp && !(await page.$('#forDuDrar .fdd-nr'))
    && m.poster.some(p => p.sti === `/kunder/${kundeId(0)}/sendt` && p.body?.sendt === true),
    'mobil etter trykket: raden «Sendt» (dempet), POST /kunder/:id/sendt { sendt:true }, ikke noe nummer i raden', JSON.stringify(m.poster));
  const farge = await page.$eval('#forDuDrar .fdd-rad.sendt .up-name', n => getComputedStyle(n).color);
  const mut = await page.evaluate(() => { const x = document.createElement('span'); x.style.color = 'var(--mut)'; document.body.appendChild(x); const c = getComputedStyle(x).color; x.remove(); return c; });
  sjekk(farge === mut, 'Sendt-raden er dempet (--mut)', `${farge} ≠ ${mut}`);
  await page.tap('#fddSkjul'); await page.waitForTimeout(150);
  sjekk(await seksjon(page) === null && m.poster.some(p => p.sti === '/skjul'), '«Skjul»: delen forsvinner, POST /skjul', JSON.stringify(m.poster));
  sjekk(errs.length === 0, '1 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 1b. PC (ingen sms:): «Send melding» kopierer teksten og viser nummeret ──
{
  const data = fddData({ antall: 2 }), per = data.periode;
  const { ctx, page, errs, m } = await apne({ bredde: 1280, hoyde: 900, data });
  sjekk(!(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)), 'testen kjører som PC (ikke pointer: coarse)');
  await page.click('#forDuDrar .fdd-send >> nth=0'); await page.waitForTimeout(400);
  const klipp = await page.evaluate(() => navigator.clipboard.readText()).catch(e => 'FEIL ' + e.message);
  sjekk(klipp === melding('Jonas', per), 'PC: teksten er kopiert', klipp);
  const rad = await page.$eval('#forDuDrar .fdd-rad', x => ({ nr: x.querySelector('.fdd-nr')?.textContent || '', sendt: x.classList.contains('sendt'), knapp: !!x.querySelector('.fdd-send') }));
  sjekk(rad.nr === data.kunder[0].telefon && rad.sendt && !rad.knapp, 'PC: nummeret vises i raden, raden er «Sendt»', JSON.stringify(rad));
  sjekk(/Melding kopiert/.test(await page.textContent('#toast')), 'PC: «Melding kopiert»', await page.textContent('#toast'));
  sjekk(m.poster.some(p => p.sti === `/kunder/${kundeId(0)}/sendt` && p.body?.sendt === true) && new URL(page.url()).pathname.endsWith('/dashboard.html'), 'PC: POST /kunder/:id/sendt, ingen navigasjon til sms:');
  await page.click('#forDuDrar .fdd-nr'); await page.waitForTimeout(250);
  sjekk(await page.evaluate(() => navigator.clipboard.readText()).catch(() => '') === data.kunder[0].telefon, 'PC: trykk på nummeret kopierer nummeret');
  await bilde(page, 'pc-melding-kopiert-1280-mork', 'PC 1280: «Send melding» → teksten kopiert, nummeret vises');
  sjekk(errs.length === 0, '1b ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 2. Vekst, 7 kunder: 5 rader + «Vis alle 7»; én uten telefon; én sendt fra før ──
{
  const { ctx, page, errs } = await apne({ data: fddData({ antall: 7, sendt: [1], utenTelefon: [3] }) });
  let r = await rader(page);
  sjekk(r.length === 5 && await page.textContent('#fddMer') === 'Vis alle 7', '7 kunder: 5 rader + «Vis alle 7»', `${r.length} ${await page.textContent('#fddMer').catch(() => '')}`);
  sjekk(r[1].sendt && !r[1].knapp, 'sendt fra før (sendt:true): «Sendt», ingen knapp');
  sjekk(!r[3].knapp && !r[3].sendt, 'uten telefonnummer: ingen knapp', JSON.stringify(r[3]));
  await page.tap('#fddMer'); r = await rader(page);
  sjekk(r.length === 7 && !(await page.$('#fddMer')), '«Vis alle 7»: alle sju');
  sjekk(errs.length === 0, '2 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 3. Gratis (tilgang 'antall'): antallet + «Se hvem med Vekst», ingen navn i siden ──
const ingenNavn = async page => { const html = await page.evaluate(() => document.documentElement.outerHTML), f = FDD_NAVN.filter(n => html.includes(n));
  return f.length ? f.map(n => n + ' @ …' + html.slice(Math.max(0, html.indexOf(n) - 80), html.indexOf(n) + 20) + '…').join(' | ') : ''; };
{
  const data = fddData({ antall: 7, tilgang: 'antall' });
  const { ctx, page, errs } = await apne({ billing: v2(), data });
  sjekk(!('kunder' in data), 'kontrakten: tilgang «antall» har ikke feltet kunder');
  const t = await deler(page);
  sjekk(t && t.h === 'Før du drar' && t.skjul === 'Skjul' && t.tekst === `Du er borte ${spenn(data.periode.fra, data.periode.til)}. 7 kunder pleier å klippe seg omtrent nå og har ikke booket.`
    && t.liste === 'Se hvem med Vekst', 'Gratis: antallet og «Se hvem med Vekst»', JSON.stringify(t));
  sjekk(await ingenNavn(page) === '', 'Gratis: ingen kundenavn noe sted i siden', await ingenNavn(page));
  await page.tap('#fddVekst'); await page.waitForTimeout(300);
  sjekk(await page.evaluate(() => document.getElementById('abonnement').classList.contains('active')), '«Se hvem med Vekst»: Konto (Vekst-kortet)');
  sjekk(errs.length === 0, '3 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// 3b. Vern: skulle svaret likevel ha navn, vises de aldri på Gratis — verken med tilgang «antall» + kunder, eller tilgang «full» på en Gratis-konto.
for (const [t, data] of [['tilgang antall + kunder i svaret', fddData({ antall: 7, tilgang: 'antall', medKunder: true })], ['tilgang full på Gratis-konto', fddData({ antall: 7, tilgang: 'full' })]]) {
  const { ctx, page, errs } = await apne({ billing: v2(), data });
  sjekk((await rader(page)).length === 0 && await ingenNavn(page) === '' && await page.isVisible('#fddVekst'), `Gratis, ${t}: antallet, ingen navn i siden`, await ingenNavn(page));
  sjekk(errs.length === 0, `3b ${t}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
// ── 4. Når delen IKKE vises ──
for (const [t, o] of [
  ['Gratis med 2 kunder (under 3)', { billing: v2(), data: fddData({ antall: 2, tilgang: 'antall' }) }],
  ['ikke aktiv (periode null)', { data: fddData({ aktiv: false }) }],
  ['tom liste', { data: fddData({ antall: 0 }) }],
  ['dagen han drar (fra = i dag)', { data: fddData({ antall: 3, fraOm: 0 }) }],
  ['backend feiler (500)', { feilGet: 500 }],
  ['skjult fra før (skjult:true)', { data: fddData({ antall: 3, skjult: true }) }],
]) {
  const { ctx, page, errs } = await apne(o);
  sjekk(await seksjon(page) === null, `ingen del: ${t}`, await seksjon(page));
  sjekk(errs.length === 0, `${t}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
// ── 5. Lag story → Borte lagrer perioden: Last ned (kilde lastet_ned) og «Steng dagene» (kilde steng_dagene) ──
{
  const { ctx, page, errs, m } = await apne({ story: true, mobil: false, data: fddData({ aktiv: false }) });
  await page.evaluate(() => switchPanel('vekst')); await page.click('#storyOpen');
  await page.waitForFunction(() => document.getElementById('storyLaster').style.display === 'none', null, { timeout: 30000 });
  await page.click('.story-modus .pk-seg[data-modus="borte"]'); await page.waitForTimeout(300);
  const d = await page.$$eval('.sv-dag.ledig', b => b.map(x => x.dataset.ymd));
  const [fra, til] = [d[4], d[6]];
  await page.click(`.sv-dag[data-ymd="${fra}"]`); await page.waitForTimeout(80); await page.click(`.sv-dag[data-ymd="${til}"]`);
  await page.waitForFunction(() => { try { return document.getElementById('storyLaster').style.display === 'none' && !!document.getElementById('storyFrame').contentDocument.getElementById('days'); } catch (_) { return false; } }, null, { timeout: 30000 });
  sjekk(!m.poster.some(p => p.sti === '/periode'), 'bare valgt periode: ingenting lagres ennå');
  await Promise.all([page.waitForEvent('download', { timeout: 15000 }).catch(() => null), page.click('#storyKontroller .pk-actions button')]);
  await page.waitForTimeout(500);
  sjekk(m.poster.some(p => p.sti === '/periode' && p.body?.kilde === 'lastet_ned' && p.body?.fra === fra && p.body?.til === til), 'Borte-storyen lastet ned: POST /periode { fra, til, kilde: lastet_ned }', JSON.stringify(m.poster));
  await page.waitForFunction(() => document.querySelector('.bt-info .btn'), null, { timeout: 15000 });
  await page.click('.bt-info .btn');
  await page.waitForFunction(() => /er stengt for booking/.test(document.querySelector('.bt-info').textContent), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(300);
  sjekk(m.poster.some(p => p.sti === '/periode' && p.body?.kilde === 'steng_dagene' && p.body?.fra === fra && p.body?.til === til), '«Steng dagene»: POST /periode { kilde: steng_dagene }', JSON.stringify(m.poster));
  sjekk(m.poster.every(p => p.sti !== '/periode' || ['delt', 'lastet_ned', 'steng_dagene'].includes(p.body?.kilde)), 'kilde er alltid delt | lastet_ned | steng_dagene');
  // Perioden er lagret → Oversikt viser «Før du drar» for den (mocken svarer med perioden, som backend)
  await page.click('#storyX'); await page.evaluate(() => switchPanel('oversikt')); await page.waitForTimeout(600);
  sjekk((await page.textContent('#fddTekst').catch(() => '')).includes(`Du er borte ${spenn(fra, til)}.`), 'etter lagret periode: «Før du drar» viser perioden', await page.textContent('#fddTekst').catch(() => ''));
  sjekk(errs.length === 0, '5 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 6. Bilder 320/375 × mørk/lys (+ WebKit 375): 2 kunder, 7 (én Sendt), Gratis, Oversikt uten delen ──
for (const [bredde, tema, motor = 'chromium'] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light'], [375, 'dark', 'webkit']]) {
  const T = `${motor === 'webkit' ? 'WebKit ' : ''}${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`, n = s => `${s}-${motor === 'webkit' ? 'webkit-' : ''}${bredde}-${tema === 'light' ? 'lys' : 'mork'}`;
  for (const [navn, tekst, o] of [
    ['to', '2 kunder', { data: fddData({ antall: 2 }) }],
    ['sju', '7 kunder, én Sendt', { data: fddData({ antall: 7, sendt: [1], utenTelefon: [3] }) }],
    ['gratis', 'Gratis', { billing: v2(), data: fddData({ antall: 7, tilgang: 'antall' }) }],
    ['uten', 'Oversikt uten delen', { data: fddData({ aktiv: false }) }],
  ]) {
    if (motor === 'webkit' && navn === 'uten') continue;
    const { ctx, page, errs } = await apne({ bredde, tema, motor, hoyde: 1000, ...o });
    if (navn !== 'uten') {
      const r = await page.$$eval('#forDuDrar .fdd-send, #fddSkjul, #fddVekst, #fddMer', b => b.map(x => { const q = x.getBoundingClientRect(); return { h: Math.round(q.height), hoyre: Math.round(q.right) }; }));
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      sjekk(sw <= bredde && r.every(x => x.hoyre <= bredde), `${T} ${tekst}: ingen overflyt, knappene innenfor`, JSON.stringify({ sw, r }));
      const knapper = await page.$$eval('#forDuDrar .fdd-send', b => b.map(x => Math.round(x.getBoundingClientRect().height)));
      sjekk(knapper.every(h => h >= 44), `${T} ${tekst}: «Send melding» 44 px høy`, knapper.join(','));
      if (motor === 'webkit' && navn === 'to') {   // WebKit: trykk → Sendt (sms: på mobil, ellers kopiering — begge ender som «Sendt»)
        await page.click('#forDuDrar .fdd-send >> nth=0'); await page.waitForTimeout(400);
        sjekk((await rader(page))[0].sendt, 'WebKit: «Send melding» → raden «Sendt»');
      }
    } else sjekk(await seksjon(page) === null, `${T}: Oversikt uten delen`);
    await bilde(page, n(navn), `${tekst} (${T})`);
    sjekk(errs.length === 0, `${T} ${tekst}: ingen JS-feil`, errs.join(' | '));
    await ctx.close();
  }
}
console.log('ark: ' + await lagArk(br, { tittel: 'Oversikt — «Før du drar»', bilder, ut: `${OUT}/ARK-oversikt.png`, kolonner: 4, merknad: 'TESTDATA i backend-kontraktens form — mocket API, ingen prod-data.' }));
await br.close(); if (wk) await wk.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

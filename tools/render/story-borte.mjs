// tools/render/story-borte.mjs — «Borte» i «Lag story» (15.12.2026): periodevelgeren, tittelen, «står åpne»-teksten og stengingen.
//
//   node tools/render/story-borte.mjs                                       → .render-ut/story-borte/*.png
//   STORY_BACKEND=C:/Users/henri/Desktop/bq-borte/barberhq-backend STORY_MAL_REF=arbeidstreet node tools/render/story-borte.mjs
//
// Mockene (fixtures/dinside-v2.mjs + fixtures/story.mjs, borteMock) lager /data, /preview, /render og date-overrides med BACKENDENS
// egne funksjoner (parseBorte, borteDager, borteDatoer, borteDatoTekst, fillLedigeTimerStory modus 'borte') på testdata. Krever en
// backend med parseBorte; uten den feiler vakta med en tydelig melding (før backend er på main: STORY_BACKEND + arbeidstreet).
//
// Sjekker: tre knapper på én linje (320/375/1280); ingen valgt → ingen forhåndsvisning, Del av; første trykk = én dag
// (borte_fra=borte_til), neste = siste dag, nytt trykk etter en periode starter på nytt, tidligere dag byttes til første; ANGRE (7):
// startdatoen igjen fjerner alt (også med sluttdato), sluttdatoen igjen bare den, sent svar tegnes ikke, aria-pressed følger; båndet (p-start/periode/p-slutt);
// passerte dager tegnes ikke, stengte kan velges; «28.–31. des står åpne for booking.» og «26., 28., 29. og 30. des …» når dagene ikke er
// på rad; bookinger i perioden («De beholder timen sin»); «Steng dagene»: dry_run først med aapne_datoer, bekreftelse når noen har time
// (Avbryt stenger ingenting), så det samme uten dry_run; uten bookinger stenges det ved første trykk; feilet stenging → melding;
// backendens 400-tekst vises; tittel: «Rediger tittel» → felt med teller, emoji fjernes, «Ferdig» → tittel= i forespørselen, tomt =
// standardtittelen og ingen tittel=, egen tittel per valg; Del → /render med borte_fra/borte_til; ingen overflyt; ingen JS-feil; ingen prod.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium, webkit } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { storyData, STORY_MAL_REF } from './fixtures/story.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/story-borte');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html`;
const br = await chromium.launch();
let feil = 0, ok = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d ? '  ' + String(d).slice(0, 300) : '')); } };
const KJENT_JS = /Could not resolve '' as a font/;   // backend-malen i iframen (Utsatt i PLAN.md), ikke dashbordets feil

const fasit = await storyData({ scenario: 'vanlig' });
if (!fasit.borte_siste_fra) { console.log(`FEIL  backenden (${STORY_MAL_REF}) har ikke «Borte» (parseBorte) — kjør med STORY_BACKEND=<bq-borte>/barberhq-backend STORY_MAL_REF=arbeidstreet, eller vent til backend er ute.`); process.exit(1); }
// Testdatoene regnes fra i dag (mockens kalender: 21 dager, søndager stengt): en sammenhengende uke uten søndag, og et spenn med søndag i.
const pluss = (ymd, n) => new Date(Date.parse(ymd + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const ukedag = ymd => new Date(ymd + 'T12:00:00Z').getUTCDay();
const IDAG = fasit.i_dag;
let MAN = pluss(IDAG, 7); while (ukedag(MAN) !== 1) MAN = pluss(MAN, 1);          // en mandag 7–13 dager fram
const TOR = pluss(MAN, 3), LØR = pluss(MAN, -2), SØN = pluss(MAN, -1), ONS = pluss(MAN, 2);
const MND = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];
const spenn = (a, b) => a === b ? +a.slice(8) + '. ' + MND[+a.slice(5, 7) - 1] : a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8) + '.–' + (+b.slice(8)) + '. ' + MND[+b.slice(5, 7) - 1] : +a.slice(8) + '. ' + MND[+a.slice(5, 7) - 1] + ' – ' + (+b.slice(8)) + '. ' + MND[+b.slice(5, 7) - 1];
const kort = ymd => +ymd.slice(8) + '. ' + MND[+ymd.slice(5, 7) - 1];
console.log(`backend: ${process.env.STORY_BACKEND || 'barberhq-backend'} (${STORY_MAL_REF}) · i dag ${IDAG} · mandag ${MAN} · søndag ${SØN}`);

const HOURS = [0, 1, 2, 3, 4, 5, 6].map(wd => ({ weekday: wd, is_closed: wd === 0, open_time: '10:00', close_time: '18:00', breaks: [] }));
let wk = null;   // WebKit (iPhone-motoren) startes bare for angre-delen (seksjon 7)
async function apne({ bredde = 375, tema = 'dark', story = {}, motor = 'chromium' } = {}) {
  const nett = motor === 'webkit' ? (wk ||= await webkit.launch()) : br;
  const ctx = await nett.newContext({ viewport: { width: bredde, height: bredde >= 768 ? 900 : 800 }, deviceScaleFactor: 2, acceptDownloads: true });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage(); const errs = [], kall = [];   // prod: installerDinSideMock fanger ALT mot api.trybarberhq.com
  // Kjent backend-feil (Utsatt i PLAN.md): storyen i iframen kaller document.fonts.load(''). Chromium: «Could not resolve '' as a font»
  // (KJENT_JS). WebKit sier bare «The string did not match the expected pattern.» — for generelt til å godta på tekst, så kallene telles
  // i alle rammer (init-skriptet), og bare SÅ MANGE slike feil godtas. Flere = en ekte feil (16.12.2026).
  await ctx.addInitScript(() => { const fs = typeof FontFaceSet !== 'undefined' && FontFaceSet.prototype; if (!fs || fs.__telt) return; const o = fs.load; fs.__telt = true;
    fs.load = function (f, ...a) { if (f === '') try { top.__tomFontLoad = (top.__tomFontLoad || 0) + 1; } catch (_) {} return o.call(this, f, ...a); }; });
  let wkFont = 0;
  page.on('pageerror', async e => {
    if (KJENT_JS.test(e.message)) return;
    if (/^(SyntaxError: )?The string did not match the expected pattern\.$/.test(e.message) && ++wkFont <= await page.evaluate(() => window.__tomFontLoad || 0).catch(() => 0)) return;
    errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(0, 3).join(' / '));   // stakken: WebKit-feil sier lite alene
  });
  page.on('request', r => { const u = r.url(); if (/\/story\/ledige-timer\/(preview|render|data)/.test(u)) kall.push(decodeURIComponent(u)); });
  const m = await installerDinSideMock(page, { story: { scenario: 'vanlig', borteMock: true, ...story } });
  await page.route(u => new URL(u).pathname === '/api/dashboard/hours', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(HOURS) }));
  await page.goto(URL0, { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
  await page.evaluate(() => switchPanel('vekst')); await page.waitForTimeout(200);
  await page.click('#storyOpen');
  await page.waitForFunction(() => document.getElementById('storyLaster').style.display === 'none', null, { timeout: 30000 });
  return { ctx, page, errs, kall, m };
}
const tilBorte = async page => { await page.click('.story-modus .pk-seg[data-modus="borte"]'); await page.waitForTimeout(250); };
const dag = async (page, ymd) => {
  for (let i = 0; i < 4 && !(await page.$(`.sv-dag[data-ymd="${ymd}"]`)); i++) await page.click('.sv-neste');
  for (let i = 0; i < 4 && !(await page.$(`.sv-dag[data-ymd="${ymd}"]`)); i++) await page.click('.sv-forrige');
  await page.click(`.sv-dag[data-ymd="${ymd}"]`); await page.waitForTimeout(60);
};
const ventPreview = page => page.waitForFunction(() => document.getElementById('storyLaster').style.display === 'none'
  && (() => { try { return !!document.getElementById('storyFrame').contentDocument.getElementById('days'); } catch (_) { return false; } })(), null, { timeout: 30000 }).catch(() => null);   // ikke kast: sjekken etterpå melder feilen
const ventInfo = page => page.waitForFunction(() => { const b = document.querySelector('.bt-info'); return b && !b.hidden && !/Henter/.test(b.textContent); }, null, { timeout: 15000 }).catch(() => null);
const info = page => page.evaluate(() => document.querySelector('.bt-info')?.innerText.replace(/\s+/g, ' ').trim());
const src = page => page.evaluate(() => decodeURIComponent(document.getElementById('storyFrame').getAttribute('src') || ''));
const klasser = (page, ymd) => page.$eval(`.sv-dag[data-ymd="${ymd}"]`, b => b.className);

// ── 1. Velgeren, teksten og stengingen, 375 mørk ──
{
  const { ctx, page, errs, kall, m } = await apne({ story: { borteBookinger: { [MAN]: 1, [ONS]: 1 } } });
  const knapper = await page.$$eval('.story-modus .pk-seg', b => b.map(x => x.textContent));
  sjekk(JSON.stringify(knapper) === JSON.stringify(['Neste dager', 'Velg dager', 'Borte']), 'tre knapper: «Neste dager», «Velg dager», «Borte»', JSON.stringify(knapper));
  await tilBorte(page);
  const forKall = kall.length;
  sjekk(await page.isVisible('.story-prev-tom') && await page.$eval('#storyKontroller .pk-actions button', b => b.disabled), 'ingen dager valgt: forklaring i forhåndsvisningen, Del av');
  sjekk(!(await page.$(`.sv-dag[data-ymd="${pluss(IDAG, -1)}"]`)) && !!(await page.$(`.sv-dag[data-ymd="${IDAG}"]`)), 'passerte dager tegnes ikke; i dag kan velges');
  // Ett trykk = én dag (16.12.2026); neste trykk = siste dag; et trykk etter en hel periode starter på nytt; tidligere dag byttes
  await dag(page, MAN); await ventPreview(page);
  sjekk((await src(page)).includes(`borte_fra=${MAN}&borte_til=${MAN}`) && kall.length > forKall, 'ett trykk: én dag borte (borte_fra = borte_til), forhåndsvisning', await src(page));
  await dag(page, ONS); await ventPreview(page);
  sjekk((await src(page)).includes(`borte_fra=${MAN}&borte_til=${ONS}`), 'neste trykk: siste dag', await src(page));
  await dag(page, TOR); await ventPreview(page);
  sjekk((await src(page)).includes(`borte_fra=${TOR}&borte_til=${TOR}`), 'trykk på en annen dato etter en hel periode: ny periode (én dag)', await src(page));
  await dag(page, LØR); await ventPreview(page);
  sjekk((await src(page)).includes(`borte_fra=${LØR}&borte_til=${TOR}`), 'tidligere dag: den blir første (byttes)', await src(page));
  sjekk(/p-start/.test(await klasser(page, LØR)) && /periode/.test(await klasser(page, MAN)) && /p-slutt/.test(await klasser(page, TOR)), 'perioden markeres (start, bånd, slutt)');
  sjekk(/b-stengt/.test(await klasser(page, SØN)) && /periode/.test(await klasser(page, SØN)), 'stengt dag (søndag) kan ligge i perioden');
  await ventInfo(page);
  const lop = [LØR, MAN, pluss(MAN, 1), ONS, TOR], forvTekst = lop.map((d, i) => +d.slice(8) + '.' + ((i === lop.length - 1 || lop[i + 1].slice(0, 7) !== d.slice(0, 7)) ? ' ' + MND[+d.slice(5, 7) - 1] : ''));
  const forv = forvTekst.slice(0, -1).join(', ') + ' og ' + forvTekst.at(-1) + ' står åpne for booking.';
  sjekk((await info(page)).includes(forv), 'dagene ikke på rad: hver for seg («26., 28., 29. og 30. des står åpne for booking.»)', `${await info(page)}  ≠  ${forv}`);
  sjekk(/2 kunder har time i perioden\. De beholder timen sin\./.test(await info(page)), 'bookinger i perioden: «2 kunder har time i perioden. De beholder timen sin.»', await info(page));
  await page.screenshot({ path: `${OUT}/a-bookinger-375-mork.png` });
  // Steng: dry_run → bekreftelse → Avbryt stenger ingenting
  await page.click('.bt-info .btn');
  await page.waitForFunction(() => /Bare nye bookinger stoppes/.test(document.querySelector('.bt-info').textContent), null, { timeout: 10000 });
  const puts1 = m.story.puts || [];
  sjekk(puts1.length === 1 && puts1[0].dry_run === true && JSON.stringify(puts1[0].dates) === JSON.stringify(lop) && puts1[0].closed === true,
    '«Steng dagene»: først dry_run med de åpne datoene', JSON.stringify(puts1));
  sjekk(/kundene beholder timen sin/.test(await info(page)), 'bekreftelsen sier at kundene beholder timen sin', await info(page));
  await page.screenshot({ path: `${OUT}/b-bekreft-375-mork.png` });
  await page.click('.bt-info .up-knapper .btn-outline'); await page.waitForTimeout(150);
  sjekk((m.story.puts || []).length === 1 && /står åpne/.test(await info(page)), 'Avbryt: ingenting stenges');
  await page.click('.bt-info .btn'); await page.waitForFunction(() => /Bare nye bookinger stoppes/.test(document.querySelector('.bt-info').textContent), null, { timeout: 10000 });
  await page.click('.bt-info .up-knapper .btn');
  await page.waitForFunction(() => /er stengt for booking/.test(document.querySelector('.bt-info').textContent), null, { timeout: 10000 });
  const puts2 = m.story.puts.slice(-1)[0];
  sjekk(!puts2.dry_run && puts2.closed === true && JSON.stringify(puts2.dates) === JSON.stringify(lop), 'bekreftet: det samme uten dry_run', JSON.stringify(puts2));
  sjekk(!(await page.$('.bt-info .btn')) && /b-stengt/.test(await klasser(page, MAN)), 'etter stenging: ingen «Steng dagene», dagene er stengte i kalenderen');
  sjekk((await info(page)).startsWith(spenn(LØR, TOR) + ' er stengt for booking.'), 'etter stenging: hele perioden, også søndagen som var stengt fra før («26.–31. des er stengt for booking.»)', await info(page));
  await page.screenshot({ path: `${OUT}/c-stengt-375-mork.png` });
  // Del → /render med perioden
  await page.click('#storyKontroller .pk-actions button'); await page.waitForTimeout(1500);
  const r = kall.filter(u => /\/render/.test(u));
  sjekk(r.length && r.at(-1).includes(`borte_fra=${LØR}&borte_til=${TOR}`) && !/datoer=/.test(r.at(-1)), 'Del: /render med borte_fra/borte_til (ikke datoer=)', r.at(-1));
  sjekk(errs.length === 0, 'ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 2. På rad uten bookinger: tekst, stenging ved første trykk (dry_run + det samme) ──
{
  const { ctx, page, errs, m } = await apne();
  await tilBorte(page); await dag(page, MAN); await dag(page, TOR); await ventInfo(page);
  sjekk((await info(page)).startsWith(`${+MAN.slice(8)}.–${+TOR.slice(8)}. ${MND[+TOR.slice(5, 7) - 1]} står åpne for booking.`) || (MAN.slice(0, 7) !== TOR.slice(0, 7)),
    'dagene på rad: «28.–31. des står åpne for booking.»', await info(page));
  sjekk(!/kunde/.test(await info(page)), 'ingen bookinger: ingen kundelinje', await info(page));
  await page.click('.bt-info .btn');
  await page.waitForFunction(() => /er stengt for booking/.test(document.querySelector('.bt-info').textContent), null, { timeout: 10000 });
  sjekk(m.story.puts.length === 2 && m.story.puts[0].dry_run && !m.story.puts[1].dry_run, 'ingen berørte bookinger: stengt ved første trykk (dry_run, så det samme)', JSON.stringify(m.story.puts));
  sjekk(errs.length === 0, '2 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 2b. Bookingsjekken gir et uleselig svar: ingenting stenges (24.12.2026). 2c. Ny dato mens stengingen går: fraværet er perioden som ble stengt ──
for (const svar of ['{"ok":tr', '{"ok":true,"dry_run":true}']) {
  const { ctx, page, errs } = await apne(); const puts = [];
  await page.route(u => new URL(u).pathname === '/api/dashboard/date-overrides', r => { if (r.request().method() === 'GET') return r.fallback(); puts.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 200, contentType: 'application/json', body: svar }); });
  await tilBorte(page); await dag(page, MAN); await dag(page, TOR); await ventInfo(page);
  await page.click('.bt-info .btn');
  await page.waitForFunction(() => /Klarte ikke å stenge dagene/.test(document.querySelector('.bt-info').textContent), null, { timeout: 10000 }).catch(() => null);
  sjekk(puts.length === 1 && puts[0].dry_run === true && /Klarte ikke å stenge dagene/.test(await info(page)), '2b uleselig bookingsjekk: ingenting stenges, feilen vises', JSON.stringify(puts));
  sjekk(errs.length === 0, '2b ingen JS-feil', errs.join(' | ')); await ctx.close();
}
{
  const { ctx, page, errs } = await apne(); const perioder = [];
  page.on('request', r => { if (r.method() === 'POST' && /for-du-drar\/periode/.test(r.url())) perioder.push(JSON.parse(r.postData())); });
  await page.route(u => new URL(u).pathname === '/api/dashboard/date-overrides', async r => { if (r.request().method() !== 'GET' && !JSON.parse(r.request().postData()).dry_run) await new Promise(x => setTimeout(x, 900)); return r.fallback(); });
  await tilBorte(page); await dag(page, MAN); await dag(page, TOR); await ventInfo(page);
  await page.click('.bt-info .btn'); await page.waitForTimeout(350); await dag(page, LØR); await page.waitForTimeout(1500);
  sjekk(perioder.length === 1 && perioder[0].fra === MAN && perioder[0].til === TOR, '2c ny dato under stengingen: fraværet meldes for perioden som ble stengt', JSON.stringify(perioder));
  sjekk(errs.length === 0, '2c ingen JS-feil', errs.join(' | ')); await ctx.close();
}
// ── 3. Feil: stenging feiler, backendens 400-tekst ──
{
  const { ctx, page, errs } = await apne({ story: { feil: { steng: true } } });
  await tilBorte(page); await dag(page, MAN); await dag(page, TOR); await ventInfo(page);
  await page.click('.bt-info .btn');
  await page.waitForFunction(() => /Klarte ikke å stenge dagene/.test(document.querySelector('.bt-info').textContent), null, { timeout: 10000 });
  sjekk(/står åpne/.test(await info(page)) && !!(await page.$('.bt-info .btn:not([disabled])')), 'stenging feiler: melding, dagene står åpne, knappen kan trykkes igjen', await info(page));
  await page.route(u => { const x = new URL(u); return x.pathname.endsWith('/story/ledige-timer/data') && x.searchParams.has('borte_fra'); },
    r => r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Perioden kan være høyst 92 dager.' }) }));
  await dag(page, ONS); await ventInfo(page);
  sjekk(/Perioden kan være høyst 92 dager\./.test(await info(page)), 'backendens 400-tekst vises', await info(page));
  await page.screenshot({ path: `${OUT}/d-400-375-mork.png` });
  sjekk(errs.length === 0, '3 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 4. Tittel ──
{
  const { ctx, page, errs } = await apne();
  await tilBorte(page);
  sjekk((await page.textContent('.st-tittel-tekst')) === 'Jeg er borte', 'Borte: standardtittelen «Jeg er borte»');
  await dag(page, MAN); await dag(page, TOR); await ventPreview(page);
  await page.click('.st-tittel-rad .kl-story');
  sjekk(await page.evaluate(() => document.activeElement && document.activeElement.id === 'stTittel'), '«Rediger tittel»: feltet åpnes med fokus');
  await page.keyboard.type('Juleferie 🎄');
  const v = await page.$eval('#stTittel', i => i.value), tel = await page.textContent('#stTittelTeller');
  sjekk(v === 'Juleferie ' && tel === '10 / 20', 'emoji fjernes mens man skriver; teller «10 / 20»', `${JSON.stringify(v)} ${tel}`);
  sjekk(await page.$eval('#stTittel', i => i.maxLength) === 20, 'feltet tar høyst 20 tegn');
  await page.screenshot({ path: `${OUT}/e-tittel-375-mork.png` });
  await page.click('.st-tittel-felt .btn'); await ventPreview(page);
  sjekk((await src(page)).includes('tittel=Juleferie&') && (await page.textContent('.st-tittel-tekst')) === 'Juleferie', '«Ferdig»: tittel= i forespørselen og i raden', await src(page));
  await page.click('.story-modus .pk-seg[data-modus="neste"]'); await ventPreview(page);
  sjekk((await page.textContent('.st-tittel-tekst')) === 'Ledige timer' && !(await src(page)).includes('tittel='), 'egen tittel per valg: «Neste dager» har «Ledige timer» og ingen tittel=', await src(page));
  await tilBorte(page); await ventPreview(page);
  await page.click('.st-tittel-rad .kl-story'); await page.fill('#stTittel', ''); await page.keyboard.press('Enter'); await ventPreview(page);
  sjekk((await page.textContent('.st-tittel-tekst')) === 'Jeg er borte' && !(await src(page)).includes('tittel='), 'tomt felt: standardtittelen, ingen tittel=', await src(page));
  sjekk(errs.length === 0, '4 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 6. Perioden stengt fra før + fargene i perioden (mørk og lys) ──
// Endene: hvitt tall på blå bunn, også når dagen er stengt. Dagene mellom: --ink (åpne) / --ink-2 (stengte) på båndet, ikke --mut-2.
const farger = (page, ymd) => page.$eval(`.sv-dag[data-ymd="${ymd}"] .sv-n`, n => { const c = getComputedStyle(n); return { farge: c.color, bunn: c.backgroundColor }; });
const tokenFarge = (page, v, egenskap = 'color') => page.evaluate(([v, e]) => { const x = document.createElement('span'); x.style[e] = 'var(' + v + ')';
  document.querySelector('.story-overlay').appendChild(x); const c = getComputedStyle(x)[e]; x.remove(); return c; }, [v, egenskap]);
for (const tema of ['dark', 'light']) {
  const { ctx, page, errs } = await apne({ tema });
  await tilBorte(page);
  // Søndagen alene: stengt fra før → hele perioden i dempet grå, ingen «Steng dagene»
  await dag(page, SØN); await ventInfo(page);
  sjekk(await page.$eval('.bt-info p', p => p.className).catch(() => null) === 'mut' && (await info(page)) === spenn(SØN, SØN) + ' er stengt for booking.' && !(await page.$('.bt-info .btn')),
    `${tema}: alt stengt fra før — «${spenn(SØN, SØN)} er stengt for booking.» dempet, ingen «Steng dagene»`, await info(page));
  const hvit = 'rgb(255, 255, 255)', blaa = await tokenFarge(page, '--ed-blaa', 'backgroundColor');
  let f = await farger(page, SØN);
  sjekk(f.farge === hvit && f.bunn === blaa, `${tema}: stengt dag alene i perioden: hvitt tall på blå bunn`, JSON.stringify(f));
  // Søndag som første dag (stengt), onsdag som siste; mandag (åpen) mellom
  await dag(page, ONS); await ventInfo(page);
  f = await farger(page, SØN); sjekk(f.farge === hvit && f.bunn === blaa, `${tema}: stengt første dag: hvitt tall på blå bunn`, JSON.stringify(f));
  f = await farger(page, ONS); sjekk(f.farge === hvit && f.bunn === blaa, `${tema}: siste dag: hvitt tall på blå bunn`, JSON.stringify(f));
  f = await farger(page, MAN); sjekk(f.farge === await tokenFarge(page, '--ink'), `${tema}: åpen dag mellom: tallet i --ink`, JSON.stringify(f));
  // Lørdag–mandag: søndagen (stengt) mellom
  await dag(page, LØR); await dag(page, MAN); await ventInfo(page);
  f = await farger(page, SØN); sjekk(f.farge === await tokenFarge(page, '--ink-2'), `${tema}: stengt dag mellom: tallet i --ink-2 (ikke --mut-2)`, JSON.stringify(f));
  sjekk(errs.length === 0, `6 ${tema}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
// ── 5. Bredder og lys: knappene på én linje, ingen overflyt ──
for (const [bredde, tema] of [[320, 'dark'], [375, 'light'], [1280, 'dark']]) {
  const { ctx, page, errs } = await apne({ bredde, tema, story: { borteBookinger: { [MAN]: 1 } } });
  await tilBorte(page);
  const k = await page.$$eval('.story-modus .pk-seg', b => b.map(x => ({ top: Math.round(x.getBoundingClientRect().top), klipt: x.scrollWidth > x.clientWidth })));
  sjekk(new Set(k.map(x => x.top)).size === 1 && k.every(x => !x.klipt), `${bredde}: de tre knappene på én linje, ingen tekst klippet`, JSON.stringify(k));
  await dag(page, MAN); await dag(page, TOR); await ventPreview(page); await ventInfo(page);
  const sw = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.querySelector('.story-layout').scrollWidth));
  sjekk(sw <= bredde, `${bredde} ${tema}: ingen horisontal overflyt`, sw);
  await page.screenshot({ path: `${OUT}/f-periode-${bredde}-${tema === 'light' ? 'lys' : 'mork'}.png` });
  sjekk(errs.length === 0, `${bredde} ${tema}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
// ── 7. Angre (16.12.2026): startdatoen igjen fjerner alt, sluttdatoen igjen fjerner bare den; sent svar; aria; 320/375 × mørk/lys ──
// Bildene: g-start-valgt / h-start-fjernet / i-periode / j-slutt-fjernet -<bredde>-<tema>.
const blaaBunn = (page, ymd) => page.$eval(`.sv-dag[data-ymd="${ymd}"] .sv-n`, n => getComputedStyle(n).backgroundColor);
const merket = page => page.$$eval('.sv-grid .sv-dag[data-ymd]', bs => bs.filter(b => /\b(valgt|periode|p-start|p-slutt)\b/.test(b.className)).map(b => b.dataset.ymd));
const ariaFolger = page => page.$$eval('.sv-grid .sv-dag[data-ymd]', bs => bs.filter(b => (b.getAttribute('aria-pressed') === 'true') !== /\b(valgt|periode)\b/.test(b.className)).map(b => b.dataset.ymd));
const tomTilstand = async (page, t) => {
  const s = await page.evaluate(() => ({
    tom: !document.querySelector('.story-prev-tom').hidden, info: !document.querySelector('.bt-info').hidden,
    steng: [...document.querySelectorAll('.bt-info .btn')].some(b => b.checkVisibility()),
    src: document.getElementById('storyFrame').getAttribute('src'), tittel: document.querySelector('.story-valgte .sv-tittel')?.textContent,
    del: document.querySelector('#storyKontroller .pk-actions button').disabled }));
  sjekk(s.tom && !s.info && !s.steng && !s.src && s.tittel === 'Ingen dager valgt' && s.del && (await merket(page)).length === 0,
    `${t}: alt fjernet — ingen blå dager, ingen forhåndsvisning, ingen «Steng dagene», som når Borte åpnes`, JSON.stringify({ ...s, merket: await merket(page) }));
};
for (const [bredde, tema, motor = 'chromium'] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light'], [375, 'dark', 'webkit']]) {
  const T = `7 ${motor === 'webkit' ? 'WebKit ' : ''}${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`, fil = n => `${OUT}/${n}-${motor === 'webkit' ? 'webkit-' : ''}${bredde}-${tema === 'light' ? 'lys' : 'mork'}.png`;
  const { ctx, page, errs, kall } = await apne({ bredde, tema, motor, story: { borteBookinger: { [MAN]: 1 } } });
  await tilBorte(page);
  const blaa = await tokenFarge(page, '--ed-blaa', 'backgroundColor');
  // Punkt 1a: én dag valgt → samme dag igjen fjerner alt
  await dag(page, MAN); await ventPreview(page); await ventInfo(page);
  sjekk((await merket(page)).join() === MAN && (await ariaFolger(page)).length === 0, `${T}: ett trykk — startdatoen blå, aria-pressed følger`, await merket(page));
  await page.screenshot({ path: fil('g-start-valgt') });
  await page.click(`.sv-dag[data-ymd="${MAN}"]`); await page.waitForTimeout(250);   // musa står fortsatt over dagen (hover), knappen har fått fokus
  await tomTilstand(page, `${T} punkt 1 (bare startdato)`);
  sjekk(await blaaBunn(page, MAN) !== blaa && (await ariaFolger(page)).length === 0
    && await page.$eval(`.sv-dag[data-ymd="${MAN}"]`, b => b.getAttribute('aria-pressed') === 'false' && !/valgt|første dag/.test(b.getAttribute('aria-label'))),
    `${T}: fjernet startdato er ikke blå (hover + fokus), aria-pressed=false, ingen «valgt» i aria-label`, await blaaBunn(page, MAN));
  await page.screenshot({ path: fil('h-start-fjernet') });
  // Punkt 1b: periode valgt → startdatoen igjen fjerner hele perioden
  await dag(page, MAN); await dag(page, TOR); await ventPreview(page); await ventInfo(page);
  sjekk((await src(page)).includes(`borte_fra=${MAN}&borte_til=${TOR}`) && (await ariaFolger(page)).length === 0, `${T}: periode valgt, aria-pressed følger båndet`, await src(page));
  await page.screenshot({ path: fil('i-periode') });
  await dag(page, MAN); await page.waitForTimeout(250);
  await tomTilstand(page, `${T} punkt 1 (med sluttdato)`);
  // Punkt 2: sluttdatoen igjen fjerner bare den
  await dag(page, MAN); await dag(page, TOR); await ventPreview(page); await ventInfo(page);
  await dag(page, TOR); await ventPreview(page); await ventInfo(page);
  sjekk((await merket(page)).join() === MAN && /\bvalgt\b/.test(await klasser(page, MAN)) && !/p-start/.test(await klasser(page, MAN)) && await blaaBunn(page, TOR) !== blaa
    && (await ariaFolger(page)).length === 0, `${T} punkt 2: sluttdatoen fjernet, startdatoen står (én dag), aria følger`, JSON.stringify({ merket: await merket(page), man: await klasser(page, MAN) }));
  sjekk((await src(page)).includes(`borte_fra=${MAN}&borte_til=${MAN}`) && (await info(page)).startsWith(kort(MAN) + ' står åpen for booking.') && /1 kunde har time/.test(await info(page)),
    `${T} punkt 2: forhåndsvisning og tekst for startdagen alene`, `${await src(page)} · ${await info(page)}`);
  await page.screenshot({ path: fil('j-slutt-fjernet') });
  // Punkt 3: én dag + senere dag = periode; periode + annen dato = ny periode
  await dag(page, ONS); await ventPreview(page);
  sjekk((await src(page)).includes(`borte_fra=${MAN}&borte_til=${ONS}`), `${T} punkt 3: neste trykk setter sluttdato`, await src(page));
  await dag(page, pluss(MAN, 1)); await ventPreview(page);
  sjekk((await src(page)).includes(`borte_fra=${pluss(MAN, 1)}&borte_til=${pluss(MAN, 1)}`) && (await merket(page)).join() === pluss(MAN, 1),
    `${T} punkt 3: trykk på en annen dato i en periode starter en ny (én dag)`, await src(page));
  await dag(page, pluss(MAN, 1)); await page.waitForTimeout(250);
  // Sent svar: /data og /preview for perioden kommer først etter at valget er angret
  if (bredde === 375 && tema === 'dark') {
    const sen = u => { const x = new URL(u); return /\/story\/ledige-timer\/(data|preview)$/.test(x.pathname) && x.searchParams.has('borte_fra'); };
    await page.route(sen, async r => { await new Promise(res => setTimeout(res, 1500)); await r.fallback().catch(() => {}); });
    const forKall = kall.length;
    await dag(page, MAN); await page.waitForTimeout(400);
    sjekk(kall.slice(forKall).some(u => /\/preview/.test(u)) && kall.slice(forKall).some(u => /\/data/.test(u)), `${T} sent svar: /data og /preview er sendt før angringen`, kall.slice(forKall).join(' | '));
    await dag(page, MAN); await page.waitForTimeout(2500);
    await tomTilstand(page, `${T} sent svar (startdato fjernet)`);
    sjekk(await page.evaluate(() => { try { return !document.getElementById('storyFrame').contentDocument.getElementById('days'); } catch (_) { return true; } }),
      `${T} sent svar: den gamle storyen lastes ikke inn i forhåndsvisningen`);
    // Sluttdato fjernet mens svaret for perioden er på vei: teksten gjelder startdagen alene
    await dag(page, MAN); await dag(page, TOR); await page.waitForTimeout(400); await dag(page, TOR);
    await page.waitForTimeout(3500); await ventInfo(page);
    sjekk((await info(page)).startsWith(kort(MAN) + ' står åpen for booking.') && (await src(page)).includes(`borte_fra=${MAN}&borte_til=${MAN}`) && (await merket(page)).join() === MAN,
      `${T} sent svar: periodens svar overskriver ikke startdagen alene`, `${await src(page)} · ${await info(page)}`);
    await page.unroute(sen);
  }
  sjekk(errs.length === 0, `${T}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
await br.close(); if (wk) await wk.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

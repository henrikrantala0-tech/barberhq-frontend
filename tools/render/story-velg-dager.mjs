// tools/render/story-velg-dager.mjs — «Velg dager» i «Lag story» (14.12.2026): datovelgeren i dashbordet med ekte klikk.
//
//   STORY_MAL_REF=<backend-ref> node tools/render/story-velg-dager.mjs   → .render-ut/story-velg-dager/*.png
//
// Mockene (fixtures/dinside-v2.mjs + fixtures/story.mjs) lager /data, /preview og /render med BACKENDENS egen mal og egne regler
// (parseDatoer, datoStatusListe) på testdata. Krever en backend-mal med «Velg dager» (parseDatoer); uten den feiler vakta med en
// tydelig melding — dashbordet skal ikke ut før backend er ute (da er origin/main riktig ref og STORY_MAL_REF trengs ikke).
//
// Sjekker: valget «De neste dagene» / «Velg dager»; kalenderen viser NØYAKTIG dagene fra i dag til siste bookbare dag (som
// bookingsiden) — ingen før, ingen etter, og den kan ikke blas forbi; stengte og fulle dager er grå (aria-disabled), kan ikke velges
// og forklares med én linje; 1 dag → forhåndsvisning med 1 kolonne og datoer= i forespørselen; 3 dager valgt i «feil» rekkefølge,
// spredt over to måneder → sortert; en 4. dag avvises; × fjerner; Del henter /render med datoene; tilbake til de neste dagene gir
// dager=5 igjen; ingen valgt → ingen forhåndsvisning og Del av; eldre backend (ingen kalender i /data) → bare de neste dagene;
// ingen horisontal overflyt på 320/375; ingen JS-feil; ANGRE (5): valgt dato igjen fjerner bare den, ny kan velges med en gang, siste fjernet → tomt og ingen deling (også ved sent svar).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium, webkit } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { storyData, STORY_MAL_REF } from './fixtures/story.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/story-velg-dager');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html`;
const br = await chromium.launch();
let feil = 0, ok = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d ? '  ' + String(d).slice(0, 300) : '')); } };
// Kjent fra backend (Utsatt i PLAN.md 14.12.2026): storyen kaller document.fonts.load('') — ufanget avvisning i iframen. Ikke dashbordets feil.
const KJENT_JS = /Could not resolve '' as a font/;

// FAST KLOKKE (22.12.2026): både testdataene og nettleseren står på NU, så utfallet aldri avhenger av dagen vakta kjøres. Før falt «midterste
// åpne dag» sammen med første dag i neste måned 22.12.2026, og det andre trykket fjernet den. VELG_NU=<ISO> prøver en annen dag.
const NU = new Date(process.env.VELG_NU || '2026-12-14T09:00:00+01:00');
const fasit = await storyData({ scenario: 'vanlig', nu: NU });
if (!fasit.kalender) { console.log(`FEIL  backend-malen (${STORY_MAL_REF}) har ikke «Velg dager» — kjør med STORY_MAL_REF=<backend-gren>, eller vent til backend er ute.`); process.exit(1); }
const STATUS = Object.fromEntries(fasit.kalender.map(k => [k.dato, k.status]));
const APNE = fasit.kalender.filter(k => k.status === 'aapen').map(k => k.dato);
// Tre ulike åpne dager: den andre, en midt i vinduet, og den første i neste måned (ellers den siste). «ny» er en fjerde.
const SEN = APNE.find(d => d.slice(0, 7) !== APNE[0].slice(0, 7) && d !== APNE[1]) || APNE.at(-1);
const MIDT = APNE.slice(Math.floor(APNE.length / 2)).concat(APNE).find(d => d !== APNE[1] && d !== SEN), NY = APNE.find(d => ![APNE[1], MIDT, SEN].includes(d));
if (new Set([APNE[1], MIDT, SEN, NY]).size !== 4 || !NY) { console.log('FEIL  testkalenderen gir ikke fire ulike åpne dager'); process.exit(1); }
const STENGT = fasit.kalender.find(k => k.status === 'stengt').dato, FULL = fasit.kalender.find(k => k.status === 'full').dato;
console.log(`mal: ${STORY_MAL_REF} · i dag ${fasit.i_dag} · siste bookbare ${fasit.siste_bookbare} · ${APNE.length} åpne, stengt ${STENGT}, full ${FULL}`);

let wk = null;   // WebKit (iPhone-motoren) startes bare for angre-delen (seksjon 5)
async function apne({ bredde = 375, tema = 'dark', utenKalender = false, story = {}, klokke = false, motor = 'chromium' } = {}) {
  const nett = motor === 'webkit' ? (wk ||= await webkit.launch()) : br;
  const ctx = await nett.newContext({ viewport: { width: bredde, height: bredde >= 768 ? 900 : 800 }, deviceScaleFactor: 2, acceptDownloads: true });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage(); const errs = [];
  if (klokke) await page.clock.install({ time: NU }); else await ctx.addInitScript(diff => { const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + diff); } static now() { return D.now() + diff; } }; }, NU - Date.now());   // tidsgrensen (15 s) spoles fram i stedet for å ventes på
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
  const kall = []; page.on('request', r => { if (/\/story\/ledige-timer\/(preview|render)/.test(r.url())) kall.push(r.url()); });
  await installerDinSideMock(page, { story: { scenario: 'vanlig', nu: NU, ...story } });
  if (utenKalender) await page.route(u => new URL(u).pathname.endsWith('/story/ledige-timer/data'), async route => {   // eldre backend: ingen kalender i /data
    const d = await storyData({ scenario: 'vanlig', nu: NU }); delete d.kalender; delete d.i_dag; delete d.siste_bookbare;
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
  });
  await page.goto(URL0, { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
  await page.evaluate(() => switchPanel('vekst')); await page.waitForTimeout(200);
  await page.click('#storyOpen');
  await page.waitForFunction(() => document.getElementById('storyLaster').style.display === 'none', null, { timeout: 30000 });
  return { ctx, page, errs, kall };
}
const ventPreview = (page) => page.waitForFunction(() => document.getElementById('storyLaster').style.display === 'none'
  && (() => { try { return !!document.getElementById('storyFrame').contentDocument.querySelector('#days'); } catch (_) { return false; } })(), null, { timeout: 30000 });
// Antall dager i storyen: kolonner (.kol), eller én linje per dag (.brad) når dagene har få tider (backend 6259587, 15.12.2026).
const iframeKol = (page) => page.evaluate(() => document.getElementById('storyFrame').contentDocument.querySelectorAll('.dager .kol, .blist .brad').length);
const chips = (page) => page.$$eval('.story-valgte .sv-chip span', e => e.map(x => x.textContent));
const melding = (page) => page.$eval('.sv-melding', e => e.textContent);
const tilForsteMnd = async (page) => { while (!(await page.$eval(".sv-forrige", b => b.disabled))) await page.click(".sv-forrige"); };
const klikkDag = async (page, ymd) => {   // blar til riktig måned og trykker på dagen
  if (!(await page.$(`.sv-dag[data-ymd="${ymd}"]`))) {
    await tilForsteMnd(page);
    for (let i = 0; i < 4 && !(await page.$(`.sv-dag[data-ymd="${ymd}"]`)); i++) await page.click('.sv-neste');
  }
  // Grå dager har aria-disabled (ikke disabled): nettleseren sender fortsatt trykket, så forklaringen kan vises. Playwright regner
  // aria-disabled som «ikke aktivert» og venter, derfor force for akkurat dem.
  const graa = await page.$eval(`.sv-dag[data-ymd="${ymd}"]`, b => b.getAttribute('aria-disabled') === 'true');
  await page.click(`.sv-dag[data-ymd="${ymd}"]`, { force: graa }); await page.waitForTimeout(80);
};

// ── 1. Hele flyten, 375 mørk (sjekkene) ──
{
  const { ctx, page, errs, kall } = await apne();
  const knapper = await page.$$eval('.story-modus .pk-seg', b => b.map(x => ({ t: x.textContent, on: x.classList.contains('on') })));
  sjekk(knapper.map(k => k.t).join('|') === 'Neste dager|Velg dager|Borte' && knapper[0].on && !knapper[1].on && !knapper[2].on, 'valgene «Neste dager» / «Velg dager» / «Borte», «Neste dager» valgt først', JSON.stringify(knapper));
  sjekk(/dager=5/.test(kall.at(-1) || ''), 'de neste dagene: forhåndsvisning med dager=5', kall.at(-1));
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(250);
  sjekk(await page.isVisible('.story-prev-tom'), 'ingen dager valgt: forklaring i forhåndsvisningen');
  sjekk(await page.$eval('#storyKontroller .pk-actions button', b => b.disabled), 'ingen dager valgt: Del er av');
  sjekk(!(await page.$('.story-dager-row')), '«Antall dager» vises ikke i «Velg dager»');
  // Kalenderen: nøyaktig vinduet, månedene på rad
  const sett = [];
  for (let i = 0; i < 6; i++) {
    sett.push(...await page.$$eval('.sv-dag[data-ymd]', b => b.map(x => x.dataset.ymd)));
    if (await page.$eval('.sv-neste', b => b.disabled)) break; await page.click('.sv-neste');
  }
  const forventet = fasit.kalender.map(k => k.dato);
  sjekk(JSON.stringify(sett) === JSON.stringify(forventet), 'kalenderen viser nøyaktig i dag … siste bookbare dag (samme som bookingsiden)', `${sett[0]}…${sett.at(-1)} (${sett.length}) mot ${forventet[0]}…${forventet.at(-1)} (${forventet.length})`);
  sjekk(await page.$eval('.sv-neste', b => b.disabled), 'kan ikke blas forbi siste bookbare måned');
  await tilForsteMnd(page);
  const graa = await page.$$eval('.sv-dag[data-ymd]', b => b.filter(x => x.getAttribute('aria-disabled') === 'true').map(x => x.dataset.ymd));
  sjekk(graa.every(d => STATUS[d] !== 'aapen') && graa.length > 0, 'stengte og fulle dager er grå (aria-disabled), åpne er det ikke', graa.join(','));
  await page.screenshot({ path: `${OUT}/a-ingen-valgt-375-mork.png` });
  // Stengt og full
  const forKall = kall.length;
  await klikkDag(page, STENGT);
  sjekk(/stengt/.test(await melding(page)) && (await chips(page)).length === 0, 'stengt dag kan ikke velges, og forklares', await melding(page));
  await page.screenshot({ path: `${OUT}/b-stengt-375-mork.png` });
  await tilForsteMnd(page); await klikkDag(page, FULL);
  sjekk(/ingen ledige tider/.test(await melding(page)) && (await chips(page)).length === 0, 'full dag kan ikke velges, og forklares', await melding(page));
  await page.screenshot({ path: `${OUT}/c-full-375-mork.png` });
  sjekk(kall.length === forKall, 'trykk på grå dager gir ingen ny forhåndsvisning');
  // 1 dag
  await tilForsteMnd(page); await klikkDag(page, APNE[1]); await ventPreview(page);
  sjekk(new RegExp(`datoer=${APNE[1]}(&|$)`).test(kall.at(-1)), '1 dag: forhåndsvisning med datoer=', kall.at(-1));
  sjekk(await iframeKol(page) === 1, '1 dag: storyen har én dag');
  sjekk(!(await page.$eval('#storyKontroller .pk-actions button', b => b.disabled)), '1 dag: Del er på');
  await page.screenshot({ path: `${OUT}/d-en-dag-375-mork.png` });
  // 3 dager spredt, valgt i «feil» rekkefølge og over to måneder
  const sen = SEN, midt = MIDT;
  await tilForsteMnd(page); await klikkDag(page, midt); await klikkDag(page, sen); await ventPreview(page);
  const tre = [APNE[1], midt, sen].sort();
  sjekk(new RegExp(`datoer=${tre.join(',')}(&|$)`).test(decodeURIComponent(kall.at(-1))), '3 dager: datoer= sortert, uansett rekkefølge de ble valgt i', kall.at(-1));
  sjekk(await iframeKol(page) === 3, '3 dager: storyen har tre dager');
  sjekk((await chips(page)).length === 3, '3 dager: tre valgte dager står ved forhåndsvisningen');
  await page.screenshot({ path: `${OUT}/e-tre-dager-375-mork.png` });
  // 4. dag avvises
  await tilForsteMnd(page); await klikkDag(page, APNE.find(d => !tre.includes(d)));
  sjekk(/opptil 3/.test(await melding(page)) && (await chips(page)).length === 3, 'en 4. dag avvises med forklaring', await melding(page));
  await page.screenshot({ path: `${OUT}/f-fjerde-dag-375-mork.png` });
  // Del → /render med datoene
  const forRender = kall.filter(u => /\/render/.test(u)).length;
  await page.click('#storyKontroller .pk-actions button'); await page.waitForTimeout(1500);
  const r = kall.filter(u => /\/render/.test(u));
  sjekk(r.length > forRender && new RegExp(`datoer=${tre.join(',')}`).test(decodeURIComponent(r.at(-1))), 'Del: /render med de valgte datoene', r.at(-1));
  // × fjerner
  await page.click('.sv-chip button'); await ventPreview(page);
  sjekk((await chips(page)).length === 2 && await iframeKol(page) === 2, '× fjerner en dag, og storyen følger', JSON.stringify({ chips: await chips(page), kol: await iframeKol(page) }));
  // Tilbake til de neste dagene
  await page.click('.story-modus .pk-seg[data-modus="neste"]'); await ventPreview(page);
  sjekk(/dager=5/.test(kall.at(-1)) && await page.isVisible('.story-dager-row'), 'tilbake til «De neste dagene»: dager=5 og «Antall dager»', kall.at(-1));
  sjekk(errs.length === 0, 'ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 2. Eldre backend: ingen kalender → bare de neste dagene ──
{
  const { ctx, page, errs } = await apne({ utenKalender: true });
  sjekk(!(await page.isVisible('.story-modus')), 'uten kalender i /data vises ikke «Velg dager»');
  sjekk(await page.isVisible('.story-dager-row'), 'uten kalender i /data: «Antall dager» som før');
  sjekk(errs.length === 0, 'eldre backend: ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 4. Feiltilstander (15.12.2026), 375 mørk ──
const feilTekst = (page) => page.evaluate(() => { const f = document.getElementById('storyFeil'); return f.style.display === 'flex' ? f.textContent : null; });
const VELG_FEIL = /har ikke ledige tider lenger/, VANLIG_FEIL = /Kunne ikke lage forhåndsvisningen/;
// 4a: serverfeil (500) på forhåndsvisningen i «Velg dager» → den vanlige feilen, ikke «… har ikke ledige tider lenger»
{
  const { ctx, page, errs } = await apne({ story: { feil: { preview: 500 } } });
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(200);
  await klikkDag(page, APNE[1]);
  await page.waitForFunction(() => document.getElementById('storyFeil').style.display === 'flex', null, { timeout: 15000 });
  const t = await feilTekst(page);
  sjekk(VANLIG_FEIL.test(t) && !VELG_FEIL.test(t), '4a 500 i «Velg dager»: den vanlige feilen, ikke at dagen er full', t);
  await page.screenshot({ path: `${OUT}/g-feil-500-375-mork.png` });
  sjekk(errs.length === 0, '4a ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// 4b: en valgt dag kan ikke brukes lenger (400 fra backend på datoer=) → «… har ikke ledige tider lenger»
{
  const { ctx, page, errs } = await apne();
  await page.route(u => { const x = new URL(u); return /\/story\/ledige-timer\/(preview|data)$/.test(x.pathname) && x.searchParams.has('datoer'); },
    r => r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: `${APNE[1]} har ingen ledige tider.` }) }));
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(200);
  await klikkDag(page, APNE[1]);
  await page.waitForFunction(() => document.getElementById('storyFeil').style.display === 'flex', null, { timeout: 15000 });
  sjekk(VELG_FEIL.test(await feilTekst(page)), '4b 400 på en valgt dag: «En av dagene du valgte har ikke ledige tider lenger»', await feilTekst(page));
  sjekk(errs.length === 0, '4b ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// 4c: /data feiler ved åpning → «Velg dager» viser feilen + «Prøv igjen», ingen dager kan velges; «Prøv igjen» henter kalenderen
{
  let dataFeil = true;
  const { ctx, page, errs } = await apne();
  await page.click('#storyX');
  await page.route(u => new URL(u).pathname.endsWith('/story/ledige-timer/data'), r => dataFeil ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }) : r.fallback());
  await page.click('#storyOpen'); await page.waitForFunction(() => document.getElementById('storyLaster').style.display === 'none', null, { timeout: 30000 });
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(200);
  sjekk(await page.isVisible('.story-kontroller .retry-lenke') && /Klarte ikke å hente kalenderen/.test(await page.textContent('#storyKontroller')),
    '4c /data feilet: «Klarte ikke å hente kalenderen» + «Prøv igjen»', await page.textContent('#storyKontroller'));
  sjekk((await page.$$('.sv-dag[data-ymd]')).length === 0, '4c /data feilet: ingen dager å velge (heller ikke fra forrige åpning)');
  await page.screenshot({ path: `${OUT}/h-kalender-feil-375-mork.png` });
  dataFeil = false;
  await page.click('.story-kontroller .retry-lenke');
  await page.waitForSelector('.sv-dag[data-ymd]', { timeout: 15000 });
  sjekk(await page.$eval('.story-modus .pk-seg.on', b => b.dataset.modus) === 'velg' && !(await page.$('.story-kontroller .retry-lenke')),
    '4c «Prøv igjen»: kalenderen kommer, «Velg dager» står valgt');
  sjekk(errs.length === 0, '4c ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// 4d: /data feiler ved ANDRE åpning, med en dag valgt fra første → feilen, ingen gammel kalender og ingen gamle valg
{
  const { ctx, page, errs } = await apne();
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(200);
  await klikkDag(page, APNE[1]); await ventPreview(page);
  await page.click('#storyX');
  await page.route(u => new URL(u).pathname.endsWith('/story/ledige-timer/data'), r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }));
  await page.click('#storyOpen'); await page.waitForTimeout(800);
  sjekk(await page.isVisible('.story-kontroller .retry-lenke') && (await page.$$('.sv-dag[data-ymd]')).length === 0 && (await chips(page)).length === 0,
    '4d /data feilet ved andre åpning: feilen, ingen kalender og ingen gamle valg', JSON.stringify(await chips(page)));
  sjekk(errs.length === 0, '4d ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// 4e: gammel tidsgrense — «De neste dagene» laster (tregt), barberen bytter til «Velg dager» uten dager: ingen feil 15 s senere
{
  const { ctx, page, errs } = await apne({ klokke: true, story: { forsinkelse: { preview: 1500 } } });
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(100);
  await page.click('.story-modus .pk-seg[data-modus="neste"]'); await page.waitForTimeout(100);
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(100);
  await page.clock.runFor(16000); await page.waitForTimeout(200);
  sjekk(await feilTekst(page) === null && await page.isVisible('.story-prev-tom'), '4e ingen dager valgt: en gammel tidsgrense setter ingen feil etterpå', await feilTekst(page));
  sjekk(errs.length === 0, '4e ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 6. Nytt valg mens forhåndsvisningen lastes (16.12.2026): den eldre lastingen skal ikke skjule spinneren og vise forrige valg som om
// det var det nye. Deterministisk med falsk klokke: A lastes (svar etter 400 ms ekte tid), B trykkes før A er inne, og B sin lasting
// (180 ms pause = klokka) venter til testen spoler. Mens den venter, lander A i ekte tid — da skal spinneren fortsatt stå.
{
  const { ctx, page, errs, kall } = await apne({ klokke: true, story: { forsinkelse: { preview: 400 } } });
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(300);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 2000));   // install() lar klokka gå; nå står den til testen spoler
  const [A, B] = [APNE[1], APNE[2]];
  await klikkDag(page, A); await page.clock.runFor(200);   // A sin lasting har startet; svaret kommer om 400 ms (ekte tid)
  await klikkDag(page, B);                                 // B sin lasting står i klokka (180 ms)
  const tilstand = () => page.evaluate(() => { const f = document.getElementById('storyFrame');
    return { laster: document.getElementById('storyLaster').style.display, onload: typeof f.onload, src: decodeURIComponent(f.getAttribute('src') || '').replace(/^.*\?/, '') }; });
  const etterB = await tilstand();
  await page.waitForTimeout(1500);                         // ekte tid: A er inne og ferdig lastet; B har ikke startet
  const etterA = await tilstand();
  sjekk(etterA.laster !== 'none', '6 nytt valg mens forrige lastes: spinneren står til den nye er inne (ikke forrige valg som om det var nytt)', JSON.stringify({ etterB, etterA }));
  await page.clock.resume(); await ventPreview(page);
  sjekk(new RegExp(`datoer=${[A, B].sort().join(',')}(&|$)`).test(decodeURIComponent(kall.at(-1))) && await iframeKol(page) === 2, '6 til slutt: storyen for A + B', kall.at(-1));
  sjekk(errs.length === 0, '6 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 3. Skjermbilder av flyten: 320 og 375, lys og mørk (+ PC) — og ingen overflyt ──
for (const bredde of [320, 375, 1280]) for (const tema of (bredde === 1280 ? ['dark'] : ['light', 'dark'])) {
  const { ctx, page, errs } = await apne({ bredde, tema });
  const n = (s) => `${OUT}/${s}-${bredde}-${tema === 'light' ? 'lys' : 'mork'}.png`;
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(200);
  await page.screenshot({ path: n('1-ingen-valgt') });
  await klikkDag(page, APNE[1]); await ventPreview(page); await page.screenshot({ path: n('2-en-dag') });
  const sen = SEN;
  await tilForsteMnd(page); await klikkDag(page, MIDT); await klikkDag(page, sen); await ventPreview(page);
  await tilForsteMnd(page); await page.screenshot({ path: n('3-tre-dager') });
  await klikkDag(page, STENGT); await page.screenshot({ path: n('4-stengt') });
  await tilForsteMnd(page); await klikkDag(page, FULL); await page.screenshot({ path: n('5-full') });
  const sw = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.querySelector('.story-layout').scrollWidth));
  sjekk(sw <= bredde, `${bredde} ${tema}: ingen horisontal overflyt`, sw);
  sjekk(errs.length === 0, `${bredde} ${tema}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
// ── 5. Angre (16.12.2026): trykk på en valgt dato i kalenderen fjerner bare den; med tre valgt kan en ny velges med en gang; den siste
// fjernet → som når «Velg dager» åpnes, og den gamle storyen kan ikke deles (heller ikke når svaret kommer sent). 320/375 × mørk/lys.
// Bildene: k-tre-valgt / l-en-fjernet / m-alle-fjernet -<bredde>-<tema>.
const merketV = page => page.$$eval('.sv-grid .sv-dag[data-ymd]', bs => bs.filter(b => b.classList.contains('valgt')).map(b => b.dataset.ymd));
const ariaV = page => page.$$eval('.sv-grid .sv-dag[data-ymd]', bs => bs.filter(b => (b.getAttribute('aria-pressed') === 'true') !== b.classList.contains('valgt')).map(b => b.dataset.ymd));
const tokenBlaa = page => page.evaluate(() => { const x = document.createElement('span'); x.style.backgroundColor = 'var(--ed-blaa)'; document.querySelector('.story-overlay').appendChild(x); const c = getComputedStyle(x).backgroundColor; x.remove(); return c; });
const srcV = page => page.evaluate(() => decodeURIComponent(document.getElementById('storyFrame').getAttribute('src') || ''));
for (const [bredde, tema, motor = 'chromium'] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light'], [375, 'dark', 'webkit']]) {
  const T = `5 ${motor === 'webkit' ? 'WebKit ' : ''}${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`, fil = s => `${OUT}/${s}-${motor === 'webkit' ? 'webkit-' : ''}${bredde}-${tema === 'light' ? 'lys' : 'mork'}.png`;
  const { ctx, page, errs, kall } = await apne({ bredde, tema, motor });
  await page.click('.story-modus .pk-seg[data-modus="velg"]'); await page.waitForTimeout(200);
  const blaa = await tokenBlaa(page);
  const sen = SEN, midt = MIDT, ny = NY;
  await klikkDag(page, APNE[1]); await klikkDag(page, midt); await klikkDag(page, sen); await ventPreview(page);
  await tilForsteMnd(page); await page.screenshot({ path: fil('k-tre-valgt') });
  // Punkt 2: trykk på en valgt dato i kalenderen fjerner bare den
  await klikkDag(page, midt); await ventPreview(page);
  const bunnMidt = await page.$eval(`.sv-dag[data-ymd="${midt}"] .sv-n`, n => getComputedStyle(n).backgroundColor);
  sjekk(!(await merketV(page)).includes(midt) && bunnMidt !== blaa && (await chips(page)).length === 2 && (await ariaV(page)).length === 0
    && await page.$eval(`.sv-dag[data-ymd="${midt}"]`, b => b.getAttribute('aria-pressed') === 'false' && !/valgt/.test(b.getAttribute('aria-label'))),
    `${T} punkt 2: valgt dato trykket igjen er fjernet — ikke blå (hover/fokus), aria-pressed=false, to igjen`, JSON.stringify({ merket: await merketV(page), bunnMidt }));
  sjekk(new RegExp(`datoer=${[APNE[1], sen].sort().join(',')}(&|$)`).test(await srcV(page)) && await iframeKol(page) === 2, `${T} punkt 2: storyen oppdateres (de to andre)`, await srcV(page));
  await tilForsteMnd(page); await page.screenshot({ path: fil('l-en-fjernet') });
  // Punkt 3: en ny dato kan velges med en gang
  await klikkDag(page, ny); await ventPreview(page);
  sjekk((await chips(page)).length === 3 && !/opptil/.test(await melding(page)) && new RegExp(`datoer=${[APNE[1], sen, ny].sort().join(',')}(&|$)`).test(await srcV(page)),
    `${T} punkt 3: etter én fjernet kan en ny velges med en gang`, `${await melding(page)} · ${await srcV(page)}`);
  // Punkt 4: alle fjernet (siste med sent svar) → som ved åpning, ingenting å dele
  await klikkDag(page, ny); await klikkDag(page, APNE[1]); await ventPreview(page);
  const senV = u => { const x = new URL(u); return /\/story\/ledige-timer\/(preview|render|data)$/.test(x.pathname) && x.searchParams.has('datoer'); };
  await page.route(senV, async r => { await new Promise(res => setTimeout(res, 1500)); await r.fallback().catch(() => {}); });
  await klikkDag(page, sen); await page.waitForTimeout(2500);
  const s = await page.evaluate(() => ({ tom: !document.querySelector('.story-prev-tom').hidden, src: document.getElementById('storyFrame').getAttribute('src'),
    tittel: document.querySelector('.story-valgte .sv-tittel')?.textContent, del: document.querySelector('#storyKontroller .pk-actions button').disabled,
    story: (() => { try { return !!document.getElementById('storyFrame').contentDocument.getElementById('days'); } catch (_) { return false; } })() }));
  sjekk(s.tom && !s.src && !s.story && s.tittel === 'Ingen dager valgt' && s.del && (await merketV(page)).length === 0 && (await chips(page)).length === 0,
    `${T} punkt 4: siste dato fjernet — som når «Velg dager» åpnes, ingen story, Del av`, JSON.stringify(s));
  await tilForsteMnd(page); await page.screenshot({ path: fil('m-alle-fjernet') });   // før Del-trykket (det ruller arket)
  const forDel = kall.filter(u => /\/render/.test(u)).length;
  await page.click('#storyKontroller .pk-actions button', { force: true }).catch(() => {}); await page.waitForTimeout(400);
  sjekk(kall.filter(u => /\/render/.test(u)).length === forDel, `${T} punkt 4: den gamle storyen kan ikke deles`);
  await page.unroute(senV);
  sjekk(errs.length === 0, `${T}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
await br.close(); if (wk) await wk.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

// tools/render/info-story.mjs — «Info» i «Lag story» (16.12.2026, gren info-story): «Ledige timer | Info» øverst, fire faner
// (Priser, Tider, Betaling, Adresse), «Nye priser» / «Vis tillegg», to prisbilder, kort som ikke kan lages, feil + «Prøv igjen».
//
//   node tools/render/info-story.mjs        → .render-ut/info-story/*.png + ARK-lag-story.png
//
// Mock: fixtures/dinside-v2.mjs (dashbordet + Ledige timer med backendens mal) + fixtures/info-story.mjs (Info, ANTATT kontrakt —
// backend hadde ikke skrevet den ennå). Bruker WebKit (375) → for-push kjører den i Docker. Ingen request når api.trybarberhq.com.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium, webkit } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { installerInfoMock } from './fixtures/info-story.mjs';
import { lagArk } from './fixtures/ark.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/info-story');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html`;
const br = await chromium.launch(); let wk = null;
let feil = 0, ok = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d ? '  ' + String(d).slice(0, 300) : '')); } };
const KJENT_JS = /Could not resolve '' as a font/;   // backend-malen i iframen (Ledige timer, Utsatt i PLAN.md)

async function apne({ bredde = 375, tema = 'dark', motor = 'chromium', info = {}, rett = null, hoyde = null } = {}) {
  const nett = motor === 'webkit' ? (wk ||= await webkit.launch()) : br;
  const ctx = await nett.newContext({ viewport: { width: bredde, height: hoyde || (bredde >= 768 ? 900 : 800) }, deviceScaleFactor: 2, acceptDownloads: true });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  // Kjent backend-feil i Ledige timer-malen: document.fonts.load(''). WebKit-teksten er generell → bare så mange som kallene (se story-borte).
  await ctx.addInitScript(() => { const fs = typeof FontFaceSet !== 'undefined' && FontFaceSet.prototype; if (!fs || fs.__telt) return; const o = fs.load; fs.__telt = true;
    fs.load = function (f, ...a) { if (f === '') try { top.__tomFontLoad = (top.__tomFontLoad || 0) + 1; } catch (_) {} return o.call(this, f, ...a); }; });
  const page = await ctx.newPage(); const errs = [], ledige = []; let wkFont = 0;
  page.on('pageerror', async e => {
    if (KJENT_JS.test(e.message)) return;
    if (/^(SyntaxError: )?The string did not match the expected pattern\.$/.test(e.message) && ++wkFont <= await page.evaluate(() => window.__tomFontLoad || 0).catch(() => 0)) return;
    errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(0, 3).join(' / '));
  });
  page.on('request', r => { const u = r.url(); if (/\/story\/ledige-timer\/preview/.test(u)) ledige.push(decodeURIComponent(u)); });
  await installerDinSideMock(page, { story: { scenario: 'vanlig' } });
  const m = await installerInfoMock(page, info);
  await page.goto(URL0, { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
  await page.evaluate(() => switchPanel('vekst')); await page.waitForTimeout(150);
  if (rett) await page.evaluate(o => window.aapneStory(o), rett); else await page.click('#storyOpen');
  await page.waitForFunction(() => document.getElementById('storyLaster').style.display === 'none', null, { timeout: 30000 });
  return { ctx, page, errs, m, ledige };
}
const tilInfo = async page => { await page.click('.story-type [data-type="info"]'); await ventInfo(page); };
const fane = async (page, k) => { await page.click(`.story-info-faner [data-kort="${k}"]`); await ventInfo(page); };
// Info er «ferdig» når spinneren er borte og enten forhåndsvisningen ([data-story-info]), tomvisningen eller feilen står.
const ventInfo = page => page.waitForFunction(() => {
  if (document.getElementById('storyLaster').style.display !== 'none') return false;
  const tom = document.querySelector('.story-prev-tom'); if (tom && !tom.hidden && !/Henter/.test(tom.textContent)) return true;
  if (document.getElementById('storyFeil').style.display === 'flex') return true;
  try { return !!document.getElementById('storyFrame').contentDocument.querySelector('[data-story-info]'); } catch (_) { return false; }
}, null, { timeout: 20000 }).catch(() => null);
const src = page => page.evaluate(() => decodeURIComponent(document.getElementById('storyFrame').getAttribute('src') || ''));
const tomTekst = page => page.evaluate(() => { const t = document.querySelector('.story-prev-tom'); return t && !t.hidden ? t.innerText.replace(/\s+/g, ' ').trim() : null; });
const delAv = page => page.$eval('#storyKontroller .pk-actions button', b => b.disabled).catch(() => null);
const tittel = page => page.textContent('.st-tittel-tekst').catch(() => null);
const bilder = [];
const bilde = async (page, navn, tekst) => { const fil = `${OUT}/${navn}.png`;
  await page.evaluate(() => { const l = document.querySelector('.story-layout'); if (l) l.scrollTop = 0; }); await page.mouse.move(0, 0);   // toppen, ingen hover
  await page.screenshot({ path: fil }); bilder.push({ fil, tekst }); };

// ── 1. Hele flyten, 375 mørk ──
{
  const { ctx, page, errs, m, ledige } = await apne();
  // Ledige timer som før
  const type = await page.$$eval('.story-type .ovs-seg-btn', b => b.map(x => ({ t: x.textContent, på: x.getAttribute('aria-checked') })));
  sjekk(JSON.stringify(type) === JSON.stringify([{ t: 'Ledige timer', på: 'true' }, { t: 'Info', på: 'false' }]), 'øverst: «Ledige timer» (valgt) og «Info»', JSON.stringify(type));
  const modus = await page.$$eval('.story-modus .pk-seg', b => b.map(x => x.textContent));
  sjekk(modus.join('|') === 'Neste dager|Velg dager|Borte' && await page.isVisible('.story-modus') && !(await page.isVisible('.story-info-faner')), 'Ledige timer som før: «Neste dager», «Velg dager», «Borte» under, ingen Info-faner');
  sjekk(/dager=5/.test(ledige.at(-1) || '') && m.kall.length === 0, 'Ledige timer som før: forhåndsvisning med dager=5, ingen Info-kall', ledige.at(-1));
  // Info → Priser
  await tilInfo(page);
  const faner = await page.$$eval('.story-info-faner [role=tab]', b => b.map(x => x.textContent + (x.getAttribute('aria-selected') === 'true' ? '*' : '')));
  sjekk(faner.join('|') === 'Priser*|Tider|Betaling|Adresse' && !(await page.isVisible('.story-modus')), 'Info: fire faner, Priser valgt, Ledige timer-raden borte', faner.join('|'));
  sjekk((await src(page)).includes('/story/info/preview?kort=priser&nye=0&tillegg=0&side=1&lenke=av'), 'Priser: forhåndsvisning med kort=priser, nye=0, tillegg=0', await src(page));
  sjekk(m.kall.filter(k => k.startsWith('data')).length === 1, 'Info: /data hentes én gang', m.kall.join(' '));
  sjekk(await tittel(page) === 'Priser' && await delAv(page) === false, 'Priser: tittelen «Priser», Del på', await tittel(page));
  await page.screenshot({ path: `${OUT}/b-priser-375-mork.png` });
  // Nye priser
  await page.click('label:has(#stNye)'); await ventInfo(page);
  sjekk(await tittel(page) === 'Nye priser' && (await src(page)).includes('nye=1'), '«Nye priser» på: tittelen og nye=1', `${await tittel(page)} · ${await src(page)}`);
  await page.screenshot({ path: `${OUT}/c-nye-priser-375-mork.png` });
  // Vis tillegg → to bilder
  sjekk(await page.isVisible('#stTillegg') || await page.isVisible('label:has(#stTillegg)'), '«Vis tillegg» vises (barberen har tillegg)');
  await page.click('label:has(#stTillegg)'); await ventInfo(page);
  sjekk((await src(page)).includes('tillegg=1&side=1') && /Bilde 1 av 2/.test(await page.textContent('.st-sider')), '«Vis tillegg»: tillegg=1, «Bilde 1 av 2»', await src(page));
  await page.click('.st-side-neste'); await ventInfo(page);
  sjekk((await src(page)).includes('side=2') && /Bilde 2 av 2/.test(await page.textContent('.st-sider')) && await page.$eval('.st-side-neste', b => b.disabled), 'bla: bilde 2 av 2, «neste» av', await src(page));
  await page.screenshot({ path: `${OUT}/d-to-bilder-375-mork.png` });
  const [ned] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }).catch(() => null), page.click('#storyKontroller .pk-actions button')]);
  sjekk(ned && m.kall.some(k => /^render\?kort=priser&nye=1&tillegg=1&side=2/.test(k)), 'Last ned bilde 2: /render med side=2', m.kall.filter(k => k.startsWith('render')).join(' '));
  await page.click('.st-side-forrige'); await ventInfo(page);
  const [ned1] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }).catch(() => null), page.click('#storyKontroller .pk-actions button')]);
  sjekk(ned1 && m.kall.some(k => /^render\?kort=priser&nye=1&tillegg=1&side=1/.test(k)), 'Last ned bilde 1: /render med side=1 (begge kan lastes ned)');
  // Lenke: laster på nytt med lenke=
  await page.click('.story-lenke .pk-check >> nth=0'); await ventInfo(page);
  sjekk((await src(page)).includes('lenke=sticker'), 'lenkevalget: ny forhåndsvisning med lenke=sticker', await src(page));
  // Tider: varierende → tekst + lenke til Ledige timer
  await fane(page, 'tider');
  sjekk(await tomTekst(page) === 'Du har varierende tider. Bruk Ledige timer i stedet. Gå til Ledige timer' && !(await page.isVisible('#storyKontroller')),
    'Tider (varierende): rolig tekst + lenke, ingen kontroller', await tomTekst(page));
  await page.screenshot({ path: `${OUT}/e-tider-varierer-375-mork.png` });
  // Betaling: mangler → tekst + lenke
  await fane(page, 'betaling');
  sjekk(await tomTekst(page) === 'Legg inn betalingsmåte for å lage denne. Gå til betaling', 'Betaling (mangler): rolig tekst + lenke', await tomTekst(page));
  await page.screenshot({ path: `${OUT}/f-betaling-mangler-375-mork.png` });
  // Adresse: kan lages
  await fane(page, 'adresse');
  sjekk((await src(page)).includes('kort=adresse&lenke=sticker') && await tittel(page) === 'Her finner du oss', 'Adresse: forhåndsvisning, egen standardtittel', `${await src(page)} · ${await tittel(page)}`);
  await page.screenshot({ path: `${OUT}/g-adresse-375-mork.png` });
  // Tittel per kort: «Rediger tittel» på Adresse følger ikke med til Priser
  await page.click('.st-tittel-rad .kl-story'); await page.fill('#stTittel', 'Kom innom'); await page.keyboard.press('Enter'); await ventInfo(page);
  sjekk((await src(page)).includes('tittel=Kom innom'), 'Adresse: egen tittel i forespørselen', await src(page));
  await fane(page, 'priser');
  sjekk(await tittel(page) === 'Nye priser' && !(await src(page)).includes('tittel='), 'egen tittel per kort: Priser beholder «Nye priser»', await src(page));
  // Lenkene i tomvisningen: Tider → Ledige timer; Betaling → Tjenester-fanen
  await fane(page, 'tider'); await page.click('.story-prev-tom .retry-lenke'); await page.waitForTimeout(400);
  sjekk(await page.$eval('.story-type [data-type="ledige"]', b => b.getAttribute('aria-checked')) === 'true' && await page.isVisible('.story-modus'), '«Gå til Ledige timer»: Ledige timer valgt');
  await tilInfo(page); await fane(page, 'betaling'); await page.click('.story-prev-tom .retry-lenke'); await page.waitForTimeout(400);
  sjekk(!(await page.isVisible('#storyOverlay')) && await page.evaluate(() => document.getElementById('tjenester').classList.contains('active')), '«Gå til betaling»: Lag story lukkes, Tjenester & tider åpnes');
  sjekk(errs.length === 0, '1 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 2. Åpnet rett på Info → Priser med «Nye priser» (del 2: «Lag story» etter prisendring) ──
{
  const { ctx, page, errs, ledige } = await apne({ rett: { type: 'info', kort: 'priser', nye: true } });
  await ventInfo(page);
  sjekk(await page.$eval('.story-type [data-type="info"]', b => b.getAttribute('aria-checked')) === 'true' && await page.$eval('#stNye', i => i.checked)
    && await tittel(page) === 'Nye priser' && (await src(page)).includes('kort=priser&nye=1'), 'åpnet rett på Info → Priser, «Nye priser» på', await src(page));
  sjekk(ledige.length === 0, 'åpnet på Info: ingen Ledige timer-forhåndsvisning først', ledige.join(' '));
  await page.click('#storyX'); await page.click('#storyOpen');
  await page.waitForFunction(() => document.getElementById('storyLaster').style.display === 'none', null, { timeout: 30000 });
  sjekk(await page.$eval('.story-type [data-type="ledige"]', b => b.getAttribute('aria-checked')) === 'true' && /dager=5/.test(ledige.at(-1) || ''), 'neste åpning (vanlig inngang): Ledige timer som før', ledige.at(-1));
  await tilInfo(page);
  sjekk(!(await page.$eval('#stNye', i => i.checked)) && await tittel(page) === 'Priser', 'neste åpning: «Nye priser» er av igjen');
  sjekk(errs.length === 0, '2 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 3. Feil: /data 500 → «Prøv igjen»; /preview 500 → «Kunne ikke lage …» + «Prøv igjen»; 400 → backendens tekst ──
{
  const { ctx, page, errs, m } = await apne({ info: { feil: { data: 500 } } });
  await tilInfo(page);
  sjekk(await tomTekst(page) === 'Klarte ikke å hente Info. Prøv igjen', '/data feilet: «Klarte ikke å hente Info.» + «Prøv igjen»', await tomTekst(page));
  delete m.feil.data; await page.click('.story-prev-tom .retry-lenke'); await ventInfo(page);
  sjekk((await src(page)).includes('kort=priser'), '«Prøv igjen»: Info hentes og Priser vises', await src(page));
  m.feil.preview = 500; await fane(page, 'adresse');
  const ft = await page.evaluate(() => document.getElementById('storyFeil').innerText.replace(/\s+/g, ' ').trim());
  sjekk(ft === 'Kunne ikke lage forhåndsvisningen. Prøv igjen' && await delAv(page) === true, '/preview 500: feilen + «Prøv igjen», Del av', ft);
  await bilde(page, 'h-feil-375-mork', 'Feil fra backend + «Prøv igjen»');
  delete m.feil.preview; await page.click('#storyFeil .retry-lenke'); await ventInfo(page);
  sjekk(await page.evaluate(() => document.getElementById('storyFeil').style.display) !== 'flex' && await delAv(page) === false, '«Prøv igjen»: forhåndsvisningen kommer, Del på');
  m.feil.preview = 400; await fane(page, 'priser');
  sjekk(/Prislista er tom\./.test(await page.textContent('#storyFeil')), '400: backendens tekst vises', await page.textContent('#storyFeil'));
  sjekk(errs.length === 0, '3 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 4. Uten tillegg: ingen «Vis tillegg»; alt kan lages ──
{
  const { ctx, page, errs } = await apne({ info: { kort: { priser: { har_tillegg: false }, betaling: { kan_lages: true, grunn: undefined }, tider: { kan_lages: true, grunn: undefined } } } });
  await tilInfo(page);
  sjekk(!(await page.$('#stTillegg')) && await page.isVisible('label:has(#stNye)'), 'uten tillegg: bare «Nye priser»');
  sjekk(!(await page.isVisible('.st-sider')), 'ett bilde: ingen bla-knapper');
  await fane(page, 'tider'); sjekk((await src(page)).includes('kort=tider'), 'faste tider: Tider kan lages', await src(page));
  await fane(page, 'betaling'); sjekk((await src(page)).includes('kort=betaling'), 'med betalingsmåte: Betaling kan lages', await src(page));
  sjekk(errs.length === 0, '4 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 5. 320/375 × mørk/lys: fanene på én linje, ingen overflyt, bildene til arket; 1280 ──
for (const [bredde, tema] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light'], [1280, 'dark']]) {
  const T = `${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`, n = s => `${s}-${bredde}-${tema === 'light' ? 'lys' : 'mork'}`;
  const { ctx, page, errs } = await apne({ bredde, tema, hoyde: bredde === 1280 ? 900 : 1500 });   // høyt vindu: hele arket på bildet
  if (bredde !== 1280) await bilde(page, n('a-ledige'), `Ledige timer som før (${T})`);
  await tilInfo(page);
  const f = await page.$$eval('.story-info-faner [role=tab]', b => b.map(x => { const r = x.getBoundingClientRect(); return { top: Math.round(r.top), h: x.scrollWidth > x.clientWidth, høyre: Math.round(r.right) }; }));
  sjekk(new Set(f.map(x => x.top)).size === 1 && f.every(x => !x.h && x.høyre <= bredde), `${T}: de fire fanene på én linje, innenfor skjermen`, JSON.stringify(f));
  const t = await page.$$eval('.story-type .ovs-seg-btn', b => b.map(x => Math.round(x.getBoundingClientRect().top)));
  sjekk(new Set(t).size === 1, `${T}: «Ledige timer | Info» på én linje`);
  await page.click('label:has(#stNye)'); await ventInfo(page);
  if (bredde !== 1280) await bilde(page, n('b-priser-nye'), `Priser, «Nye priser» på (${T})`);
  await page.click('label:has(#stTillegg)'); await ventInfo(page); await page.click('.st-side-neste'); await ventInfo(page);
  if (bredde !== 1280) await bilde(page, n('c-to-bilder'), `To bilder: 2 av 2 (${T})`);
  for (const [k, navn] of [['tider', 'd-tider'], ['betaling', 'e-betaling'], ['adresse', 'f-adresse']]) { await fane(page, k); if (bredde !== 1280) await bilde(page, n(navn), `${{ tider: 'Tider: varierende', betaling: 'Betaling: mangler', adresse: 'Adresse' }[k]} (${T})`); }
  if (bredde === 1280) await bilde(page, n('pc-adresse'), 'PC 1280: Adresse');
  const sw = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.querySelector('.story-layout').scrollWidth));
  sjekk(sw <= bredde, `${T}: ingen horisontal overflyt`, sw);
  sjekk(errs.length === 0, `${T}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
// ── 6. WebKit (iPhone-motoren) 375 mørk: Info, Nye priser, to bilder, kort som ikke kan lages ──
{
  const { ctx, page, errs } = await apne({ motor: 'webkit' });
  await tilInfo(page);
  sjekk((await src(page)).includes('kort=priser'), 'WebKit: Info → Priser', await src(page));
  await page.click('label:has(#stNye)'); await ventInfo(page);
  sjekk(await tittel(page) === 'Nye priser', 'WebKit: «Nye priser» på');
  await page.click('label:has(#stTillegg)'); await ventInfo(page); await page.click('.st-side-neste'); await ventInfo(page);
  sjekk((await src(page)).includes('side=2'), 'WebKit: bilde 2 av 2', await src(page));
  await bilde(page, 'w-webkit-to-bilder-375-mork', 'WebKit 375: to bilder');
  await fane(page, 'tider');
  sjekk(/varierende tider/.test(await tomTekst(page) || ''), 'WebKit: Tider (varierende) — tekst + lenke', await tomTekst(page));
  const f = await page.$$eval('.story-info-faner [role=tab]', b => b.map(x => Math.round(x.getBoundingClientRect().top)));
  sjekk(new Set(f).size === 1, 'WebKit: fanene på én linje');
  sjekk(errs.length === 0, 'WebKit: ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
const ark = await lagArk(br, { tittel: 'Lag story — Ledige timer og Info (320/375, mørk/lys)', bilder, ut: `${OUT}/ARK-lag-story.png`, kolonner: 6,
  merknad: 'TESTDATA. Forhåndsvisningene i Info er en antatt testmal (backend-kontrakten fantes ikke) — dashbordets deler er de ekte.' });
console.log('ark: ' + ark);
await br.close(); if (wk) await wk.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

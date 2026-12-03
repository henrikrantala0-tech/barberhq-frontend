// tools/render/story-stress.mjs — stresstest av «Lag story» (Vekst → Del → Ledige timer) med BACKENDENS EGEN mal.
//
//   node tools/render/story-stress.mjs            → .render-ut/story-stress/ (TESTDATA-*-story.png = genererte storyer)
//
// Dashbordet lastes lokalt; ALLE API-kall mockes (fixtures/dinside-v2.mjs + fixtures/story.mjs, som lager /preview og /render
// med src/lib/ledigeTimerStory.js og fyll.cjs fra backend-repoet på testdata). Ingen request når trybarberhq.com (vakta feiler).
// iPhone-profil (iPhone 13, Chromium) der det gjelder. Tider skrives ut (åpne → forhåndsvisning, trykk → ferdig bilde).
//
// Dekker: vanlig / 0 ledige / alle stengt / 1 time / mange tider (7 dager) / lange navn / æøå / lys og mørk / fontene /
// /data, /preview og /render som feiler eller er trege / nedlasting (PC) og deling (iPhone, delingsarket stubbet).
//
// KJENT = feil i MALEN eller fit-scriptet (backend eier dem, backend-økta jobber med malen). De skrives ut, men gjør ikke vakta
// rød — en endring i malen skal rapporteres, ikke rettes her. Blir en KJENT-linje borte, er feilen rettet i backend.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium, devices } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { storyHtml, STORY_MAL_REF } from './fixtures/story.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/story-stress');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html`;
const br = await chromium.launch();
const IPHONE = (({ defaultBrowserType, ...d }) => ({ ...d, viewport: { width: 375, height: 812 } }))(devices['iPhone 13']);
let feil = 0, kjent = 0, prodLekk = 0;
const sjekk = (c, t, d = '') => { console.log((c ? '  ok    ' : '  FEIL  ') + t + (c || !d ? '' : '  ' + String(d).slice(0, 400))); if (!c) feil++; };
const KJENT = (c, t, d = '') => { if (c) { console.log('  KJENT ' + t + (d ? '  ' + String(d).slice(0, 200) : '')); kjent++; } };
const TEKST = { fullt: 'Fullt de neste dagene. Det er ingen ledige tider å lage story av.', stengt: 'Du har stengt alle de neste dagene.', feil: 'Kunne ikke lage forhåndsvisningen. Lukk og prøv igjen om litt.' };

// Åpner editoren. kontekst: 'iphone' (Chromium, iPhone-UA, 375 px) | 'desktop'. del: true = delingsarket finnes (iOS).
async function apne({ mock = {}, kontekst = 'iphone', del = false, tema = 'dark' } = {}) {
  const ctx = await br.newContext(kontekst === 'desktop' ? { viewport: { width: 1280, height: 900 }, acceptDownloads: true } : { ...IPHONE, acceptDownloads: true });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  if (del) await ctx.addInitScript(() => {   // iOS-delingsarket: registrerer kallet og om trykket fortsatt var aktivt (iOS krever det)
    window.__delt = []; navigator.canShare = () => true;
    navigator.share = d => { window.__delt.push({ aktiv: navigator.userActivation ? navigator.userActivation.isActive : null, filer: (d.files || []).map(f => ({ navn: f.name, type: f.type, str: f.size })) }); return Promise.resolve(); };
  });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('response', async r => { if (/trybarberhq\.com/.test(r.url()) && await r.serverAddr().catch(() => null)) prodLekk++; });
  const s = { render: { startet: 0 }, png: null, toasts: [] };
  page.on('request', r => { if (/\/story\/ledige-timer\/render/.test(r.url())) s.render.startet++; });
  const m = await installerDinSideMock(page, { story: mock });
  await page.exposeFunction('__toast', t => s.toasts.push(t));
  await page.addInitScript(() => { new MutationObserver(ms => ms.forEach(x => x.addedNodes.forEach(n => { if (n.classList && n.classList.contains('pk-toast')) window.__toast(n.textContent); }))).observe(document, { childList: true, subtree: true }); });
  await page.goto(URL0 + '#vekst', { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
  await page.evaluate(() => switchPanel('vekst')); await page.waitForTimeout(150);
  const t0 = Date.now(); await page.click('#storyOpen');
  s.utfall = await page.waitForFunction(() => {
    const f = document.getElementById('storyFeil'); if (f && getComputedStyle(f).display !== 'none') return 'feil';
    try { if (typeof document.getElementById('storyFrame').contentWindow.__shownDays === 'number' && document.getElementById('storyLaster').style.display === 'none') return 'ok'; } catch (_) {}
    return false;
  }, null, { timeout: 60000, polling: 50 }).then(h => h.jsonValue()).catch(() => 'tidsavbrudd');
  s.tPreview = Date.now() - t0;
  s.feilTekst = await page.$eval('#storyFeil', e => getComputedStyle(e).display !== 'none' ? e.textContent : '');
  return { ctx, page, m, s, errs };
}
const knapp = page => page.locator('#storyKontroller .pk-actions button');
// Leser forhåndsvisningen med BEGGE malene: ny (backend 8dce427: .rad, tidene .t som tekst, «flere») og gammel (.day, .chip, «+N til»).
const iframe = page => page.evaluate(() => { const d = document.getElementById('storyFrame').contentDocument, n = d.querySelector('.name'), w = d.defaultView;
  const ny = !!d.querySelector('#days .rad'), rader = ny ? [...d.querySelectorAll('#days .rad')] : [...d.querySelectorAll('.day:not(.hidden)')];
  return { mal: ny ? 'ny' : 'gammel', dager: typeof w.__shownDays === 'number' ? w.__shownDays : rader.length, flere: [...d.querySelectorAll(ny ? '#days .rad .flere' : '.day:not(.hidden) .flere')].map(e => e.textContent),
    tider: rader.map(r => [...r.querySelectorAll(ny ? '.t' : '.chip,.win')].map(e => e.textContent)), bokser: d.querySelectorAll('.chip').length,
    navn: n.textContent, navnBredde: n.scrollWidth, navnPlass: n.clientWidth, navnFont: getComputedStyle(n).fontFamily, navnFarge: getComputedStyle(n).color }; });
function pngOk(buf) { return !!buf && buf.length > 10000 && buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(16) === 2160 && buf.readUInt32BE(20) === 3840; }
async function lastNed(page, s, navn) {   // PC: «Last ned» → nedlasting
  const t1 = Date.now(), dl = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  await knapp(page).click(); const d = await dl; s.tBilde = Date.now() - t1;
  if (d) { const fp = path.join(OUT, `TESTDATA-${navn}-story.png`); await d.saveAs(fp); s.png = fs.readFileSync(fp); }
  return d;
}
// Editoren ruller inni seg selv (.story-layout): rull helt ned så knappen og statuslinja kommer med på skjermbildet
const rullNed = p => p.evaluate(() => { const l = document.querySelector('.story-layout'); if (l) l.scrollTop = l.scrollHeight; }).catch(() => {});
// Ny mal (8dce427): document.fonts.load(getComputedStyle(.title).font) får tom streng (Chromium gir tom font-shorthand med
// font-feature-settings) → avvist løfte som ikke fanges, i forhåndsvisningens iframe. Malens feil → KJENT én gang, ikke rød.
const MAL_FONTFEIL = "Could not resolve '' as a font."; let malFontfeil = 0;
const ekteFeil = errs => errs.filter(e => { if (e === MAL_FONTFEIL) { malFontfeil++; return false; } return true; });
async function slutt(o, navn) { o.errs = ekteFeil(o.errs); if (navn) { await rullNed(o.page); } if (navn) await o.page.screenshot({ path: path.join(OUT, `TESTDATA-${navn}-editor.png`) }); sjekk(!o.errs.length && o.m.prod === 0, `${navn || ''}: ingen JS-feil, ingenting uventet stoppet`, o.errs.concat(o.m.stoppet).join(' | ')); await o.ctx.close(); }

console.log('\nInnhold og utseende (PC, nedlasting = /render med backendens mal)');
const LANGT = 'Frisørsalongen Østre Æblegård & Søstrene Åsheim Barbershop';
for (const [navn, mock, valg] of [
  ['vanlig-mork', {}, {}],
  ['vanlig-lys-fraunces-sticker', { color_mode: 'lys', font: 'fraunces' }, { lenke: 'Book her' }],
  ['bebas-7-bio', { font: 'bebas' }, { dager: 7, lenke: 'lenken i bio' }],
  ['en-time', { scenario: 'en' }, {}],
  ['mange-7', { scenario: 'mange' }, { dager: 7 }],
  ['langt-navn', { navn: LANGT }, {}],
  ['aeoeaa-fraunces', { navn: 'Øyvind Ås · Ærlig klipp på Ål', font: 'fraunces', color_mode: 'lys' }, {}],
  ['data-500', { feil: { data: 500 } }, {}],
]) {
  const o = await apne({ mock, kontekst: 'desktop', tema: mock.color_mode === 'lys' ? 'light' : 'dark' });
  sjekk(o.s.utfall === 'ok' && o.s.tPreview < 5000, `${navn}: forhåndsvisning klar (${o.s.tPreview} ms)`, o.s.utfall + ' ' + o.s.feilTekst);
  if (o.s.utfall === 'ok') {
    if (valg.dager) { await o.page.click(`#storyKontroller .pk-seg:text-is("${valg.dager}")`); await o.page.waitForTimeout(250); }
    if (valg.lenke) { await o.page.click(`#storyKontroller .pk-check:has-text("${valg.lenke}") input`); await o.page.waitForTimeout(250); }
    const f = await iframe(o.page);
    if (mock.navn) sjekk(f.navn === mock.navn, `${navn}: navnet står som skrevet (æøå)`, f.navn);
    const d = await lastNed(o.page, o.s, navn);
    sjekk(!!d && pngOk(o.s.png), `${navn}: «Last ned» → ferdig PNG 2160×3840 (${o.s.tBilde} ms)`, `${!!d} ${o.s.png && o.s.png.length}`);
  }
  await slutt(o, navn);
}

// ── Utseendet til den NYE malen (backend 8dce427): tidsrom som tekst (ingen bokser), høyst 3 tider per dag, «flere» uten tall ──
console.log('\nNytt utseende (ny mal: én linje per dag)');
for (const [navn, mock, valg] of [['mange-7-sticker', { scenario: 'mange' }, { dager: 7, lenke: 'Book her' }], ['vanlig-5', {}, {}]]) {
  const o = await apne({ mock, kontekst: 'desktop' });
  if (valg.dager) { await o.page.click(`#storyKontroller .pk-seg:text-is("${valg.dager}")`); await o.page.waitForTimeout(250); }
  if (valg.lenke) { await o.page.click(`#storyKontroller .pk-check:has-text("${valg.lenke}") input`); await o.page.waitForTimeout(250); }
  const f = await iframe(o.page);
  if (f.mal !== 'ny') { console.log(`  —     ${navn}: gammel mal (${STORY_MAL_REF || 'origin/main'}) — sjekkene for nytt utseende hoppes over`); await slutt(o, null); continue; }
  const tre = f.tider.every(t => t.length <= 3), flere = f.flere.every(t => t === 'flere'), ingenBoks = f.bokser === 0;
  const tidsromSomTekst = navn !== 'vanlig-5' || f.tider.flat().some(t => /^\d\d:\d\d–\d\d:\d\d$/.test(t));
  sjekk(tre && flere && ingenBoks && tidsromSomTekst && f.dager === (valg.dager || 5),
    `${navn}: ${f.dager} dager, høyst 3 tider per dag (${f.tider.map(t => t.length).join('/')}), «flere» uten tall (${f.flere.length}×), ingen bokser, tidsrom som tekst`, JSON.stringify(f).slice(0, 300));
  // «X av Y dager fikk plass» er FJERNET (03.12.2026): den nye malen tegner alltid alle valgte dager. Teksten skal ikke finnes
  // noe sted i editoren — heller ikke etter en simulert melding fra iframen om færre dager enn valgt.
  const xavy = () => o.page.evaluate(() => [...document.querySelectorAll('#storyKontroller, #storyKontroller *')].filter(e => e.children.length === 0 && /dager fikk plass/.test(e.textContent)).map(e => e.textContent).join(' | '));
  const forValg = await xavy();
  const ramme = o.page.frames().find(x => /story\/ledige-timer\/preview/.test(x.url()));   // fra iframen
  if (ramme) await ramme.evaluate(n => window.parent.postMessage({ type: 'ledige-timer-story', shownDays: n - 1, totalDays: 7 }, '*'), valg.dager || 5);
  await o.page.waitForTimeout(200); const kutt = await xavy();
  sjekk(forValg === '' && kutt === '', `${navn}: ingen «X av Y» med ${valg.dager || 5} av 7 dager valgt, heller ikke etter en melding om færre`, JSON.stringify({ forValg, kutt }));
  const d = await lastNed(o.page, o.s, `ny-mal-${navn}`);
  sjekk(!!d && pngOk(o.s.png), `${navn}: «Last ned» → PNG 2160×3840 med den nye malen (${o.s.tBilde} ms)`);
  await slutt(o, `ny-mal-${navn}`);
}

console.log('\nTomt, feil og tregt (iPhone)');
for (const [navn, mock, tekst] of [['null-ledige', { scenario: 'null' }, TEKST.fullt], ['alle-stengt', { scenario: 'stengt' }, TEKST.stengt],
  ['preview-500', { feil: { preview: 500 } }, TEKST.feil], ['preview-nett', { feil: { preview: 'nett' } }, TEKST.feil]]) {
  const o = await apne({ mock });
  sjekk(o.s.utfall === 'feil' && o.s.feilTekst === tekst, `${navn}: «${tekst}»`, o.s.utfall + ' «' + o.s.feilTekst + '»');
  await slutt(o, navn);
}
{ const o = await apne({ mock: { forsinkelse: { preview: 20000 } } });
  sjekk(o.s.utfall === 'feil' && o.s.feilTekst === TEKST.feil && o.s.tPreview < 17000, `preview-treg-20s: gir opp etter ~15 s (${o.s.tPreview} ms) med feilmeldingen`, o.s.utfall);
  await slutt(o, 'preview-treg-20s'); }

console.log('\nDeling på iPhone (delingsarket stubbet)');
{ const o = await apne({ del: true });
  // Trykker til delingsarket kommer (maks 20 s) — ferdig bilde = første vellykkede deling
  const t1 = Date.now(); let trykk = 0;
  while (Date.now() - t1 < 20000 && !(await o.page.evaluate(() => window.__delt.length))) { if (await knapp(o.page).isEnabled()) { trykk++; await knapp(o.page).click(); } await o.page.waitForTimeout(150); }
  const delt = await o.page.evaluate(() => window.__delt);
  sjekk(delt.length === 1 && delt[0].aktiv === true && delt[0].filer[0].type === 'image/png' && delt[0].filer[0].str > 10000, `iPhone: «Del» åpner delingsarket med PNG-en i selve trykket (${Date.now() - t1} ms, ${trykk} trykk)`, JSON.stringify(delt));
  await slutt(o, 'iphone-del'); }

// ══ EDITOR (03.12.2026): knappene i feiltilstand, «Klargjør bildet …», første trykk, renderinger, avbryt ══ EDITOR-START
console.log('\nEditor: dagvelgeren 5, 6, 7 med 5 som standard (iPhone, 375)');
const dagvelger = page => page.evaluate(() => { const r = document.querySelector('#storyKontroller .story-dager-row'); let vist = null;
  try { const w = document.getElementById('storyFrame').contentWindow; vist = typeof w.__shownDays === 'number' ? w.__shownDays : w.document.querySelectorAll('.day:not(.hidden)').length; } catch (_) {}
  return { velger: !!r, knapper: r ? [...r.querySelectorAll('.pk-seg')].map(b => b.textContent) : [], valgt: r ? (r.querySelector('.pk-seg.on') || {}).textContent : null, vist }; });
for (const [navn, mock, forventet] of [
  ['7 åpne dager', {}, { velger: true, knapper: ['5', '6', '7'], valgt: '5', vist: 5 }],
  ['/data feiler (reserve: 7)', { feil: { data: 500 } }, { velger: true, knapper: ['5', '6', '7'], valgt: '5', vist: 5 }],
  ['4 åpne dager (færre enn 5)', { scenario: 'fire' }, { velger: false, knapper: [], valgt: null, vist: 4 }],
]) {
  const o = await apne({ mock }); const d = await dagvelger(o.page);
  sjekk(JSON.stringify(d) === JSON.stringify(forventet), `${navn}: ${d.velger ? 'knappene ' + d.knapper.join(', ') + ', ' + d.valgt + ' valgt' : 'ingen dagvelger'}, storyen viser ${d.vist} dager`, JSON.stringify(d));
  if (navn.startsWith('4')) { const dl = await lastNed(o.page, o.s, 'fire-dager');
    const render = (o.m.story ? o.m.story.kall : []).filter(k => /\/render\?/.test(k.sti)).map(k => k.sti);
    sjekk(!!dl && pngOk(o.s.png) && render.length && render.every(x => /dager=4(&|$)/.test(x)), '4 åpne dager: bildet lages med de 4 dagene (/render?dager=4)', JSON.stringify(render)); }
  if (navn.startsWith('7')) { await rullNed(o.page); await o.page.screenshot({ path: path.join(OUT, 'TESTDATA-editor-dagvelger-375.png') }); }
  await slutt(o, navn.startsWith('7') ? 'editor-dagvelger' : null);
}

console.log('\nEditor: deaktivert ved feil og mens forhåndsvisningen lastes (iPhone, 375)');
const kontroller = page => page.evaluate(() => { const k = document.getElementById('storyKontroller'), b = k.querySelector('.pk-actions button');
  return { seg: [...k.querySelectorAll('.pk-seg')].map(x => x.disabled), check: [...k.querySelectorAll('.pk-check input')].map(x => x.disabled),
    checkDempet: [...k.querySelectorAll('.pk-check')].every(x => parseFloat(getComputedStyle(x).opacity) < 0.6), knapp: b && { tekst: b.textContent, av: b.disabled } }; });
for (const [navn, mock] of [['null-ledige', { scenario: 'null' }], ['alle-stengt', { scenario: 'stengt' }], ['preview-500', { feil: { preview: 500 } }]]) {
  const o = await apne({ mock, del: true }); const k = await kontroller(o.page);
  sjekk(o.s.utfall === 'feil' && k.seg.length && k.seg.every(Boolean) && k.check.length === 2 && k.check.every(Boolean) && k.checkDempet && k.knapp.av,
    `${navn}: dagvelgeren, lenkevalget og ${k.knapp && k.knapp.tekst} er deaktivert, meldingen står`, JSON.stringify(k));
  await o.page.click('#storyKontroller .pk-actions button', { force: true }).catch(() => {}); await o.page.waitForTimeout(300);
  sjekk(o.s.render.startet === 0 && !o.s.toasts.length, `${navn}: trykk gir ingenting (ingen /render, ingen melding)`, JSON.stringify({ r: o.s.render.startet, t: o.s.toasts }));
  await slutt(o, `editor-feil-${navn}-375`);
}
{ const ctx0 = { mock: { forsinkelse: { preview: 2500 } }, del: true };
  const ctx = await br.newContext(IPHONE); const page = await ctx.newPage();
  await ctx.addInitScript(() => { navigator.canShare = () => true; navigator.share = () => Promise.resolve(); });
  await installerDinSideMock(page, { story: ctx0.mock });
  await page.goto(URL0 + '#vekst', { waitUntil: 'networkidle' }); await page.evaluate(() => switchPanel('vekst')); await page.click('#storyOpen'); await page.waitForTimeout(1200);
  const k = await kontroller(page);
  sjekk(k.seg.every(Boolean) && k.check.every(Boolean) && k.knapp.av && k.knapp.tekst === 'Klargjør bildet …', 'mens forhåndsvisningen lastes: valgene deaktivert, knappen «Klargjør bildet …» og inaktiv', JSON.stringify(k));
  await rullNed(page); await page.screenshot({ path: path.join(OUT, 'TESTDATA-editor-laster-375.png') }); await ctx.close(); }

console.log('\nEditor: «Del» på iPhone virker på første trykk (render 1,5 s)');
{ const o = await apne({ mock: { forsinkelse: { render: 1500 } }, del: true });
  const k0 = await kontroller(o.page);
  sjekk(k0.knapp.av && k0.knapp.tekst === 'Klargjør bildet …', 'rett etter forhåndsvisningen: «Klargjør bildet …», inaktiv', JSON.stringify(k0.knapp));
  await rullNed(o.page); await o.page.screenshot({ path: path.join(OUT, 'TESTDATA-editor-klargjor-375.png') });
  const t0 = Date.now();
  await o.page.waitForFunction(() => { const b = document.querySelector('#storyKontroller .pk-actions button'); return !b.disabled && b.textContent === 'Del'; }, null, { timeout: 20000 }).catch(() => {});
  const tKlar = Date.now() - t0;
  await knapp(o.page).click(); await o.page.waitForTimeout(200);
  const delt = await o.page.evaluate(() => window.__delt);
  sjekk(delt.length === 1 && delt[0].aktiv === true, `første trykk på «Del» åpner delingsarket (bildet klart ${tKlar} ms etter forhåndsvisningen)`, JSON.stringify(delt));
  sjekk(!o.s.toasts.some(t => /trykk igjen/.test(t)), 'aldri «Klargjør bildet – trykk igjen»', o.s.toasts.join(' | '));
  await rullNed(o.page); await o.page.screenshot({ path: path.join(OUT, 'TESTDATA-editor-klar-375.png') });
  await slutt(o, 'editor-del-forste-trykk'); }

console.log('\nEditor: unødvendige renderinger (iPhone, render 1,5 s, brukeren blar raskt: 5 → 6 → 7 → Book her → bio)');
{ const o = await apne({ mock: { forsinkelse: { render: 1500 } }, del: true });
  for (const v of ['5', '6', '7']) { await o.page.click(`#storyKontroller .pk-seg:text-is("${v}")`); await o.page.waitForTimeout(250); }
  await o.page.click('#storyKontroller .pk-check:has-text("Book her") input'); await o.page.waitForTimeout(250);
  await o.page.click('#storyKontroller .pk-check:has-text("lenken i bio") input');
  const k = await kontroller(o.page);
  sjekk(k.knapp.av && k.knapp.tekst === 'Klargjør bildet …', 'etter et nytt valg: «Klargjør bildet …» igjen (bildet for forrige valg er utdatert)', JSON.stringify(k.knapp));
  await o.page.waitForFunction(() => { const b = document.querySelector('#storyKontroller .pk-actions button'); return !b.disabled && b.textContent === 'Del'; }, null, { timeout: 20000 }).catch(() => {});
  await knapp(o.page).click(); await o.page.waitForTimeout(300);
  const delt = await o.page.evaluate(() => window.__delt.length);
  sjekk(o.s.render.startet <= 2 && delt === 1, `${o.s.render.startet} /render-kall (før: 3) — det første avbrytes når valget endres; ett trykk deler`, JSON.stringify({ r: o.s.render.startet, delt }));
  await slutt(o, 'editor-renderinger'); }

console.log('\nEditor: treg /render — «Laster ned …» kan avbrytes eller lukkes (375, nedlasting)');
{ const o = await apne({ mock: { forsinkelse: { render: 30000 } } });   // iPhone uten fildeling → «Last ned»
  let nedlastet = 0; o.page.on('download', () => nedlastet++);
  await knapp(o.page).click(); await o.page.waitForTimeout(300);
  const under = await o.page.evaluate(() => { const b = document.querySelector('#storyKontroller .pk-actions button'), st = [...document.querySelectorAll('#storyKontroller .story-status[role=status]')].find(x => !x.hidden);
    return { tekst: b.textContent, av: b.disabled, status: st && st.textContent }; });
  sjekk(under.tekst === 'Avbryt' && !under.av && under.status === 'Laster ned …', 'mens bildet hentes: «Laster ned …» og en aktiv «Avbryt» (ikke låst i 45 s)', JSON.stringify(under));
  await rullNed(o.page); await o.page.screenshot({ path: path.join(OUT, 'TESTDATA-editor-laster-ned-375.png') });
  const t1 = Date.now(); await knapp(o.page).click(); await o.page.waitForTimeout(400);
  const etter = await o.page.evaluate(() => { const b = document.querySelector('#storyKontroller .pk-actions button'); return { tekst: b.textContent, av: b.disabled, status: [...document.querySelectorAll('#storyKontroller .story-status[role=status]')].some(x => !x.hidden && x.textContent) }; });
  sjekk(etter.tekst === 'Last ned' && !etter.av && !etter.status && !o.s.toasts.length, `«Avbryt»: tilbake til «Last ned» med en gang (${Date.now() - t1} ms), ingen feilmelding`, JSON.stringify({ etter, t: o.s.toasts }));
  await knapp(o.page).click(); await o.page.waitForTimeout(300);
  await o.page.click('#storyX'); await o.page.waitForTimeout(1500);
  const lukket = await o.page.evaluate(() => !document.getElementById('storyOverlay').classList.contains('vis'));
  sjekk(lukket && nedlastet === 0 && !o.s.toasts.length, '× mens «Laster ned …»: editoren lukkes, ingen nedlasting eller melding etterpå', JSON.stringify({ lukket, nedlastet, t: o.s.toasts }));
  await o.page.click('#storyOpen'); await o.page.waitForFunction(() => { const b = document.querySelector('#storyKontroller .pk-actions button'); return b && !b.disabled; }, null, { timeout: 10000 }).catch(() => {});
  sjekk(await o.page.evaluate(() => document.querySelector('#storyKontroller .pk-actions button').textContent) === 'Last ned', 'åpnet igjen: «Last ned» klar');
  await slutt(o, 'editor-avbryt'); }
// ══ EDITOR-SLUTT

// ── Kjente feil i MALEN (backend) — skrives ut, gjør ikke vakta rød ──
console.log('\nKjent i malen (backend)');
{ const o = await apne({ mock: { navn: 'Hårfrisørsalongenpåøstbyen' }, kontekst: 'desktop' }); const f = await iframe(o.page);
  KJENT(f.navnBredde > f.navnPlass + 1, 'langt navn i ett ord (standardfonten) går ut av bildet — ordbrytes/krympes ikke', `${f.navnBredde} px på ${f.navnPlass} px`);
  await lastNed(o.page, o.s, 'ett-ord-navn'); await slutt(o, 'ett-ord-navn'); }
for (const font of ['oswald', 'josefin', 'jost']) { const o = await apne({ mock: { font }, kontekst: 'desktop' }); const f = await iframe(o.page);
  KJENT(/Jakarta/.test(f.navnFont), `v2-fonten «${font}» blir Plus Jakarta på storyen (storyen kjenner bare fraunces/inter/grotesk/jakarta/bebas)`, f.navnFont);
  await slutt(o, 'kjent'); }
{ const o = await apne({ mock: { palette: 'klassisk', aksent: 'roed' }, kontekst: 'desktop' }); const f = await iframe(o.page);
  KJENT(f.navnFarge === 'rgb(0, 113, 227)', 'v2-aksenten følger ikke med: storyen leser barbers.palette (v1), ikke barbers.aksent — rød/gull i Din side blir blå her', f.navnFarge);
  await slutt(o, 'kjent'); }
{ // Fit-scriptet: row-gap fra forrige tegning («uten lenke») står igjen under neste tilpasning → forhåndsvisningen kutter flere tider enn bildet
  const p = await br.newPage({ viewport: { width: 1080, height: 1920 } });
  const maal = async (html, bytt) => { await p.setContent(html, { waitUntil: 'networkidle' }); await p.waitForFunction(() => typeof window.__shownDays === 'number');
    for (const x of bytt) { await p.evaluate(x => window.postMessage({ type: 'ledige-timer-set', ...x }, '*'), x); await p.waitForTimeout(300); }
    // Teksten i radene, slik de står (begge malene): ny = .rad, gammel = synlige .day
    return p.evaluate(() => [...document.querySelectorAll('#days .rad, .day:not(.hidden)')].map(r => r.textContent.replace(/\s+/g, ' ').trim()).join(' | ')); };
  const bakt = await maal((await storyHtml({ scenario: 'mange' }, { dager: 7, lenke: 'sticker' })).html, []);
  const via = await maal((await storyHtml({ scenario: 'mange' }, { dager: 5, lenke: 'av' })).html, [{ dager: 7, lenke: 'av' }, { dager: 7, lenke: 'sticker' }]);
  KJENT(bakt !== via, 'forhåndsvisningen ≠ bildet etter «7 dager uten lenke → Book her ↓» (gammel mal: row-gap fra forrige tegning nullstilles ikke før tilpasningen)', `bildet «${bakt.slice(0, 80)}» · forhåndsvisningen «${via.slice(0, 80)}»`);
  await p.close(); }
KJENT(malFontfeil > 0, `forhåndsvisningen kaster «${MAL_FONTFEIL}» (${malFontfeil}×): document.fonts.load(getComputedStyle(.title).font) får tom streng — avvist løfte som ikke fanges (ny mal)`);

await br.close(); server.close();
sjekk(prodLekk === 0, `ingen svar fra trybarberhq.com (${prodLekk})`);
console.log(`\n${feil ? feil + ' FEIL' : 'alt ok'}${kjent ? ` · ${kjent} kjent i malen (backend)` : ''} — bilder i ${OUT}`);
process.exit(feil ? 1 : 0);

// tools/render/fixtures/story.mjs — mock av «Lag story» (ledige timer): GET /api/dashboard/story/ledige-timer/{data,preview,render}
// + POST /api/dashboard/ledige/laget. Svarene lages med BACKENDENS EGNE funksjoner (src/lib/ledigeTimerStory.js: byggDagliste,
// velgAapneDager, fillLedigeTimerStory, …; fyll.cjs: buildPalette) på testdata — samme mal, CSS og fit-script som prod, ingen DB.
// /render gjør som backendens renderHtmlToPng (src/lib/plakatRender.js): setContent(networkidle) → fonts.ready → skjermbilde
// 1080×1920 ×2, i en egen kontekst i samme nettleser.
//
//   const s = await installerStoryMock(page, { scenario:'vanlig', navn, font, palette, color_mode, custom_accent, feil, forsinkelse })
//   s.kall        [{ sti, ms }] — hvert story-kall og hvor lang tid mocken brukte
//   s.renderMs    tid per PNG-render (bare selve rendringen)
//
// Scenarioer (dager regnes fra i dag, Europe/Oslo; søndager stengt):
//   vanlig  blandet: vinduer, enkelttider, en full dag     · null   alle åpne dager fullbooket (→ 409 ingen_ledige_tider)
//   stengt  ingen åpne dager (apne_dager 0)                  · en     én eneste ledig time i hele vinduet
//   fire    nøyaktig 4 åpne dager (under dagvelgerens minste valg, 5)
//   mange   mange spredte enkelttider hver dag (→ «+N til»)  · hele   hele dagen ledig hver dag
// feil: { data|preview|render: status | 'nett' }  ·  forsinkelse: { data|preview|render: ms }
// Registreres ETTER installerDinSideMock → vinner for disse stiene.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import os from 'node:os';

// STORY_BACKEND=<sti til backend-mappa> (nivået med src/) bruker en annen backend-kopi, f.eks. et arbeidstre som C:/Users/henri/Desktop/bq-borte/barberhq-backend
// sammen med STORY_MAL_REF=arbeidstreet (ucommittet backend som ennå ikke er på main).
const BACKEND = process.env.STORY_BACKEND ? path.resolve(process.env.STORY_BACKEND) : path.resolve(import.meta.dirname, '../../../../barberhq-backend/barberhq-backend');
// Malen hentes fra backendens main (det som går i prod) via git show — IKKE fra arbeidstreet, der backend-økta kan ha et
// halvferdig malforslag (03.12.2026: ucommittet omskriving av ledigeTimerStory.js brøt fixturen). origin/main først, så main,
// så HEAD; finnes ingen av dem, arbeidstreet. Malen lastes fra en midlertidig fil; dens require() (den nye malen henter
// ./v2-css.cjs) pekes mot backend-mappa, så avhengighetene finnes.
// STORY_MAL_REF=<ref> overstyrer: en backend-gren som skal prøves mot frontend, eller «arbeidstreet» for et ucommittet
// malforslag (som 03.12.2026: forslag 1 A før backend deployer).
function malKilde() {
  const rel = 'barberhq-backend/src/lib/ledigeTimerStory.js', rot = path.resolve(BACKEND, '..');
  if (process.env.STORY_MAL_REF === 'arbeidstreet') return { ref: 'arbeidstreet', kode: fs.readFileSync(path.join(BACKEND, 'src/lib/ledigeTimerStory.js'), 'utf8') };
  for (const ref of [process.env.STORY_MAL_REF, 'origin/main', 'main', 'HEAD'].filter(Boolean)) {
    try { return { ref, kode: execSync(`git show ${ref}:${rel}`, { cwd: rot, encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] }) }; } catch (_) {}
  }
  return { ref: 'arbeidstreet', kode: fs.readFileSync(path.join(BACKEND, 'src/lib/ledigeTimerStory.js'), 'utf8') };
}
export let STORY_MAL_REF = null;   // hvilken ref malen ble hentet fra (vaktene skriver den ut)
let _lib = null;
async function lib() {
  if (_lib) return _lib;
  const { ref, kode } = malKilde(); STORY_MAL_REF = ref;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bhq-story-mal-')), fil = path.join(dir, 'ledigeTimerStory.mjs');
  // Relative ESM-importer i malen (f.eks. ./emoji.js fra 14.12.2026) hentes fra SAMME ref og legges ved siden av, så malen og
  // hjelpefilene alltid er fra samme versjon. (require() av .cjs-filer pekes mot backend-mappa under.)
  for (const [, rel] of kode.matchAll(/from '\.\/([\w-]+\.js)'/g)) {
    const sti = 'barberhq-backend/src/lib/' + rel, rot = path.resolve(BACKEND, '..');
    const innhold = ref === 'arbeidstreet' ? fs.readFileSync(path.join(BACKEND, 'src/lib', rel), 'utf8')
      : execSync(`git show ${ref}:${sti}`, { cwd: rot, encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] });
    fs.writeFileSync(path.join(dir, rel), innhold);
  }
  fs.writeFileSync(fil, kode.split('createRequire(import.meta.url)').join('createRequire(' + JSON.stringify(pathToFileURL(path.join(BACKEND, 'src/lib/ledigeTimerStory.js')).href) + ')'));
  const story = await import(pathToFileURL(fil).href);
  // buildPalette bor i src/lib/palett.cjs fra backend f1281b7 (15.12.2026, v1 fjernet); eldre backend: fyll.cjs.
  const palettFil = fs.existsSync(path.join(BACKEND, 'src/lib/palett.cjs')) ? path.join(BACKEND, 'src/lib/palett.cjs') : path.join(BACKEND, 'fyll.cjs');
  const { buildPalette } = createRequire(import.meta.url)(palettFil);
  // = bygg.js fontOpts() (v1-grenen, den storyen bruker): TTF som base64
  const fonts = {};
  for (const [k, f] of [['fraunces', 'Fraunces.ttf'], ['inter', 'Inter.ttf'], ['grotesk', 'SpaceGrotesk.ttf'], ['jakarta', 'PlusJakartaSans.ttf'], ['bebas', 'BebasNeue.ttf'],
                        ['oswald', 'Oswald.ttf'], ['josefin', 'JosefinSans.ttf'], ['jost', 'Jost.ttf']]) {   // finnes ikke → hoppes over (Josefin/Jost fjernes i backend)
    const fp = path.join(BACKEND, 'fonts', f); if (fs.existsSync(fp)) fonts[k] = `data:font/ttf;base64,${fs.readFileSync(fp).toString('base64')}`;
  }
  _lib = { ...story, buildPalette, fonts };
  return _lib;
}

const TZ = 'Europe/Oslo', STEG = 30, VARIGHET = 30, MAKS_DAGER = 7;
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const tider = (fra, til, hver = STEG, utenom = []) => { const ut = []; for (let m = fra * 60; m <= til * 60; m += hver) if (!utenom.includes(hhmm(m))) ut.push({ label: hhmm(m) }); return ut; };
function datoer(n, nu) {
  const s = new Date(nu.toLocaleDateString('en-CA', { timeZone: TZ }) + 'T12:00:00Z'), ut = [];
  for (let i = 0; i < n; i++) { const d = new Date(s); d.setUTCDate(s.getUTCDate() + i); ut.push({ date: d.toISOString().slice(0, 10), søndag: d.getUTCDay() === 0 }); }
  return ut;
}
// Kalenderdager i formen beregnDagerMedSlots gir: { date, status:'open'|'full'|'closed', slots:[{label}], heleDagen }
export function kalender(scenario, nu = new Date()) {
  if (scenario === 'fire') {   // nøyaktig 4 åpne dager i hele vinduet (fra i morgen), resten stengt — færre enn dagvelgerens minste valg (5)
    let n = 0;
    return datoer(21, nu).map(({ date, søndag }, i) => (i === 0 || søndag || n >= 4) ? { date, status: 'closed', slots: [] } : (n++, { date, status: 'open', slots: tider(10, 17.5), heleDagen: true }));
  }
  const ds = datoer(21, nu);
  // «en»: den ene ledige timen ligger på første ikke-søndag fra og med dag 2 (dag 2 er søndag når i dag er fredag — da var vakta rød hver fredag)
  const enDag = ds.findIndex((d, i) => i >= 2 && !d.søndag);
  return ds.map(({ date, søndag }, i) => i === 0 ? utenPasserte(dag(scenario, date, søndag, i, enDag), nu) : dag(scenario, date, søndag, i, enDag));
}
// = computeAvailableSlots sitt fortidsfilter: i dag mister tidene som har vært (ingen igjen → full, og velgAapneDager dropper dagen)
function utenPasserte(d, nu) {
  if (d.status !== 'open') return d;
  const naa = new Intl.DateTimeFormat('nb-NO', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(nu);
  const slots = d.slots.filter(x => x.label > naa);
  return slots.length ? { ...d, slots, heleDagen: d.heleDagen && slots.length === d.slots.length } : { date: d.date, status: 'full', slots: [] };
}
function dag(scenario, date, søndag, i, enDag = 2) {
  {   // (blokk beholdt fra den første versjonen — én dag per scenario)
    if (scenario === 'stengt' || søndag) return { date, status: 'closed', slots: [] };
    const full = { date, status: 'full', slots: [] };
    switch (scenario) {
      case 'null': return full;
      case 'en': return i === enDag ? { date, status: 'open', slots: [{ label: '15:30' }] } : full;
      case 'hele': return { date, status: 'open', slots: tider(10, 17.5), heleDagen: true };
      case 'mange': return { date, status: 'open', slots: tider(8, 20, 60) };   // 13 spredte enkelttider per dag
      default: {   // vanlig
        const mønster = [
          tider(14, 17.5),                                        // i dag: ettermiddag
          tider(10, 11).concat([{ label: '13:00' }], tider(15, 17)),
          [],                                                     // fullt
          [{ label: '10:00' }, { label: '12:30' }, { label: '16:00' }],
          tider(10, 17.5),
          tider(9, 10.5).concat(tider(14, 15)),
        ];
        const sl = mønster[i % mønster.length];
        return sl.length ? { date, status: 'open', slots: sl, heleDagen: i % mønster.length === 4 } : full;
      }
    }
  }
}

// Samme utregning som backend hentStory + /data (routes/dashboard.js)
async function story(o) {
  const L = await lib(), nu = o.nu || new Date();
  const start = nu.toLocaleDateString('en-CA', { timeZone: TZ });
  const apne = L.velgAapneDager(kalender(o.scenario || 'vanlig', nu), MAKS_DAGER, start);
  const dagliste = L.byggDagliste(apne, TZ, STEG, VARIGHET);
  const alleDager = kalender(o.scenario || 'vanlig', nu);   // hele vinduet (21 dager) = horisonten i mocken: i dag + 20
  return { L, nu, start, dagliste, alleDager, apneDager: apne.length, end: apne.length ? apne[apne.length - 1].date : start };
}
// «Velg dager» (14.12.2026): datoer= som backend (parseDatoer + byggDagliste av de valgte). Malen uten parseDatoer (eldre backend-ref)
// kjenner ikke datoer → { feil } (400), og /data har ingen kalender — dashbordet viser da bare de neste dagene.
function velgte(L, alleDager, raa) {
  if (!L.parseDatoer) return { feil: 'datoer støttes ikke av denne malen' };
  const v = L.parseDatoer(raa, alleDager); if (v.feil) return v;
  return { dagliste: L.byggDagliste(v.datoer.map(d => alleDager.find(x => x.date === d)), TZ, STEG, VARIGHET) };
}
const datoPluss = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
// = backend bortePeriode (bq-borte): per dato åpen (åpningstid: mockens kalender i vinduet, søndag stengt etter det; o.borteStengt
// er stengt av «Steng dagene»), i_horisont, bookinger (o.borteBookinger { dato: antall }).
export async function bortePeriode(o, q) {
  const s = await story(o), L = s.L;
  const b = L.parseBorte(q.borte_fra, q.borte_til, s.start); if (b.feil) return b;
  const stengt = new Set(o.borteStengt || []), bk = o.borteBookinger || {}, siste = s.alleDager[s.alleDager.length - 1].date;
  const dager = L.borteDatoer(b.fra, b.til).map(dato => { const k = s.alleDager.find(x => x.date === dato);
    const aapen = !stengt.has(dato) && (k ? k.status !== 'closed' : new Date(dato + 'T12:00:00Z').getUTCDay() !== 0);
    return { dato, aapen, i_horisont: dato <= siste, bookinger: bk[dato] || 0 }; });
  return { borte: { fra: b.fra, til: b.til, dato_tekst: L.borteDatoTekst(b.fra, b.til), antall_dager: dager.length, dager,
    aapne_datoer: dager.filter(d => d.aapen).map(d => d.dato), bookinger_i_perioden: dager.reduce((a, d) => a + d.bookinger, 0) } };
}
export async function storyData(o = {}) {
  const { L, nu, start, dagliste, alleDager, apneDager } = await story(o);
  const har = L.harLedigeTider(dagliste), n7 = L.nesteLedige(dagliste, start, 7);
  const velg = L.datoStatusListe ? { kalender: L.datoStatusListe(alleDager), i_dag: start, siste_bookbare: alleDager[alleDager.length - 1].date, datoer_maks: 3 } : {};
  const grenser = L.parseBorte ? { tittel_maks_tegn: 20, borte_standardtittel: L.BORTE_STANDARDTITTEL, borte_maks_dager: L.BORTE_MAKS_DAGER,
    borte_maks_periode: L.BORTE_MAKS_PERIODE, borte_siste_fra: datoPluss(start, L.BORTE_MAKS_FRAM) } : {};
  return { ...velg, ...grenser, borte: o.borteSvar || null, tjenester: 1, tjeneste_id: 1, valgt_dager: Number(o.dager) || 4, har_ledige: har, apne_dager: apneDager, tilgjengelige_dager: har ? dagliste.length : 0,
    oppdatert: L.oppdatertTekst(nu, TZ), dager: har ? dagliste.map(d => ({ dato: d.dato, overskrift: d.overskrift, tekst: d.tekst })) : [], neste_ledige: n7.neste, apne_dager_7: n7.apne };
}
export async function storyHtml(o = {}, q = {}) {
  const st = await story(o), { L, nu, end } = st;
  let dagliste = st.dagliste, modus = 'neste';
  if (q.datoer !== undefined) { const v = velgte(L, st.alleDager, q.datoer); if (v.feil) return { feil: v.feil }; dagliste = v.dagliste; modus = 'datoer'; }
  // «Borte» (15.12.2026, backend bq-borte): borte_fra/borte_til → parseBorte + borteDager (de siste dagene med ledige tider før
  // første borte-dag) som backend storyValg. Krever backend med parseBorte (STORY_BACKEND=…bq-borte… + STORY_MAL_REF=arbeidstreet).
  let borte = null;
  if (q.borte_fra !== undefined) {
    if (!L.parseBorte) return { feil: 'borte støttes ikke av denne backenden' };
    if (q.datoer !== undefined) return { feil: 'Velg enten datoer eller borte, ikke begge.' };
    const b = L.parseBorte(q.borte_fra, q.borte_til, st.start); if (b.feil) return { feil: b.feil };
    dagliste = L.byggDagliste(L.borteDager(st.alleDager, b.fra), TZ, STEG, VARIGHET); modus = 'borte'; borte = b;
  }
  let tittel = '';
  if (q.tittel !== undefined && L.parseTittel) { const t = L.parseTittel(q.tittel); if (t.feil) return { feil: t.feil }; tittel = t.tittel; }
  let dager = parseInt(q.dager, 10); if (!Number.isFinite(dager)) dager = 4; dager = Math.max(1, Math.min(MAKS_DAGER, dager));
  const lenke = ['av', 'sticker', 'bio'].includes(q.lenke) ? q.lenke : 'av';
  const palett = L.buildPalette(o.palette || 'klassisk', o.color_mode || 'mork', o.custom_accent || null);
  // Barberen har både v1-feltene (gammel mal: palette) og v2-feltene (ny mal: aksent/custom_accent/color_mode via v2Tokens).
  // Valgene er unionen av begge malenes — den som ikke kjenner et valg, ignorerer det.
  const barber = { navn: o.navn ?? 'Grand Barber', font: o.font || 'jakarta', palette: o.palette || 'klassisk', aksent: o.aksent || 'blaa',
    custom_accent: o.custom_accent || null, color_mode: o.color_mode || 'mork' };
  const html = L.fillLedigeTimerStory(barber, dagliste, {
    lenke, dager, fonts: L.fonts, palett, steg: STEG, oppdatert: L.oppdatertTekst(nu, TZ), allowedOrigins: o.origins || [],
    undertekst: dagliste.length && L.periodeUndertekst ? L.periodeUndertekst(dagliste[0].dato, end, TZ, nu) : '',
    nMon: L.mandagFor ? L.mandagFor(nu.toLocaleDateString('en-CA', { timeZone: TZ })) : '',
    modus, tittel, borte,
  }).replace(/__CSP_NONCE__/g, '');
  // Borte har alltid en story (ingen ledige dager før → «Fullt før det»), så 409-regelen gjelder ikke der.
  const harB = modus === 'borte';
  return { html, dager, lenke, dagliste, har: harB || L.harLedigeTider(dagliste), harValgte: harB || L.harLedigeTider(modus === 'datoer' ? dagliste : dagliste.slice(0, dager)) };
}
// = renderHtmlToPng (backend): ingen ekstra venting ut over fonts.ready. ventFit:true venter i tillegg på fit-scriptet (sammenligning).
export async function renderPng(browser, html, { ventFit = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 2 });
  try {
    const p = await ctx.newPage();
    await p.setContent(html, { waitUntil: 'networkidle' });
    await p.evaluate(() => (document.fonts && document.fonts.ready) || null).catch(() => {});
    if (ventFit) await p.waitForFunction(() => typeof window.__shownDays === 'number', null, { timeout: 5000 }).catch(() => {});
    const fit = await p.evaluate(() => ({ kjort: typeof window.__shownDays === 'number', font: getComputedStyle(document.getElementById('days') || document.body).fontSize }));
    const png = await p.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1080, height: 1920 } });
    return { png, fit };
  } finally { await ctx.close(); }
}

export async function installerStoryMock(page, o = {}) {
  const s = { kall: [], renderMs: [], fit: [], o };
  const feil = o.feil || {}, forsinkelse = o.forsinkelse || {};
  await page.route(u => { const x = new URL(u); return x.pathname.startsWith('/api/dashboard/story/ledige-timer/') || x.pathname === '/api/dashboard/ledige/laget' || (x.pathname === '/api/dashboard/date-overrides' && o.borteMock); }, async route => {
    const req = route.request(), u = new URL(req.url()), sti = u.pathname, t0 = Date.now(), q = Object.fromEntries(u.searchParams);
    const hva = sti.split('/').pop();
    const ferdig = r => { s.kall.push({ sti: req.method() + ' ' + sti + (u.search || ''), ms: Date.now() - t0 }); return r; };
    if (sti === '/api/dashboard/date-overrides') {   // bare med o.borteMock (Borte-vaktene)
      if (req.method() !== 'PUT') return ferdig(route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ overrides: (o.borteStengt || []).map(date => ({ date, closed: true })) }) }));
      const b = JSON.parse(req.postData() || '{}'); s.puts = (s.puts || []).concat([b]);
      if (o.feil && o.feil.steng && !b.dry_run) return ferdig(route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }));
      const berorte = []; (b.dates || []).forEach(d => { for (let i = 0; i < ((o.borteBookinger || {})[d] || 0); i++) berorte.push({ id: d + i, dato: d, name: 'Kunde ' + (i + 1) }); });
      if (!b.dry_run) o.borteStengt = [...new Set([...(o.borteStengt || []), ...(b.dates || [])])];
      return ferdig(route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, lagret: b.dry_run ? 0 : (b.dates || []).length, berorte }) }));
    }
    if (sti === '/api/dashboard/ledige/laget') return ferdig(route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
    if (forsinkelse[hva]) await new Promise(r => setTimeout(r, forsinkelse[hva]));
    if (feil[hva] === 'nett') return ferdig(route.abort('failed'));
    if (feil[hva]) return ferdig(route.fulfill({ status: feil[hva], contentType: 'application/json', body: JSON.stringify({ error: 'Noe gikk galt' }) }));
    const json = (b, st = 200) => route.fulfill({ status: st, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(b) });
    const INGEN = { error: 'Ingen ledige tider de neste dagene — ingen story å lage.', kode: 'ingen_ledige_tider' };
    if (hva === 'data' && q.borte_fra !== undefined) {   // «Borte»: perioden (eller backendens 400-tekst)
      const b = await bortePeriode(o, q); if (b.feil) return ferdig(json({ error: b.feil }, 400));
      return ferdig(json({ ...(await storyData({ ...o, dager: q.dager })), borte: b.borte }));
    }
    if (hva === 'data') {   // som backend: datoer= valideres også her (samme 400 som /preview og /render)
      if (q.datoer !== undefined) { const v = velgte(await lib(), (await story(o)).alleDager, q.datoer); if (v.feil) return ferdig(json({ error: v.feil }, 400)); }
      return ferdig(json(await storyData({ ...o, dager: q.dager })));
    }
    const h = await storyHtml({ ...o, origins: o.origins || [u.origin] }, q);
    if (h.feil) return ferdig(json({ error: h.feil }, 400));
    if (hva === 'preview') return ferdig(h.har ? route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', headers: { 'cache-control': 'no-store' }, body: h.html }) : json(INGEN, 409));
    if (hva === 'render') {
      if (!h.harValgte) return ferdig(json(INGEN, 409));
      const r0 = Date.now(); let png, fit;
      // En forhåndshentet render (iOS-del) kan være underveis når testen lukker siden — da er det ingen å svare.
      try { ({ png, fit } = await renderPng(page.context().browser(), h.html, { ventFit: !!o.ventFit })); } catch (e) { return route.abort('failed').catch(() => {}); }
      s.renderMs.push(Date.now() - r0); s.fit.push(fit);
      return ferdig(route.fulfill({ status: 200, contentType: 'image/png', headers: { 'content-disposition': 'attachment; filename="ledige-timer-grand-barber.png"', 'cache-control': 'no-store' }, body: png }));
    }
    return ferdig(json({ error: 'finnes ikke' }, 404));
  });
  return s;
}

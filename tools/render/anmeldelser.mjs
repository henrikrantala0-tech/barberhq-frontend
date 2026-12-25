// tools/render/anmeldelser.mjs — anmeldelser i dashbordet (Henrik 08.12.2026).
//
// Kontrakt: backend src/lib/anmeldelser.js + src/routes/dashboardAnmeldelser.js, med Henriks endringer 08.12.2026: anmeldelser
// publiseres med en gang (ingen ventende eller skjulte — mocken har ingen felt for det), og barberen har én fast QR-kode:
//   GET /api/dashboard/anmeldelser/qr → { url, qr_svg } (qr_svg = backendens qrSvg fra plakatQR.js, i fixtures/anmeldelse-qr.svg)
//   GET /api/dashboard/anmeldelser/qr.png → image/png (QR + sjappenavn; her en PNG laget av samme SVG)
// Vakter:
//   1. Vekst-raden sist under PERSONLIG: «4,5 ★ · 6» fra 3 anmeldelser, ellers antallet, «Ingen ennå» uten. Undertekst «Det kundene
//      sier om besøket.». Samme radstil som de andre (16 px, navn 15/600, hårlinje, ingen boks). Ingen lås, også på Gratis.
//   2. Arket (skallet fra «Legg til booking»): QR-koden øverst med teksten og «Lagre bilde» (den delte hqDel — PC: nedlasting av
//      PNG-en fra backend; iPhone: delingsmenyen), så «Kundene blir spurt automatisk etter besøket, eller ved å skanne QR-koden din.»,
//      så kortene nyeste først (stjerner, tekst, «Ola N. · Skinfade · nov. 2026»). «Svar» er dempet som «Rapporter». Svar (PUT) /
//      endre / «Fjern svar» (DELETE), rapport (POST, valgfri grunn) → «Rapportert til BarberHQ». Ingen slett-/rediger-knapp for selve
//      anmeldelsen, ingen «Vises etter neste time» / «Vises ikke». QR-feil → én dempet linje, lista virker. Escape og × lukker.
//   2b. Bryteren «Spør om anmeldelse i SMS-påminnelsen» rett under QR-delen (dashbordets .sw): leser i_paaminnelse fra GET
//      /anmeldelser, lagrer med PUT /anmeldelser/innstillinger {i_paaminnelse}; feil → tilbake + kort melding; mangler feltet → ingen bryter.
//   3. Ingen fokusramme ved klikk. Ingen kall når api.trybarberhq.com (alt mockes, catch-all).
// Skjermbilder (TESTDATA — oppdiktede kunder) → .render-ut/anmeldelser/, 320/375 × mørk/lys.
//   node tools/render/anmeldelser.mjs   (exit 1 ved avvik)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { vekst, gratis } from './fixtures/billing.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/anmeldelser');
const QR = fs.readFileSync(path.resolve(import.meta.dirname, 'fixtures/anmeldelse-qr.svg'), 'utf8').trim();
const QR_URL = 'https://trybarberhq.com/r/q/grand-barber';   // barberens faste QR-adresse /r/q/{slug}
const PNG = await sharp(Buffer.from(QR)).resize(600, 600).flatten({ background: '#ffffff' }).png().toBuffer();
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;
const NAA = new Date('2026-12-08T13:00:00Z');   // tirsdag 8. des 14:00 Oslo

// ── Anmeldelser (form = GET /api/dashboard/anmeldelser) ──
let nr = 0;
const anm = (rating, tekst, navn, tjeneste, time, ekstra = {}) => ({ id: `0000000${++nr}-aaaa-4bbb-8ccc-${String(nr).padStart(12, '0')}`, booking_id: `b${nr}`,
  navn, kundenavn: navn.replace(/ (\w)\.$/, ' $1' + 'ansen'), tjeneste, time, rating, tekst, kanal: 'sms', opprettet: time, oppdatert: time,
  svar: null, svar_tidspunkt: null, rapportert: false, rapportert_tidspunkt: null, ...ekstra });
const svar = tekst => ({ svar: tekst, svar_tidspunkt: '2026-12-01T10:00:00Z' });
function svarFra(liste) {   // som backend: snitt med én desimal; snittet vises fra 3
  const snitt = liste.length ? Math.round(liste.reduce((x, a) => x + a.rating, 0) / liste.length * 10) / 10 : null;
  return { anmeldelser: liste, antall: liste.length, snitt, snitt_vises_offentlig: liste.length >= 3, i_paaminnelse: true }; }
const SEKS = () => { nr = 0; return svarFra([
  anm(5, 'Beste fade jeg har hatt. Tok seg god tid og forklarte hva han gjorde.', 'Jonas B.', 'Skin fade', '2026-12-05T13:00:00Z', svar('Takk, Jonas! Sees neste gang.')),
  anm(5, 'Rask og presis. Fikk time samme dag.', 'Theo N.', 'Klipp + skjegg', '2026-11-28T15:00:00Z'),
  anm(4, 'Bra klipp, litt venting.', 'Karim H.', 'Fade', '2026-11-20T11:00:00Z', svar('Beklager ventingen — vi har strammet inn timene.')),
  anm(5, null, 'Magnus L.', 'Klipp', '2026-11-14T10:00:00Z'),
  anm(3, 'Ble kortere enn jeg ba om.', 'Sindre H.', 'Klipp', '2026-11-08T12:00:00Z', { rapportert: true, rapportert_tidspunkt: '2026-11-09T08:00:00Z' }),
  anm(5, 'Topp!', 'Ola N.', 'Skin fade', '2026-10-30T14:00:00Z'),
]); };
const TO = () => { nr = 0; return svarFra([
  anm(5, 'Veldig fornøyd med klippen.', 'Jonas B.', 'Skin fade', '2026-12-05T13:00:00Z'),
  anm(4, 'God service.', 'Theo N.', 'Klipp', '2026-11-28T15:00:00Z'),
]); };
const NULL = () => svarFra([]);

const sjekker = []; const sjekk = (navn, ok, detalj = '') => sjekker.push({ navn, ok: !!ok, detalj });
const bilde = (page, fil, sel) => (sel ? page.locator(sel) : page).screenshot({ path: path.join(OUT, `TESTDATA-${fil}.png`) });
let prod = 0;
const browser = await chromium.launch();

async function aapne({ bredde, tema, data, billing = vekst(), qrFeil = false, paam = 'ok' }) {   // paam: 'ok' | 'feil' (PUT 500) | 'mangler' (feltet borte)
  const ctx = await browser.newContext({ viewport: { width: bredde, height: 760 }, deviceScaleFactor: 2, reducedMotion: 'reduce', isMobile: true, hasTouch: true, acceptDownloads: true });
  const page = await ctx.newPage(); const errs = [], kall = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.clock.setFixedTime(NAA);
  await page.addInitScript(tm => { try { localStorage.setItem('bhq-theme', tm); } catch (e) {} }, tema);
  const liste = data(); if (paam === 'mangler') delete liste.i_paaminnelse;
  await page.route('**/*', route => { const u = new URL(route.request().url());
    if (/(^|\.)trybarberhq\.com$/.test(u.hostname) && !u.pathname.startsWith('/api/')) { prod++; return route.abort(); }
    if (!u.pathname.startsWith('/api/')) return route.fallback();
    const req = route.request(), p = u.pathname, m = req.method(), body = req.postData();
    kall.push({ m, p, body: body ? JSON.parse(body) : null });
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/anmeldelser') return J(liste);
    if (p === '/api/dashboard/anmeldelser/innstillinger' && m === 'PUT') return paam === 'feil' ? J({ error: 'Kunne ikke lagre innstillingen.' }, 500) : (liste.i_paaminnelse = JSON.parse(body).i_paaminnelse, J({ i_paaminnelse: liste.i_paaminnelse }));   // som backend: GET gir det som er lagret
    if (p === '/api/dashboard/anmeldelser/qr') return qrFeil ? J({ error: 'feil' }, 500) : J({ url: QR_URL, qr_svg: QR });
    if (p === '/api/dashboard/anmeldelser/qr.png') return qrFeil ? J({ error: 'feil' }, 500) : route.fulfill({ status: 200, contentType: 'image/png', headers: { 'Content-Disposition': 'attachment; filename="anmeldelse-grand-barber.png"' }, body: PNG });
    let t = p.match(/^\/api\/dashboard\/anmeldelser\/([^/]+)\/svar$/);
    if (t && m === 'PUT') { const tekst = JSON.parse(body).tekst; if (/^FEIL/.test(tekst)) return J({ error: 'Svaret kan være på høyst 500 tegn.' }, 400);
      return J({ id: t[1], svar: tekst, svar_tidspunkt: NAA.toISOString() }); }
    if (t && m === 'DELETE') return J({ id: t[1], svar: null, svar_tidspunkt: null });
    t = p.match(/^\/api\/dashboard\/anmeldelser\/([^/]+)\/rapporter$/);
    if (t && m === 'POST') return J({ ok: true, rapportert: true, rapportert_tidspunkt: NAA.toISOString() });
    if (m !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/profile') return J({ hasPassword: true, name: 'Grand Barber', shop: 'Grand Barber', slug: 'grand-barber', grafstil: 'gradient' });
    if (p === '/api/dashboard/billing/status') return J(billing);
    if (p === '/api/dashboard/stats') return J({ daily: [], months: [], months_with_data: [], completed_all_time: 40 });
    if (p === '/api/dashboard/settings') return J({ sms_paaminnelse_enabled: true, sms_rebooking_enabled: true, rebooking_interval_days: 35, grafstil: 'gradient' });
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    return J(/images|winback|referrals|customers|bookings|services|sms-logg/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => switchPanel('vekst'));
  await page.waitForSelector('#anmRad', { timeout: 10000 }); await page.waitForTimeout(600);
  return { ctx, page, errs, kall };
}
const fokusramme = (page, sel) => page.evaluate(s => { const e = s ? document.querySelector(s) : document.activeElement; if (s) e.focus(); const c = getComputedStyle(e); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0; }, sel);

for (const bredde of [320, 375]) for (const tema of ['dark', 'light']) {
  const k = `${bredde}-${tema === 'dark' ? 'mork' : 'lys'}`, full = bredde === 375 && tema === 'dark';

  // ── 1. Vekst-raden med 0, 2 og 6 ──
  for (const [navn, data, ventet] of [['0', NULL, 'Ingen ennå'], ['2', TO, '2'], ['6', SEKS, '4,5 · 6']]) {
    const { ctx, page, errs } = await aapne({ bredde, tema, data });
    const m = await page.evaluate(() => { const rad = document.getElementById('anmRad'), acc = document.getElementById('accAnmeld'), t = document.getElementById('anmTeller');
      const forrige = acc.previousElementSibling, liste = acc.parentElement, cs = getComputedStyle(acc), rs = getComputedStyle(rad);
      return { teller: t.hidden ? null : t.textContent.replace(/\s+/g, ' ').trim(), stjerne: !!t.querySelector('svg.anm-s'), aria: t.getAttribute('aria-label'),
        sub: rad.querySelector('.acc-sub').textContent, sist: liste.lastElementChild === acc, etterLojal: forrige && forrige.id === 'accLoyal',
        etikett: liste.closest('.vk-sek') && liste.closest('.vk-sek').querySelector('.vk-etikett').textContent.trim(),
        bg: cs.backgroundColor, hair: cs.borderBottomWidth + ' ' + cs.borderBottomStyle, pad: rs.paddingTop + '/' + rs.paddingBottom,
        tittel: getComputedStyle(rad.querySelector('.acc-title')).fontSize + '/' + getComputedStyle(rad.querySelector('.acc-title')).fontWeight,
        laas: !!acc.querySelector('.laas-merke'), chevron: !!rad.querySelector('svg.acc-chev') }; });
    sjekk(`${k} rad ${navn}: «${ventet}»`, m.teller === ventet && (navn === '6') === m.stjerne, JSON.stringify([m.teller, m.stjerne, m.aria]));
    if (navn === '6') sjekk(`${k} rad: sist under PERSONLIG, undertekst «Det kundene sier om besøket.», samme radstil, ingen lås`, m.sist && m.etterLojal && /PERSONLIG/i.test(m.etikett)
      && m.sub === 'Det kundene sier om besøket.' && m.bg === 'rgba(0, 0, 0, 0)' && m.hair === '1px solid' && m.pad === '16px/16px' && m.tittel === '15px/600' && !m.laas && m.chevron, JSON.stringify(m));
    await page.evaluate(() => document.getElementById('accAnmeld').scrollIntoView({ block: 'center' }));
    await bilde(page, `${k}-rad-${navn}`, '#accAnmeld');
    sjekk(`${k} rad ${navn}: ingen JS-feil`, !errs.length, errs.join(' | '));
    await ctx.close();
  }
  if (full) {   // Gratis: raden står uten lås, og tallene hentes (ikke Vekst-gatet)
    const { ctx, page, kall } = await aapne({ bredde, tema, data: TO, billing: gratis() });
    const m = await page.evaluate(() => ({ teller: document.getElementById('anmTeller').textContent.trim(), laas: !!document.querySelector('#accAnmeld .laas-merke') }));
    sjekk(`${k} Gratis: raden uten lås, tallet hentes`, m.teller === '2' && !m.laas && kall.some(c => c.p === '/api/dashboard/anmeldelser'), JSON.stringify(m));
    await ctx.close();
  }

  // ── 2. Arket: QR-koden, kortene med og uten svar, svar-flyten og rapport-steget ──
  {
    const { ctx, page, errs, kall } = await aapne({ bredde, tema, data: SEKS });
    await page.click('#anmRad'); await page.waitForSelector('#anmBackdrop:not([hidden]) .anm-kort'); await page.waitForSelector('#anmQr svg'); await page.waitForTimeout(300);
    const m = await page.evaluate(() => { const kort = [...document.querySelectorAll('#anmListe .anm-kort')], ark = document.querySelector('#anmBackdrop .pause-modal');
      const qrDel = document.getElementById('anmQrDel'), intro = document.querySelector('.anm-intro');
      return { synlig: !document.getElementById('anmBackdrop').hidden, antall: kort.length,
        qr: { vises: !qrDel.hidden, svg: document.querySelectorAll('#anmQr svg').length, path: !!document.querySelector('#anmQr svg path'), script: !!document.querySelector('#anmQr script'),
          bredde: Math.round(document.getElementById('anmQr').getBoundingClientRect().width), fyller: (() => { const b = document.getElementById('anmQr').getBoundingClientRect(), s = document.querySelector('#anmQr svg').getBoundingClientRect(); return Math.abs(b.width - s.width) < 0.5 && Math.abs(b.height - s.height) < 0.5; })(), pad: getComputedStyle(document.getElementById('anmQr')).padding, tekst: qrDel.querySelector('.anm-qrtekst').textContent,
          knapp: document.getElementById('anmQrLagre').textContent, knappKlasse: document.getElementById('anmQrLagre').className,
          rekkefolge: !!(ark.querySelector('.pause-modal-h').compareDocumentPosition(qrDel) & 4 && qrDel.compareDocumentPosition(intro) & 4 && intro.compareDocumentPosition(document.getElementById('anmListe')) & 4) },
        intro: intro.textContent.trim(),
        foerste: { stj: kort[0].querySelector('.anm-stjerner').getAttribute('aria-label'), fylte: kort[0].querySelectorAll('.anm-s:not(.tom)').length, meta: kort[0].querySelector('.anm-meta').textContent, svar: (kort[0].querySelector('.anm-svar-t') || {}).textContent },
        svarKnapp: (() => { const s = kort[1].querySelector('[data-anm-h="svar"]'), r = kort[1].querySelector('[data-anm-h="rapporter"]'), a = getComputedStyle(s), b = getComputedStyle(r);
          return { tekst: s.textContent, dempet: a.color === b.color && a.fontWeight === b.fontWeight, farge: a.color }; })(),
        utenTekst: !kort[3].querySelector('.anm-tekst') && !!kort[3].querySelector('.anm-meta'),
        rapportert: (kort[4].querySelector('.anm-rapportert') || {}).textContent, rapKnapp: !!kort[4].querySelector('[data-anm-h="rapporter"]'),
        merker: document.querySelectorAll('#anmListe .anm-merke, #anmListe .anm-dempet, #anmListe .anm-grunn').length,
        tekster: document.getElementById('anmListe').textContent,
        knapper: [...document.querySelectorAll('#anmListe button')].map(b => b.textContent.trim()),
        lukk: !!document.querySelector('#anmBackdrop .lukk-x'), modal: getComputedStyle(ark).borderTopLeftRadius }; });
    sjekk(`${k} ark: QR øverst (qr_svg fyller boksen, 200 px, ingen polstring), teksten, «Lagre bilde» (.btn)`, m.qr.vises && m.qr.svg === 1 && m.qr.path && !m.qr.script && m.qr.bredde === 200 && m.qr.fyller && m.qr.pad === "0px" && m.qr.rekkefolge
      && m.qr.tekst === 'Lagre denne QR-koden på mobilen og få kundene dine til å skanne den etter timen for å legge inn en anmeldelse.' && m.qr.knapp === 'Lagre bilde' && /\bbtn\b/.test(m.qr.knappKlasse), JSON.stringify(m.qr));
    sjekk(`${k} ark: QR og PNG hentes (PNG forhåndshentes for iPhone-deling)`, kall.some(c => c.p === '/api/dashboard/anmeldelser/qr') && kall.some(c => c.p === '/api/dashboard/anmeldelser/qr.png'), kall.map(c => c.p).filter(p => /qr/.test(p)).join(' '));
    sjekk(`${k} ark: linja «… eller ved å skanne QR-koden din.», 6 kort nyeste først`, m.synlig && m.intro === 'Kundene blir spurt automatisk etter besøket, eller ved å skanne QR-koden din.' && m.antall === 6, JSON.stringify([m.intro, m.antall]));
    sjekk(`${k} ark: stjerner, meta «Fornavn E. · Tjeneste · mnd. år», svaret står`, m.foerste.stj === '5 av 5 stjerner' && m.foerste.fylte === 5 && m.foerste.meta === 'Jonas B. · Skin fade · des. 2026' && m.foerste.svar === 'Takk, Jonas! Sees neste gang.', JSON.stringify(m.foerste));
    sjekk(`${k} ark: «Svar» dempet som «Rapporter»`, m.svarKnapp.tekst === 'Svar' && m.svarKnapp.dempet, JSON.stringify(m.svarKnapp));
    sjekk(`${k} ark: anmeldelse uten tekst står med stjerner og meta`, m.utenTekst, '');
    sjekk(`${k} ark: ingen «Vises etter neste time» / «Vises ikke» / dempede kort`, m.merker === 0 && !/Vises etter neste time|Vises ikke/.test(m.tekster), String(m.merker));
    sjekk(`${k} ark: rapportert → «Rapportert til BarberHQ», ingen ny rapport-knapp`, m.rapportert === 'Rapportert til BarberHQ' && !m.rapKnapp, JSON.stringify([m.rapportert, m.rapKnapp]));
    sjekk(`${k} ark: ingen slett-/rediger-knapp for anmeldelsen`, !m.knapper.some(t => /slett|rediger anmeldelse/i.test(t)) && m.lukk, m.knapper.join(' | '));
    sjekk(`${k} ark: bunnark på mobil (avrundet øverst)`, m.modal === '16px', m.modal);
    await bilde(page, `${k}-ark`, '#anmBackdrop .pause-modal');
    await page.evaluate(() => { const m = document.querySelector('#anmBackdrop .pause-modal'); m.scrollTop = document.getElementById('anmListe').offsetTop - 70; }); await page.waitForTimeout(150);
    await bilde(page, `${k}-ark-kort`, '#anmBackdrop .pause-modal');
    if (full) { await page.evaluate(() => { const m = document.querySelector('#anmBackdrop .pause-modal'); m.scrollTop = m.scrollHeight; }); await page.waitForTimeout(150); await bilde(page, `${k}-ark-bunn`, '#anmBackdrop .pause-modal'); }
    await page.evaluate(() => { document.querySelector('#anmBackdrop .pause-modal').scrollTop = 0; });

    // «Lagre bilde»: headless Chromium kan ikke dele filer → den delte hqDel laster ned PNG-en fra backend
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#anmQrLagre')]);
    const fil = path.join(OUT, `nedlastet-${k}.png`); await dl.saveAs(fil); const sig = fs.readFileSync(fil).subarray(0, 4).toString('hex');
    await page.waitForTimeout(200);
    sjekk(`${k} «Lagre bilde»: PNG fra …/qr.png, filnavn anmeldelse-qr.png, teksten står etterpå`, dl.suggestedFilename() === 'anmeldelse-qr.png' && sig === '89504e47' && (await page.textContent('#anmQrLagre')) === 'Lagre bilde', JSON.stringify([dl.suggestedFilename(), sig]));
    sjekk(`${k} «Lagre bilde»: ingen fokusramme etter klikk`, !(await fokusramme(page)), '');

    // Svar på kort 2 (Theo, uten svar): fokus i feltet, teller, tomt → feilmelding, lagre → PUT {tekst}
    const k2 = '#anmListe .anm-kort:nth-child(2)';
    await page.click(`${k2} [data-anm-h="svar"]`);
    const f = await page.evaluate(sel => ({ fokus: document.activeElement === document.querySelector(sel + ' textarea'), maks: document.querySelector(sel + ' textarea').maxLength, fjern: !!document.querySelector(sel + ' [data-anm-h="fjern-svar"]') }), k2);
    sjekk(`${k} svar: feltet åpnes med fokus, maks 500, ingen «Fjern svar» på nytt svar`, f.fokus && f.maks === 500 && !f.fjern, JSON.stringify(f));
    await page.click(`${k2} [data-anm-h="lagre-svar"]`); await page.waitForTimeout(150);
    sjekk(`${k} svar: tomt → «Skriv et svar.», ingen kall`, (await page.textContent(`${k2} .anm-feil`)) === 'Skriv et svar.' && !kall.some(c => c.m === 'PUT'), '');
    sjekk(`${k} svar: ingen fokusramme på knappen`, !(await fokusramme(page, `${k2} [data-anm-h="lagre-svar"]`)), '');
    // Feilen skal forsvinne så snart barberen skriver (ikke stå i rødt over et felt med tekst)
    await page.type(`${k2} textarea`, 'T');
    sjekk(`${k} svar: «Skriv et svar.» forsvinner når barberen skriver`, !(await page.$(`${k2} .anm-feil`)), '');
    await page.fill(`${k2} textarea`, '');
    await page.click(`${k2} [data-anm-h="lagre-svar"]`); await page.waitForTimeout(100);
    sjekk(`${k} svar: tomt igjen → feilen kommer tilbake bare etter et nytt lagreforsøk`, (await page.textContent(`${k2} .anm-feil`)) === 'Skriv et svar.', '');
    await page.fill(`${k2} textarea`, 'Takk for besøket, Theo!');
    sjekk(`${k} svar: ingen feilmelding over et felt med tekst`, !(await page.$(`${k2} .anm-feil`)), '');
    sjekk(`${k} svar: telleren følger`, (await page.textContent(`${k2} .anm-tell`)) === '23/500', await page.textContent(`${k2} .anm-tell`));
    await page.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: 'center' }), k2);
    await bilde(page, `${k}-svar-skriver`, k2);
    await page.click(`${k2} [data-anm-h="lagre-svar"]`); await page.waitForSelector(`${k2} .anm-svar-t`);
    const put = kall.find(c => c.m === 'PUT');
    sjekk(`${k} svar: PUT …/svar {tekst} og svaret vises`, put && /\/anmeldelser\/[^/]+\/svar$/.test(put.p) && put.body.tekst === 'Takk for besøket, Theo!' && (await page.textContent(`${k2} .anm-svar-t`)) === 'Takk for besøket, Theo!', JSON.stringify(put));
    // Endre → «Fjern svar» → DELETE
    await page.click(`${k2} [data-anm-h="svar"]`);
    sjekk(`${k} endre: «Fjern svar» som liten tekstknapp ved endring`, (await page.textContent(`${k2} [data-anm-h="fjern-svar"]`)) === 'Fjern svar' && /anm-tknapp/.test(await page.getAttribute(`${k2} [data-anm-h="fjern-svar"]`, 'class')) && (await page.inputValue(`${k2} textarea`)) === 'Takk for besøket, Theo!', '');
    await bilde(page, `${k}-svar-endre`, k2);
    await page.fill(`${k2} textarea`, 'FEIL for lang'); await page.click(`${k2} [data-anm-h="lagre-svar"]`); await page.waitForSelector(`${k2} .anm-feil`);
    sjekk(`${k} endre: 400 → backendens tekst, feltet står`, (await page.textContent(`${k2} .anm-feil`)) === 'Svaret kan være på høyst 500 tegn.' && (await page.inputValue(`${k2} textarea`)) === 'FEIL for lang', '');
    await page.click(`${k2} [data-anm-h="fjern-svar"]`); await page.waitForSelector(`${k2} [data-anm-h="svar"]`);
    sjekk(`${k} fjern svar: DELETE …/svar, svaret borte, knappen heter «Svar»`, kall.some(c => c.m === 'DELETE' && /\/svar$/.test(c.p)) && !(await page.$(`${k2} .anm-svar-t`)) && (await page.textContent(`${k2} [data-anm-h="svar"]`)) === 'Svar', '');

    // Rapport-steget på kort 3 (Karim)
    const k3 = '#anmListe .anm-kort:nth-child(3)';
    await page.click(`${k3} [data-anm-h="rapporter"]`);
    sjekk(`${k} rapport: ingen fokusramme på knappene`, !(await fokusramme(page, `${k3} [data-anm-h="send-rap"]`)), '');
    await page.fill(`${k3} textarea`, 'Kunden var aldri her.');
    await page.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: 'center' }), k3);
    await bilde(page, `${k}-rapport-steg`, k3);
    await page.click(`${k3} [data-anm-h="send-rap"]`); await page.waitForSelector(`${k3} .anm-rapportert`);
    const rap = kall.find(c => c.m === 'POST' && /\/rapporter$/.test(c.p));
    sjekk(`${k} rapport: POST …/rapporter {grunn} → «Rapportert til BarberHQ»`, rap && rap.body.grunn === 'Kunden var aldri her.' && (await page.textContent(`${k3} .anm-rapportert`)) === 'Rapportert til BarberHQ', JSON.stringify(rap));
    // Lukking: Escape og ×
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    const lukket1 = await page.evaluate(() => document.getElementById('anmBackdrop').hidden);
    await page.click('#anmRad'); await page.waitForTimeout(150); await page.click('#anmLukk'); await page.waitForTimeout(100);
    sjekk(`${k} ark: Escape og × lukker`, lukket1 && (await page.evaluate(() => document.getElementById('anmBackdrop').hidden)), '');
    sjekk(`${k} ark: ingen JS-feil`, !errs.length, errs.join(' | '));
    await ctx.close();
  }
  { // ── 2b. Bryteren «Spør om anmeldelse i SMS-påminnelsen» ──
    const { ctx, page, errs, kall } = await aapne({ bredde, tema, data: TO });
    await page.click('#anmRad'); await page.waitForSelector('#anmQr svg'); await page.waitForSelector('#anmPaamRad:not([hidden])'); await page.waitForTimeout(200);
    const m = await page.evaluate(() => { const rad = document.getElementById('anmPaamRad'), el = document.getElementById('tog-anmPaam'), qr = document.getElementById('anmQrDel'), intro = document.querySelector('.anm-intro');
      return { tekst: rad.querySelector('.anm-paam-l').textContent, under: rad.querySelector('.anm-paam-u').textContent, paa: el.checked, sw: !!el.closest('label.sw.sw-green') && !!rad.querySelector('.sl'),
        plass: !!(qr.compareDocumentPosition(rad) & 4 && rad.compareDocumentPosition(intro) & 4 && intro.compareDocumentPosition(document.getElementById('anmListe')) & 4),
        laas: !!rad.querySelector('.laas-merke'), disabled: el.disabled, linjer: Math.round(rad.querySelector('.anm-paam-l').getBoundingClientRect().height / parseFloat(getComputedStyle(rad.querySelector('.anm-paam-l')).lineHeight || 20)), ord: (() => { const r = document.createRange(); const n = rad.querySelector('.anm-paam-l').firstChild; const i = n.data.indexOf('SMS'); r.setStart(n, i); r.setEnd(n, n.data.length); return r.getClientRects().length; })() }; });
    sjekk(`${k} bryter: tekst, undertekst, dashbordets .sw, rett under QR-delen og over lista, på fra API-et, ingen lås`, m.tekst === 'Spør om anmeldelse i SMS‑påminnelsen' && m.under === 'Gjelder når SMS-påminnelser er på.'
      && m.sw && m.plass && m.paa === true && !m.laas && !m.disabled && m.ord === 1, JSON.stringify(m));   // ord === 1: «SMS-påminnelsen» brytes aldri ved bindestreken
    await page.evaluate(() => { const r = document.getElementById('anmPaamRad'); document.querySelector('#anmBackdrop .pause-modal').scrollTop = r.offsetTop - 260; }); await page.waitForTimeout(150);
    await bilde(page, `${k}-bryter`, '#anmBackdrop .pause-modal');
    await page.click('#anmPaamRad .sl'); await page.waitForTimeout(250);
    const put = kall.find(c => c.m === 'PUT' && c.p === '/api/dashboard/anmeldelser/innstillinger');
    sjekk(`${k} bryter: av → PUT …/anmeldelser/innstillinger {i_paaminnelse:false}, står av`, put && put.body && put.body.i_paaminnelse === false && Object.keys(put.body).length === 1
      && !(await page.isChecked('#tog-anmPaam')) && (await page.evaluate(() => document.getElementById('anmPaamFeil').hidden)), JSON.stringify(put));
    sjekk(`${k} bryter: ingen fokusramme etter klikk`, !(await page.evaluate(() => { const sl = document.querySelector('#anmPaamRad .sl'), c = getComputedStyle(sl); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0; })), '');
    await page.keyboard.press('Escape'); await page.waitForTimeout(100); await page.click('#anmRad'); await page.waitForTimeout(200);
    sjekk(`${k} bryter: står av når arket åpnes igjen`, !(await page.isChecked('#tog-anmPaam')), '');
    sjekk(`${k} bryter: ingen JS-feil`, !errs.length, errs.join(' | '));
    await ctx.close();
  }
  { // Lagring feiler → tilbake + kort melding
    const { ctx, page, errs } = await aapne({ bredde, tema, data: TO, paam: 'feil' });
    await page.click('#anmRad'); await page.waitForSelector('#anmPaamRad:not([hidden])'); await page.waitForTimeout(150);
    await page.click('#anmPaamRad .sl'); await page.waitForSelector('#anmPaamFeil:not([hidden])');
    const m = await page.evaluate(() => ({ paa: document.getElementById('tog-anmPaam').checked, feil: document.getElementById('anmPaamFeil').textContent, disabled: document.getElementById('tog-anmPaam').disabled }));
    sjekk(`${k} bryter: feil → settes tilbake (på), kort melding, kan prøves igjen`, m.paa === true && m.feil === 'Kunne ikke lagre innstillingen.' && !m.disabled && !errs.length, JSON.stringify(m));
    await page.evaluate(() => { const r = document.getElementById('anmPaamRad'); document.querySelector('#anmBackdrop .pause-modal').scrollTop = r.offsetTop - 260; }); await page.waitForTimeout(150);
    await bilde(page, `${k}-bryter-feil`, '#anmBackdrop .pause-modal');
    await ctx.close();
  }
  { // Mangler feltet → ingen bryter (fail-closed)
    const { ctx, page, kall } = await aapne({ bredde, tema, data: TO, paam: 'mangler' });
    await page.click('#anmRad'); await page.waitForSelector('#anmListe .anm-kort'); await page.waitForTimeout(200);
    sjekk(`${k} bryter: mangler i_paaminnelse → ingen bryter, ingen PUT`, await page.evaluate(() => document.getElementById('anmPaamRad').hidden && !document.getElementById('anmPaamRad').checkVisibility())
      && !kall.some(c => /innstillinger/.test(c.p)), '');
    await ctx.close();
  }
  { // Arket uten svar (2 anmeldelser)
    const { ctx, page } = await aapne({ bredde, tema, data: TO });
    await page.click('#anmRad'); await page.waitForSelector('#anmListe .anm-kort'); await page.waitForSelector('#anmQr svg'); await page.waitForTimeout(200);
    sjekk(`${k} ark uten svar: 2 kort, ingen svar`, (await page.$$('#anmListe .anm-kort')).length === 2 && !(await page.$('#anmListe .anm-svar')), '');
    await bilde(page, `${k}-ark-uten-svar`, '#anmBackdrop .pause-modal'); await ctx.close();
  }
  if (full) {
    { const { ctx, page } = await aapne({ bredde, tema, data: NULL });
      await page.click('#anmRad'); await page.waitForSelector('#anmListe .anm-tom'); await page.waitForSelector('#anmQr svg'); await page.waitForTimeout(150);
      sjekk(`${k} tomt ark: QR-koden står, «Ingen anmeldelser ennå.»`, (await page.textContent('#anmListe .anm-tom')) === 'Ingen anmeldelser ennå.' && !(await page.evaluate(() => document.getElementById('anmQrDel').hidden)), '');
      await bilde(page, `${k}-ark-tomt`, '#anmBackdrop .pause-modal'); await ctx.close(); }
    { const { ctx, page, errs } = await aapne({ bredde, tema, data: TO, qrFeil: true });
      await page.click('#anmRad'); await page.waitForSelector('#anmListe .anm-kort'); await page.waitForSelector('#anmQrFeil:not([hidden])'); await page.waitForTimeout(150);
      const m = await page.evaluate(() => ({ del: document.getElementById('anmQrDel').hidden, feil: document.getElementById('anmQrFeil').textContent, kort: document.querySelectorAll('#anmListe .anm-kort').length }));
      sjekk(`${k} QR-feil: én dempet linje med «Prøv igjen», lista virker`, m.del && m.feil === 'Klarte ikke å hente QR-koden. Prøv igjen' && m.kort === 2 && !errs.length, JSON.stringify(m));
      await bilde(page, `${k}-ark-qr-feil`, '#anmBackdrop .pause-modal'); await ctx.close(); }
  }
}
await browser.close(); server.close();
sjekk('ingen kall når trybarberhq.com', prod === 0, String(prod));
const rode = sjekker.filter(s => !s.ok);
for (const s of sjekker) console.log(`${s.ok ? 'OK ' : 'RØD'}  ${s.navn}${s.ok || !s.detalj ? '' : '  → ' + s.detalj}`);
console.log(`\n${sjekker.length - rode.length} av ${sjekker.length} grønne · bilder i ${OUT}`);
process.exit(rode.length ? 1 : 0);

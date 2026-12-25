// tools/render/for-du-drar.mjs — «Før du drar» på Oversikt (16.12.2026; 17.12.2026: BarberHQ sender SMS-en, og hele delen er bare for Vekst).
//
//   node tools/render/for-du-drar.mjs        → .render-ut/for-du-drar/*.png + ARK-for-du-drar.png
//
// Backend: docs/kontrakt-for-du-drar.md på grenen for-du-drar (fixtures/for-du-drar.mjs har formen dashbordet leser).
// Sjekker: seksjonen under I DAG (rammefri, .up-row) med overskrift + «Skjul» og teksten «Du er borte 27.–30. des. …»; «Meldingen de får» med
// backendens tekst og en tynn strek til venstre — ingen «Endre», ikke noe ark, ingen «Send» per rad, ingen sms:-lenke; lista viser ALLE (ingen
// «Vis alle»), navn + «N uker siden sist» (+ « · pleier hver 10.» når backend gir kundens eget intervall; bare TALLET har farge: gul 4–5 uker, oransje 6–7, rød fra 8, kontrast ≥ 4,5:1 i begge temaene), alle valgt med rund hake til høyre; trykk på en rad tar kunden ut (og inn igjen) uten skrivekall;
// «2 kunder til har ikke sagt ja til SMS.» (dempet); én hvit knapp «Send til 7 kunder» → bekreftelsen «Sende SMS til 7 kunder nå?» med «Avbryt»
// og «Send» → POST /send { customer_ids } én gang; etterpå «Sendt til 7 kunder 17.12» (dempet); nye kunder senere vises med samme knapp;
// utenfor tidsvinduet (09:00–21:30) legges de i kø: «De sendes i morgen kl 09:00» / «7 SMS venter og går ut i morgen kl 09:00.»; mer enn 50 om dagen, over 100 kunder og uteblitt svar: del 4d–4h; feil fra backend vises under knappene; «Skjul» → én linje med «Vis»; Gratis: ingen del og ingen henting; ikke aktiv / tom liste uten noe sendt /
// fra = i dag / feil → ingenting; Lag story → Borte lagrer perioden (POST /periode). Chromium 320/375 × mørk/lys + 1280 + WebKit 375 (for-push: Docker).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium, webkit } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { installerForDuDrarMock, fddData, kundeId, laasNaa, osloIdag, pluss, osloIso, eksempel, kunde, FDD_NAVN, FDD_UKER } from './fixtures/for-du-drar.mjs';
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
// Fast tid: onsdag 16.12.2026 kl. 10:00 i Oslo, i testdataene, nettleseren og story-mocken (25.12.2026). Med dagens dato var vakta rød
// sent i måneden, når det var færre enn sju ledige dager igjen å velge i Borte-kalenderen.
const NAA = '2026-12-16T09:00:00.000Z'; laasNaa(NAA);
const VEKST = vekst({ sidemal: 'v2', page_status: 'live', publisert_at: new Date(Date.parse(NAA) - 3 * 864e5).toISOString() });
const MND = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];
const spenn = (a, b) => a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}.–${+b.slice(8)}. ${MND[+b.slice(5, 7) - 1]}` : `${+a.slice(8)}. ${MND[+a.slice(5, 7) - 1]} – ${+b.slice(8)}. ${MND[+b.slice(5, 7) - 1]}`;
const IDAG = osloIdag(), DM = `${+IDAG.slice(8)}.${+IDAG.slice(5, 7)}`;   // «17.12»

async function apne({ bredde = 375, tema = 'dark', motor = 'chromium', billing = VEKST, data = fddData(), feilGet = 0, hoyde = 800, story = false, mobil = bredde < 768, fdd = {} } = {}) {
  const nett = motor === 'webkit' ? (wk ||= await webkit.launch()) : br;
  const ctx = await nett.newContext({ viewport: { width: bredde, height: hoyde }, deviceScaleFactor: 2, acceptDownloads: true, hasTouch: mobil, isMobile: mobil && motor === 'chromium' });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  await ctx.addInitScript(() => { const fs = typeof FontFaceSet !== 'undefined' && FontFaceSet.prototype; if (!fs || fs.__telt) return; const o = fs.load; fs.__telt = true;
    fs.load = function (f, ...a) { if (f === '') try { top.__tomFontLoad = (top.__tomFontLoad || 0) + 1; } catch (_) {} return o.call(this, f, ...a); }; });
  const page = await ctx.newPage(), errs = []; let wkFont = 0; await page.clock.setFixedTime(NAA);
  page.on('pageerror', async e => {
    if (KJENT_JS.test(e.message)) return;
    if (/^(SyntaxError: )?The string did not match the expected pattern\.$/.test(e.message) && ++wkFont <= await page.evaluate(() => window.__tomFontLoad || 0).catch(() => 0)) return;
    errs.push(e.message);
  });
  const ds = await installerDinSideMock(page, { billing, ...(story ? { story: { scenario: 'vanlig', borteMock: true, nu: new Date(NAA) } } : {}) });
  if (story) await page.route(u => new URL(u).pathname === '/api/dashboard/hours', r => r.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify([0, 1, 2, 3, 4, 5, 6].map(wd => ({ weekday: wd, is_closed: wd === 0, open_time: '10:00', close_time: '18:00', breaks: [] }))) }));
  const m = await installerForDuDrarMock(page, data, { feil: feilGet, ...fdd });
  await page.goto(URL0, { waitUntil: 'networkidle' }); await page.waitForTimeout(500);
  // prod(): det mockens sikkerhetsnett har stoppet på vei til trybarberhq.com (alt under /api/ svarer mocken på — ingenting når prod)
  return { ctx, page, errs, m, prod: () => ds.stoppet, trykk: s => (mobil && motor === 'chromium') ? page.tap(s) : page.click(s) };
}
const seksjon = page => page.evaluate(() => { const s = document.getElementById('forDuDrar'); return s && !s.hidden ? s.textContent.replace(/\s+/g, ' ').trim() : null; });   // textContent: overskriften uten CSS-versaler
const deler = page => page.evaluate(() => { const s = document.getElementById('forDuDrar'); if (!s || s.hidden) return null; const g = id => document.getElementById(id), t = id => g(id).textContent.trim();
  return { h: t('fddH'), skjul: t('fddSkjul'), tekst: t('fddTekst'), melding: g('fddMelding').hidden ? null : t('fddMeldingTekst'), rader: g('fddListe').children.length,
    uten: s.querySelector('.fdd-uten')?.textContent || '', knapp: g('fddSend')?.textContent || '', av: !!g('fddSend')?.disabled, spm: s.querySelector('.fdd-spm')?.textContent || '',
    bekr: [...s.querySelectorAll('.fdd-bekreft button')].map(b => b.textContent + (b.disabled ? ' (av)' : '')), feil: s.querySelector('.fdd-bekreft .fld-err')?.textContent || '',
    sendt: s.querySelector('.fdd-sendt-linje:not(.fdd-ko):not(.fdd-ikke):not(.fdd-status)')?.textContent || '', ko: s.querySelector('.fdd-ko')?.textContent || '', ikke: s.querySelector('.fdd-ikke')?.textContent || '', skjult: s.classList.contains('fdd-skjult'), hoyde: Math.round(s.getBoundingClientRect().height),
    sammeLinje: Math.abs(g('fddH').getBoundingClientRect().top - g('fddSkjul').getBoundingClientRect().top) <= 8 }; });
const rader = page => page.$$eval('#forDuDrar .fdd-rad', r => r.map(x => ({ id: x.dataset.id, navn: x.querySelector('.up-name').textContent, sist: x.querySelector('.fdd-sist')?.textContent || '', valgt: x.getAttribute('aria-checked') === 'true' })));
const farge = (page, v) => page.evaluate(v => { const x = document.createElement('span'); x.style.color = `var(${v})`; document.getElementById('forDuDrar').appendChild(x);   // --uke-* bor på seksjonen
  const c = getComputedStyle(x).color; x.remove(); return c; }, v);
const status = page => page.evaluate(() => document.querySelector('#forDuDrar .fdd-status')?.textContent || '');
const sender = m => m.poster.filter(p => p.sti === '/send');
// Ny henting av Oversikt (som når appen kommer i forgrunnen: friskOpp → lastPanel). Ikke fanebytte: en fane som er hentet de siste
// 30 s, hentes ikke på nytt ved bytte (kallbudsjettet, 21.12.2026).
const hentPaaNytt = async page => { await page.evaluate(() => lastPanel('oversikt', true)); await page.waitForTimeout(500); };
const bilder = [];
async function bilde(page, navn, tekst) {
  await page.evaluate(() => { const s = document.getElementById('forDuDrar'); const a = (s && !s.hidden ? s : document.getElementById('ovsIdag')); window.scrollTo(0, Math.max(0, a.getBoundingClientRect().top + scrollY - 110)); });
  await page.mouse.move(0, 0); await page.waitForTimeout(120); const fil = `${OUT}/${navn}.png`; await page.screenshot({ path: fil }); bilder.push({ fil, tekst });
}

// ── 0. Under én uke siden sist (24.12.2026): dager i stedet for uker, entall, «Var her i dag», aldri farge på tallet ──
for (const [bredde, tema] of [[320, 'dark'], [375, 'dark'], [320, 'light'], [375, 'light']]) {
  const dagerSiden = [51, 7, 6, 5, 1, 0], data = fddData({ antall: 6, eget: { 3: 1, 4: 1, 5: 2 } });
  data.kunder.forEach((k, i) => { k.siste_besok = pluss(osloIdag(), -dagerSiden[i]); });
  const { ctx, page, errs, prod } = await apne({ bredde, tema, data });
  const r = (await rader(page)).map(x => x.sist);
  sjekk(JSON.stringify(r) === JSON.stringify(['7 uker siden sist', '1 uke siden sist', '6 dager siden sist', '5 dager siden sist · pleier hver uke', '1 dag siden sist · pleier hver uke', 'Var her i dag · pleier hver 2.']), `0 ${bredde} ${tema}: uker fra 7 dager, dager under, «1 dag», «Var her i dag»`, JSON.stringify(r));
  const f = await page.$$eval('#forDuDrar .fdd-sist', e => e.slice(2).map(x => [x.children.length, getComputedStyle(x).color].join()));
  sjekk(new Set(f).size === 1 && f[0] === '0,' + await farge(page, '--mut'), `0 ${bredde} ${tema}: ingen farge på dagene`, f.join(' | '));
  sjekk(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !errs.length && !prod().length, `0 ${bredde} ${tema}: ingen overflyt, JS-feil eller prod-kall`, errs.join(' | '));
  await page.evaluate(() => { const l = document.getElementById('fddListe'); scrollTo(0, l.getBoundingClientRect().top + scrollY - 190); }); await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/TESTDATA-dager-${bredde}-${tema}.png` }); await ctx.close();
}
// ── 1. Vekst, 7 kunder + 2 uten ja til SMS: delen, meldingen, lista, haken, knappen, bekreftelsen, sendingen ──
{
  const data = fddData({ antall: 7, uten: 2, eget: { 0: 10, 3: 5, 6: 1 } }), per = data.periode;
  data.kunder[1].intervall_dager = 70;   // intervall_dager alene (eget_intervall_uker null) skal IKKE vises
  data.sms.eksempel = 'Hei Ola! Denne teksten er satt sammen av backend. trybarberhq.com/grand-barber';   // skal vises ordrett
  const { ctx, page, errs, m, prod, trykk } = await apne({ data, hoyde: 1100 });
  const t = await deler(page);
  sjekk(t && t.h === 'Før du drar' && t.skjul === 'Skjul' && t.tekst === `Du er borte ${spenn(per.fra, per.til)}. Disse pleier å klippe seg omtrent nå og har ikke booket.`,
    'overskrift, «Skjul», teksten med perioden', JSON.stringify(t));
  const plass = await page.evaluate(() => { const s = document.getElementById('forDuDrar'), f = [...s.parentNode.children].filter(x => x.classList.contains('ovs-sek') && !x.hidden);
    return { før: f[f.indexOf(s) - 1]?.id, ramme: getComputedStyle(s).borderTopWidth + '/' + getComputedStyle(s).borderLeftWidth + '/' + getComputedStyle(s).backgroundColor }; });
  sjekk(plass.før === 'ovsIdag' && plass.ramme.startsWith('0px/0px/rgba(0, 0, 0, 0)'), 'under I DAG, uten ramme eller flate', JSON.stringify(plass));
  // Meldingen de får
  const mld = await page.evaluate(() => { const p = document.getElementById('fddMeldingTekst'), c = getComputedStyle(p); return { l: document.getElementById('fddMeldingL').textContent, strek: c.borderLeftWidth + ' ' + c.borderLeftStyle, boks: c.backgroundColor + '/' + c.borderTopWidth }; });
  sjekk(t.melding === data.sms.eksempel && mld.l === 'Meldingen de får' && mld.strek === '1px solid' && mld.boks === 'rgba(0, 0, 0, 0)/0px',
    '«Meldingen de får»: backendens tekst (sms.eksempel) ordrett, tynn strek til venstre, ingen boks', JSON.stringify({ ...mld, tekst: t.melding }));
  const borte = await page.evaluate(() => ({ endre: !!document.getElementById('fddEndre') || [...document.querySelectorAll('#forDuDrar button, #forDuDrar a')].some(b => b.textContent.trim() === 'Endre'),
    ark: !!document.getElementById('fddArk'), sms: document.querySelectorAll('#forDuDrar a[href^="sms:"]').length, radknapp: document.querySelectorAll('#forDuDrar .fdd-rad button, #forDuDrar .fdd-rad a, #forDuDrar .fdd-send').length,
    visAlle: !!document.getElementById('fddMer'), tlf: /\+47/.test(document.getElementById('forDuDrar').textContent) }));
  sjekk(!borte.endre && !borte.ark && !borte.sms && !borte.radknapp && !borte.visAlle && !borte.tlf, 'ingen «Endre», ikke noe ark, ingen «Send» per rad, ingen sms:-lenke, ingen «Vis alle», ingen telefonnumre', JSON.stringify(borte));
  // Lista
  let r = await rader(page);
  sjekk(r.length === 7 && r[0].navn === 'Jonas Berg' && r[1].sist === `${FDD_UKER[1]} uker siden sist` && r.every(x => x.valgt), `alle 7 vises, navn + «${FDD_UKER[1]} uker siden sist», alle er valgt`, JSON.stringify(r));
  sjekk(r[0].sist === `${FDD_UKER[0]} uker siden sist · pleier hver 10.` && r[3].sist === `${FDD_UKER[3]} uker siden sist · pleier hver 5.` && r[6].sist === `${FDD_UKER[6]} uker siden sist · pleier hver uke`,
    'eget intervall fra backend (eget_intervall_uker): «8 uker siden sist · pleier hver 10.»; uten eget intervall bare «N uker siden sist»', JSON.stringify(r.map(x => x.sist)));
  const MUT0 = await farge(page, '--mut');
  // Bare tallet har farge (uker i testdataene: 8 7 6 6 5 5 4) — resten av linja er dempet, også «· pleier hver 10.»
  const tall = await page.$$eval('#forDuDrar .fdd-sist', e => e.map(x => { const t = x.querySelector('.fdd-uker'); return { uker: +t.textContent, farge: getComputedStyle(t).color, resten: getComputedStyle(x).color, barn: x.children.length, str: getComputedStyle(x).fontSize, vekt: getComputedStyle(t).fontWeight === getComputedStyle(x).fontWeight }; }));
  const GUL = await farge(page, '--uke-gul'), ORANSJE = await farge(page, '--uke-oransje'), ROD = await farge(page, '--bad');
  sjekk(tall.every(x => x.farge === (x.uker >= 8 ? ROD : x.uker >= 6 ? ORANSJE : x.uker >= 4 ? GUL : MUT0)), 'tallet: 4–5 uker gult, 6–7 oransje, 8 eller mer rødt (dashbordets --bad)', JSON.stringify(tall.map(x => x.uker + ' ' + x.farge)));
  sjekk(tall.every(x => x.resten === MUT0 && x.barn === 1 && x.str === '12.5px' && x.vekt) && new Set([GUL, ORANSJE, ROD, MUT0]).size === 4, 'bare tallet er farget: resten av linja («uker siden sist · pleier hver 10.») er dempet, samme størrelse og vekt', JSON.stringify(tall[0]));
  const stil = await page.$eval('#forDuDrar .fdd-rad', x => { const h = x.querySelector('.fdd-hake'), c = getComputedStyle(h), q = h.getBoundingClientRect(), rq = x.getBoundingClientRect(), i = h.querySelector('svg');
    return { rad: getComputedStyle(x).borderTopStyle + ' ' + x.classList.contains('up-row') + ' ' + x.tagName + ' ' + x.getAttribute('role'), radH: Math.round(rq.height), radius: c.borderRadius, b: Math.round(q.width) + '×' + Math.round(q.height),
      hoyre: Math.round(rq.right - q.right), flate: c.backgroundColor, hake: getComputedStyle(i).stroke, ikon: !!i.querySelector('use[href$="#hake"]'), venstreForNavn: q.left > x.querySelector('.up-name').getBoundingClientRect().right - 1 }; });
  const INFO = await farge(page, '--info'), MUT = await farge(page, '--mut');
  sjekk(stil.rad === 'solid true BUTTON checkbox' && stil.radH >= 44, 'raden er Oversikts rad (.up-row, hårlinje), en knapp med role=checkbox, ≥ 44 px', JSON.stringify(stil));
  sjekk(stil.radius === '50%' && stil.b === '22×22' && stil.hoyre === 0 && stil.venstreForNavn && stil.ikon, 'haken: rund, 22 px, helt til høyre i raden', JSON.stringify(stil));
  sjekk(stil.flate !== 'rgba(0, 0, 0, 0)' && stil.hake === INFO, 'valgt: svak aksentflate og hake i aksent (som tilleggene i bookingflyten)', JSON.stringify({ ...stil, INFO }));
  sjekk(t.uten === '2 kunder til har ikke sagt ja til SMS.' && await page.$eval('#forDuDrar .fdd-uten', (p, mut) => getComputedStyle(p).color === mut && p.getBoundingClientRect().top > document.querySelector('#fddListe').getBoundingClientRect().bottom - 1, MUT),
    '«2 kunder til har ikke sagt ja til SMS.» — dempet, under lista', t.uten);
  const knapp = await page.$eval('#fddSend', b => { const c = getComputedStyle(b), q = b.getBoundingClientRect(), s = document.getElementById('forDuDrar').getBoundingClientRect(); return { bg: c.backgroundColor, h: Math.round(q.height), full: Math.round(q.width) === Math.round(s.width),
    sist: !b.nextElementSibling, antall: document.querySelectorAll('#forDuDrar .btn').length, kl: b.classList.contains('btn') }; });
  sjekk(t.knapp === 'Send til 7 kunder' && knapp.bg === 'rgb(255, 255, 255)' && knapp.h >= 46 && knapp.full && knapp.sist && knapp.antall === 1 && knapp.kl,
    'nederst ÉN hvit knapp «Send til 7 kunder» (dashbordets .btn, full bredde, ≥ 46 px)', JSON.stringify({ ...knapp, tekst: t.knapp }));
  // Trykk på en rad tar kunden ut
  await trykk('#forDuDrar .fdd-rad >> nth=2'); await page.waitForTimeout(120);
  r = await rader(page);
  const ute = await page.$eval('#forDuDrar .fdd-rad >> nth=2', x => { const h = x.querySelector('.fdd-hake'); return { flate: getComputedStyle(h).backgroundColor, hake: getComputedStyle(h.querySelector('svg')).stroke, navn: getComputedStyle(x.querySelector('.up-name')).color }; });
  sjekk(!r[2].valgt && r.filter(x => x.valgt).length === 6 && ute.flate === 'rgba(0, 0, 0, 0)' && ute.hake === 'rgba(0, 0, 0, 0)' && ute.navn === MUT && (await deler(page)).knapp === 'Send til 6 kunder',
    'trykk på en rad tar kunden ut: tom ring, dempet navn, knappen «Send til 6 kunder»', JSON.stringify({ ute, knapp: (await deler(page)).knapp }));
  sjekk(m.poster.length === 0, 'å ta ut en kunde sender ingenting til backend', JSON.stringify(m.poster));
  await trykk('#forDuDrar .fdd-rad >> nth=2'); await page.waitForTimeout(120);
  sjekk((await rader(page)).every(x => x.valgt) && (await deler(page)).knapp === 'Send til 7 kunder', 'nytt trykk tar kunden inn igjen');
  await trykk('#forDuDrar .fdd-rad >> nth=4'); await page.waitForTimeout(120);   // Sander tas ut før sending
  // Bekreftelsen
  await trykk('#fddSend'); await page.waitForTimeout(150);
  let d = await deler(page);
  sjekk(d.spm === 'Sende SMS til 6 kunder nå?' && d.bekr.join('|') === 'Avbryt|Send' && !d.knapp && sender(m).length === 0 && await page.$eval('#forDuDrar .fdd-bekreft', b => b.hasAttribute('data-bekreftelse')),
    'bekreftelsen i siden: «Sende SMS til 6 kunder nå?» med «Avbryt» og «Send» — ingenting sendt ennå', JSON.stringify(d));
  sjekk((await page.$$eval('#forDuDrar .fdd-bekreft button', b => b.map(x => Math.round(x.getBoundingClientRect().height)))).every(h => h >= 44), 'bekreftelsen: knappene ≥ 44 px');
  await trykk('#forDuDrar [data-fdd="avbryt"]'); await page.waitForTimeout(120);
  d = await deler(page);
  sjekk(d.knapp === 'Send til 6 kunder' && !d.spm && sender(m).length === 0 && await page.evaluate(() => document.activeElement?.id === 'fddSend'), '«Avbryt»: knappen er tilbake (fokus på den), ingenting sendt', JSON.stringify(d));
  await trykk('#fddSend'); await page.waitForTimeout(120);
  await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(700);
  const s = sender(m), ventet = [0, 1, 2, 3, 5, 6].map(kundeId);
  sjekk(s.length === 1 && s[0].metode === 'POST' && JSON.stringify(s[0].body) === JSON.stringify({ customer_ids: ventet }), '«Send»: POST /send { customer_ids } ÉN gang, med de seks valgte (ikke den som ble tatt ut)', JSON.stringify(s));
  d = await deler(page); r = await rader(page);
  sjekk(d.sendt === `Sendt til 6 kunder ${DM}` && await page.$eval('#forDuDrar .fdd-sendt-linje:not(.fdd-ko):not(.fdd-ikke)', (p, mut) => getComputedStyle(p).color === mut, MUT), `etterpå: «Sendt til 6 kunder ${DM}», dempet`, d.sendt);
  sjekk(r.length === 1 && r[0].navn === FDD_NAVN[4] && !r[0].valgt && d.knapp === 'Velg hvem som skal få SMS' && d.av, 'den som ble tatt ut står igjen, fortsatt ikke valgt — knappen sier «Velg hvem som skal få SMS» og er av', JSON.stringify({ r, knapp: d.knapp }));
  const graa = await page.$eval('#fddSend', b => { const c = getComputedStyle(b); return { opacity: c.opacity, peker: c.cursor, h: Math.round(b.getBoundingClientRect().height) }; });
  await page.$eval('#fddSend', b => b.click()); await page.waitForTimeout(100);   // et trykk gjør ingenting
  sjekk(graa.opacity === '0.4' && graa.peker === 'default' && graa.h >= 46 && !(await deler(page)).spm && sender(m).length === 1, 'ingen valgt: knappen er grå (dashbordets .btn:disabled) og ikke trykkbar — ingen bekreftelse, ingenting sendes', JSON.stringify(graa));
  await trykk('#forDuDrar .fdd-rad'); await trykk('#fddSend'); await page.waitForTimeout(150);
  sjekk((await deler(page)).spm === 'Sende SMS til 1 kunde nå?', 'entall: «Sende SMS til 1 kunde nå?»', (await deler(page)).spm);
  sjekk(errs.length === 0 && prod().length === 0, '1 ingen JS-feil, ingen kall mot prod', errs.concat(prod()).join(' | '));
  await ctx.close();
}
// ── 2. Alle sendt → bare «Sendt til 7 kunder 17.12»; nye kunder senere vises med samme knapp ──
{
  const { ctx, page, errs, m, trykk } = await apne({ data: fddData({ antall: 7, uten: 2 }), hoyde: 1100 });
  const per = m.data.periode;
  await trykk('#fddSend'); await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(700);
  let d = await deler(page);
  sjekk(d && d.sendt === `Sendt til 7 kunder ${DM}` && d.rader === 0 && !d.knapp && !d.spm && d.melding === null && !d.uten && d.tekst === `Du er borte ${spenn(per.fra, per.til)}.` && d.skjul === 'Skjul',
    'alle sendt: «Sendt til 7 kunder 17.12», ingen liste, ingen knapp, ingen melding', JSON.stringify(d));
  sjekk(JSON.stringify(sender(m)[0].body.customer_ids) === JSON.stringify([0, 1, 2, 3, 4, 5, 6].map(kundeId)), 'alle sju id-ene ble sendt');
  // To nye kunder kommer på lista senere
  m.data = { ...m.data, antall: 9, kunder: m.data.kunder.concat([kunde(7), kunde(8)]) };   // de sju sendte står med status sendt
  await hentPaaNytt(page);
  d = await deler(page); const r = await rader(page);
  sjekk(d.rader === 2 && r[0].navn === FDD_NAVN[7] && r.every(x => x.valgt) && d.knapp === 'Send til 2 kunder' && d.sendt === `Sendt til 7 kunder ${DM}` && d.melding === m.data.sms.eksempel,
    'nye kunder senere: vises valgt, med samme knapp «Send til 2 kunder» — «Sendt til 7 kunder» står under', JSON.stringify({ d, r }));
  sjekk(await page.evaluate(() => { const k = document.getElementById('fddSend').getBoundingClientRect(), s = document.querySelector('#forDuDrar .fdd-sendt-linje').getBoundingClientRect(); return s.top >= k.bottom; }), '«Sendt til …» står under knappen');
  sjekk(!(await page.evaluate(n => document.getElementById('forDuDrar').textContent.includes(n), FDD_NAVN[0])), 'de som har fått SMS-en står ikke lenger på lista');
  await trykk('#fddSend'); await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(700);
  d = await deler(page);
  sjekk(sender(m).length === 2 && JSON.stringify(sender(m)[1].body.customer_ids) === JSON.stringify([7, 8].map(kundeId)) && d.sendt === `Sendt til 9 kunder ${DM}` && d.rader === 0, 'andre sending: bare de to nye, «Sendt til 9 kunder»', JSON.stringify({ d, s: sender(m) }));
  sjekk(errs.length === 0, '2 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// 2b: utenfor tidsvinduet (09:00–21:30) → SMS-ene legges i kø og sendes når det åpner
{
  const { ctx, page, errs, m, trykk } = await apne({ data: fddData({ antall: 3, apner: osloIso(pluss(IDAG, 1), '09:00') }) });
  await trykk('#fddSend'); await page.waitForTimeout(120);
  sjekk((await deler(page)).spm === 'Sende SMS til 3 kunder? De sendes i morgen kl 09:00.', 'utenfor tidsvinduet: «Sende SMS til 3 kunder? De sendes i morgen kl 09:00.»', (await deler(page)).spm);
  await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(700);
  const d = await deler(page);
  sjekk(d && d.ko === '3 SMS venter og går ut i morgen kl 09:00.' && !d.sendt && d.rader === 0 && !d.knapp && sender(m).length === 1, 'etterpå: «3 SMS venter og går ut i morgen kl 09:00.» (dempet), ikke «Sendt til»', JSON.stringify(d));
  m.data.kunder.forEach(k => { k.status = 'sendt'; k.sendt_at = NAA; }); m.data = { ...m.data, sms: { ...m.data.sms, vindu: { ...m.data.sms.vindu, apent: true, apner: null } } };
  await hentPaaNytt(page);
  sjekk((await deler(page)).sendt === `Sendt til 3 kunder ${DM}` && !(await deler(page)).ko, 'når køen er sendt: «Sendt til 3 kunder»', JSON.stringify(await deler(page)));
  sjekk(errs.length === 0, '2b ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{   // vinduet åpner senere i dag → «kl 09:00» uten «i morgen»
  const { ctx, page, errs, trykk } = await apne({ data: fddData({ antall: 2, apner: osloIso(IDAG, '09:00') }) });
  await trykk('#fddSend'); await page.waitForTimeout(120);
  sjekk((await deler(page)).spm === 'Sende SMS til 2 kunder? De sendes kl 09:00.', 'vinduet åpner i dag: «De sendes kl 09:00.»', (await deler(page)).spm);
  sjekk(errs.length === 0, '2c ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{   // en av de valgte har booket i mellomtiden → backend hopper over ham, og han går ut av lista
  const { ctx, page, errs, trykk } = await apne({ data: fddData({ antall: 3 }), fdd: { hoppOver: [1] } });
  await trykk('#fddSend'); await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(700);
  const d = await deler(page);
  sjekk(d && d.sendt === `Sendt til 2 kunder ${DM}` && d.rader === 0 && !d.ko, 'hoppet over (har booket): teller ikke som sendt og står ikke på lista', JSON.stringify(d));
  sjekk(errs.length === 0, '2d ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{   // SMS-en kunne ikke sendes til én (ugyldig nummer), og én står i kø fordi dagens grense er nådd
  const { ctx, page, errs, trykk } = await apne({ data: fddData({ antall: 4 }), fdd: { kunneIkke: [1], koGrunn: [2, 'dagstak'] } });
  await trykk('#fddSend'); await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(700);
  const d = await deler(page), r = await rader(page);
  sjekk(d && !d.sendt && d.ko === '2 SMS er sendt. 1 venter og går ut i morgen.' && d.ikke === 'Kunne ikke sendes til 1 kunde', 'blandet utfall: «2 SMS er sendt. 1 venter og går ut i morgen.» (dagstak), «Kunne ikke sendes til 1 kunde»', JSON.stringify(d));
  sjekk(r.length === 1 && r[0].navn === FDD_NAVN[1] && d.knapp === 'Send til 1 kunde', 'den SMS-en ikke kunne sendes til, står på lista igjen (backend: klar)', JSON.stringify(r));
  sjekk(errs.length === 0, '2d2 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// 2e: fargegrensene (3 · 4 · 5 · 6 · 7 · 8 · 12 uker) og kontrasten mot bakgrunnen i mørk og lys modus
const KONTRAST = {};
for (const tema of ['dark', 'light']) {
  const data = fddData({ antall: 7 }); [12, 8, 7, 6, 5, 4, 3].forEach((u, i) => { data.kunder[i].siste_besok = pluss(IDAG, -(u * 7 + 1)); });
  data.kunder[6].eget_intervall_uker = 4; data.kunder[6].intervall_dager = 28;
  const { ctx, page, errs } = await apne({ tema, data, hoyde: 1100 });
  const t = await page.$$eval('#forDuDrar .fdd-sist', e => { const lys = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bg = lys(getComputedStyle(document.body).backgroundColor);
    return e.map(x => { const n = x.querySelector('.fdd-uker'), f = lys(getComputedStyle(n).color); return { uker: +n.textContent, kl: n.className.replace('fdd-uker', '').trim(), kontrast: +((Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05)).toFixed(2), tekst: x.textContent }; }); });
  sjekk(t.map(x => x.uker + ':' + x.kl).join(' ') === '12:fdd-u-rod 8:fdd-u-rod 7:fdd-u-oransje 6:fdd-u-oransje 5:fdd-u-gul 4:fdd-u-gul 3:', `${tema}: grensene — 3 uker ingen farge, 4–5 gul, 6–7 oransje, 8 og 12 rød`, JSON.stringify(t));
  sjekk(t[6].tekst === '3 uker siden sist · pleier hver 4.', `${tema}: under 4 uker står tallet dempet som resten`, t[6].tekst);
  const k = { gul: t[5].kontrast, oransje: t[3].kontrast, rod: t[1].kontrast }; KONTRAST[tema] = k;
  sjekk(k.gul >= 4.5 && k.oransje >= 4.5 && k.rod >= 4.5, `${tema}: gul, oransje og rød har kontrast ≥ 4,5:1 mot bakgrunnen`, JSON.stringify(k));
  sjekk(errs.length === 0, `2e (${tema}) ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
console.log('kontrast mot bakgrunnen — mørk: ' + JSON.stringify(KONTRAST.dark) + ' · lys: ' + JSON.stringify(KONTRAST.light));
// ── 3. Linja om SMS-samtykke: entall, og ingen linje ved 0 ──
for (const [uten, tekst] of [[1, '1 kunde til har ikke sagt ja til SMS.'], [0, '']]) {
  const { ctx, page, errs } = await apne({ data: fddData({ antall: 1, uten }) });
  const d = await deler(page);
  sjekk(d && d.uten === tekst && d.knapp === 'Send til 1 kunde', `uten_samtykke ${uten}: «${tekst || '(ingen linje)'}», knappen «Send til 1 kunde»`, JSON.stringify(d));
  sjekk(errs.length === 0, `3 (${uten}) ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
// ── 4. Feil og venting ──
{   // backend avviser med en grunn
  const { ctx, page, errs, m, trykk } = await apne({ data: fddData({ antall: 3 }), fdd: { sendFeil: { status: 409, error: 'Du har brukt opp SMS-ene for denne måneden.' } } });
  await trykk('#fddSend'); await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(500);
  let d = await deler(page);
  sjekk(d.feil === 'Du har brukt opp SMS-ene for denne måneden.' && d.bekr.join('|') === 'Avbryt|Send' && d.rader === 3 && !d.sendt, 'feil fra backend vises med grunnen under knappene — lista står, ingenting er merket sendt', JSON.stringify(d));
  sjekk(await page.$eval('#forDuDrar .fdd-bekreft .fld-err', p => p.getAttribute('role') === 'alert' && p.getBoundingClientRect().top >= document.querySelector('#forDuDrar .at-bekr-knapper').getBoundingClientRect().bottom), 'feilen står under knappene (role=alert)');
  await trykk('#forDuDrar [data-fdd="avbryt"]'); await page.waitForTimeout(100);
  d = await deler(page);
  sjekk(d.knapp === 'Send til 3 kunder' && !d.feil && sender(m).length === 1, '«Avbryt» etter feil: knappen tilbake, feilen borte');
  sjekk(errs.length === 0, '4a ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{   // 500 uten grunn
  const { ctx, page, errs, trykk } = await apne({ data: fddData({ antall: 3 }), fdd: { sendFeil: { status: 500 } } });
  await trykk('#fddSend'); await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(500);
  const d = await deler(page);   // 5xx: SMS-er kan ha gått ut før feilen → lista leses på nytt før noe sies (24.12.2026)
  sjekk(await status(page) === 'Noe gikk galt. Ingen SMS er sendt.' && d.rader === 3 && d.knapp === 'Send til 3 kunder' && !d.sendt, '500: lista hentes på nytt, og sier at ingenting er sendt', JSON.stringify({ d, s: await status(page) }));
  sjekk(errs.length === 0, '4b ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{   // mens kallet går: «Sender …», knappene av, radene låst, ett kall
  const { ctx, page, errs, m, trykk } = await apne({ data: fddData({ antall: 3 }), fdd: { sendVent: 900 } });
  await trykk('#fddSend'); await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(150);
  let d = await deler(page);
  sjekk(d.bekr.join('|') === 'Avbryt (av)|Sender … (av)', 'mens kallet går: «Sender …», begge knappene av', JSON.stringify(d.bekr));
  await page.evaluate(() => { document.querySelector('#forDuDrar .fdd-rad').click(); document.querySelector('#forDuDrar [data-fdd="ja"]').click(); fddSendNaa(); });
  sjekk((await rader(page)).every(x => x.valgt), 'mens kallet går: radene kan ikke endres');
  await page.waitForTimeout(1300);
  d = await deler(page);
  sjekk(sender(m).length === 1 && sender(m)[0].body.customer_ids.length === 3 && d.sendt === `Sendt til 3 kunder ${DM}`, 'ÉTT kall selv med flere trykk, og «Sendt til 3 kunder» etterpå', JSON.stringify({ n: sender(m).length, d }));
  sjekk(errs.length === 0, '4c ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 4d–4h (24.12.2026). Taket på 50 om dagen, over 100 kunder, og svar som uteblir. ──
const send = async (page, trykk) => { await trykk('#fddSend'); await page.waitForTimeout(100); const spm = (await deler(page)).spm; await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(900); return spm; };
const ukjent = page => page.evaluate(() => { const b = document.querySelector('#forDuDrar [data-fdd="sjekk"]'); return b ? { t: document.querySelector('#forDuDrar .fdd-spm').textContent, b: b.textContent, send: !!document.getElementById('fddSend') || !!document.querySelector('#forDuDrar [data-fdd="ja"]') } : null; });
for (const [bredde, tema] of [[320, 'dark'], [375, 'dark'], [375, 'light']]) {   // 4d: 120 kunder → to kall, 50 sendt i dag, 70 i kø
  const { ctx, page, errs, m, trykk } = await apne({ bredde, tema, data: fddData({ antall: 120 }), fdd: { tak: 50 } }), t = `4d ${bredde} ${tema}`;
  await trykk('#fddSend'); await page.waitForTimeout(100); await page.evaluate(() => document.getElementById('fddFot').scrollIntoView({ block: 'center' })); await page.waitForTimeout(100); await page.screenshot({ path: `${OUT}/TESTDATA-spm-120-${bredde}-${tema}.png` });
  sjekk((await deler(page)).spm === 'Sende SMS til 120 kunder? Opptil 50 går ut i dag, resten de neste dagene.', `${t}: spørsmålet sier hvor mange i dag og hvor mange som venter`, (await deler(page)).spm);
  await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(1200); const d = await deler(page), kall = sender(m).map(p => p.body.customer_ids.length);
  sjekk(kall.join() === '100,20' && new Set(sender(m).flatMap(p => p.body.customer_ids)).size === 120, `${t}: to kall (100 + 20), hver kunde én gang`, kall.join());
  sjekk(d.ko === '50 SMS er sendt. 70 venter og går ut de neste dagene.' && !d.sendt && d.rader === 0, `${t}: «50 SMS er sendt. 70 venter …», aldri «Sendt til 120»`, JSON.stringify(d));
  await page.evaluate(() => document.getElementById('fddFot').scrollIntoView({ block: 'center' })); await page.waitForTimeout(100); await page.screenshot({ path: `${OUT}/TESTDATA-ko-${bredde}-${tema}.png` });
  sjekk(!errs.length && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: ingen JS-feil eller overflyt`, errs.join(' | ')); await ctx.close();
}
{   // 4e: backend rakk 40 av 60 på ett kall → 10 til i dag, 10 i morgen. Etter ny lasting påstår vi ikke mer enn vi vet.
  const { ctx, page, errs, trykk } = await apne({ data: fddData({ antall: 60 }), fdd: { frist: 40 } });
  const spm = await send(page, trykk); sjekk(spm === 'Sende SMS til 60 kunder? Opptil 50 går ut i dag, resten de neste dagene.', '4e spørsmålet', spm);
  sjekk((await deler(page)).ko === '40 SMS er sendt. 20 venter og går ut i dag og i morgen.', '4e: 40 sendt, 20 venter', (await deler(page)).ko);
  await page.evaluate(() => { _fddSist = null; _fdd.kunder.filter(k => k.status === 'i_ko').slice(5).forEach(k => { _fdd.kunder.splice(_fdd.kunder.indexOf(k), 1); }); tegnForDuDrar(); });
  sjekk((await deler(page)).ko === '40 SMS er sendt. 5 venter og går ut så snart det går.', '4e: ukjent grunn → «så snart det går»', (await deler(page)).ko); sjekk(!errs.length, '4e ingen JS-feil', errs.join()); await ctx.close();
}
{   // 4f: barberen drar snart. 2 dager igjen (i dag + i morgen) gir plass til 100. Drar i morgen og dagens grense nådd → ikke noe «Send».
  let a = await apne({ data: fddData({ antall: 120, fraOm: 2 }) }); await a.trykk('#fddSend'); await a.page.waitForTimeout(100);
  sjekk(/resten de neste dagene\. Noen rekker ikke å få den før du drar\.$/.test((await deler(a.page)).spm), '4f: sier at noen ikke rekker å få den', (await deler(a.page)).spm);
  await a.page.evaluate(() => [...document.querySelectorAll('#forDuDrar .fdd-rad')].slice(100).forEach(r => r.click())); await a.page.waitForTimeout(100);
  sjekk((await deler(a.page)).spm === 'Sende SMS til 100 kunder? Opptil 50 går ut i dag, resten de neste dagene.', '4f: velger han bort 20 i spørsmålet, forsvinner advarselen', (await deler(a.page)).spm);
  await a.page.evaluate(() => document.querySelectorAll('#forDuDrar .fdd-rad')[100].click()); await a.page.setViewportSize({ width: 320, height: 800 }); for (const b of [320, 375]) { await a.page.setViewportSize({ width: b, height: 800 }); await a.page.evaluate(() => document.getElementById('fddFot').scrollIntoView({ block: 'center' })); await a.page.waitForTimeout(120); await a.page.screenshot({ path: `${OUT}/TESTDATA-rekker-ikke-${b}-dark.png` }); }
  await a.ctx.close();
  a = await apne({ data: fddData({ antall: 53, fraOm: 1, sendt: 50 }) }); await a.trykk('#fddSend'); await a.page.waitForTimeout(100); const d = await deler(a.page);
  sjekk(d.spm === 'Flere SMS rekker ikke å gå ut før du drar.' && d.bekr.join() === 'Avbryt', '4f: drar i morgen, dagens grense nådd → ikke noe «Send»', JSON.stringify(d)); sjekk(!a.errs.length, '4f ingen JS-feil'); await a.ctx.close();
}
{   // 4g: svaret på kall 2 uteblir, men backend sendte. Lista hentes på nytt og viser det som faktisk er sendt; ingen sendes to ganger.
  const { ctx, page, errs, m, trykk } = await apne({ data: fddData({ antall: 120 }), fdd: { tak: 50, mist: [2] } });
  await send(page, trykk); await page.waitForTimeout(400); const d = await deler(page);
  sjekk(sender(m).length === 2 && await status(page) === 'Noe gikk galt underveis. Dette er det som er sendt nå.' && /^50 SMS er sendt\. 70 venter og går ut/.test(d.ko) && !d.sendt && !(await ukjent(page)), '4g uteblitt svar: fersk liste vises', JSON.stringify({ d, s: await status(page) }));
  sjekk(!errs.length, '4g ingen JS-feil', errs.join()); await ctx.close();
}
for (const bredde of [320, 375]) {   // 4h: både svaret og den nye hentingen uteblir → vi vet ikke. Ikke noe «Send» før lista er lest.
  const { ctx, page, errs, m, trykk } = await apne({ bredde, data: fddData({ antall: 7 }), fdd: { mist: [1] } }); let nede = true;
  await page.route(u => new URL(u).pathname === '/api/dashboard/for-du-drar', r => nede ? r.abort() : r.fallback());
  await send(page, trykk); let u = await ukjent(page);
  sjekk(u && u.t === 'Noe gikk galt. Noen kan ha fått SMS-en.' && u.b === 'Sjekk hva som er sendt' && !u.send, `4h ${bredde}: vet ikke → bare «Sjekk hva som er sendt»`, JSON.stringify(u));
  await page.evaluate(() => document.getElementById('fddFot').scrollIntoView({ block: 'center' })); await page.waitForTimeout(100); await page.screenshot({ path: `${OUT}/TESTDATA-ukjent-${bredde}-dark.png` });
  await hentPaaNytt(page); u = await ukjent(page); sjekk(!!u && !u.send, `4h ${bredde}: en feilet oppfriskning fjerner ikke meldingen`);
  nede = false; await trykk('#forDuDrar [data-fdd="sjekk"]'); await page.waitForTimeout(400); const d = await deler(page);
  sjekk(sender(m).length === 1 && d.sendt === `Sendt til 7 kunder ${DM}` && !(await ukjent(page)), `4h ${bredde}: etter sjekken vises det som er sendt, uten nytt kall`, JSON.stringify(d)); sjekk(!errs.length, `4h ${bredde} ingen JS-feil`, errs.join()); await ctx.close();
}
// ── 5. Gratis: ingen del og ingen henting ──
{
  const data = fddData({ antall: 7, uten: 2 });   // selv om backend skulle svare med alt
  const { ctx, page, errs, m } = await apne({ billing: v2(), data });
  sjekk(await seksjon(page) === null, 'Gratis: ingen «Før du drar»-del');
  sjekk(m.gets === 0, 'Gratis: GET /for-du-drar kalles aldri', m.gets);
  sjekk(!(await page.evaluate(n => document.body.textContent.includes(n), FDD_NAVN[0])), 'Gratis: ingen kundenavn i siden');
  await hentPaaNytt(page);
  sjekk(await seksjon(page) === null && m.gets === 0, 'Gratis: heller ikke etter fanebytte');
  sjekk(errs.length === 0, '5 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{   // Vekst, men svaret gir ikke full tilgang → ingenting (heller ikke et antall)
  const { ctx, page, errs } = await apne({ data: { ...fddData({ antall: 7 }), tilgang: 'ingen' } });
  sjekk(await seksjon(page) === null, 'svar uten tilgang «full»: ingen del');
  sjekk(errs.length === 0, '5b ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 6. Når delen IKKE vises (Vekst) ──
for (const [navn, o] of [['ikke aktiv', { data: fddData({ aktiv: false }) }], ['tom liste, ingenting sendt', { data: fddData({ antall: 0, uten: 2 }) }],
  ['perioden starter i dag', { data: fddData({ antall: 3, fraOm: 0 }) }], ['GET feiler (500)', { feilGet: 500 }]]) {
  const { ctx, page, errs } = await apne(o);
  sjekk(await seksjon(page) === null, `vises ikke: ${navn}`, await seksjon(page));
  sjekk(errs.length === 0, `6 (${navn}) ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
{   // sendt fra før, ingen igjen på lista → linja vises etter ny lasting
  const { ctx, page, errs } = await apne({ data: fddData({ antall: 7, sendt: 7, sendtAt: '2026-12-17T10:15:00.000Z' }) });
  const d = await deler(page);
  sjekk(d && d.sendt === 'Sendt til 7 kunder 17.12' && d.rader === 0 && !d.knapp, 'sendt fra før (etter ny lasting): «Sendt til 7 kunder 17.12» står', JSON.stringify(d));
  sjekk(errs.length === 0, '6b ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 7. Lag story → Borte lagrer perioden: Last ned (kilde lastet_ned) og «Steng dagene» (kilde steng_dagene) ──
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
  sjekk((await deler(page))?.melding === eksempel(fra, til), 'meldingen følger den nye perioden (backendens tekst)');
  sjekk(errs.length === 0, '7 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 8. «Skjul» → én linje med «Vis» ──
{
  const data = fddData({ antall: 7 }), per = data.periode, FOR = `${+per.fra.slice(8)}. ${MND[+per.fra.slice(5, 7) - 1]}`;
  const { ctx, page, errs, m, trykk } = await apne({ data, hoyde: 1100 });
  const aapenH = (await deler(page)).hoyde;
  await trykk('#fddSkjul'); await page.waitForTimeout(200);
  let l = await deler(page);
  sjekk(l && l.h === 'Før du drar' && l.tekst === `7 kunder bør klippe seg før ${FOR}` && l.skjul === 'Vis' && l.sammeLinje, '«Skjul»: «Før du drar», «7 kunder bør klippe seg før 27. des» under, «Vis» til høyre', JSON.stringify(l));
  sjekk(l && l.rader === 0 && l.melding === null && !l.knapp && !l.sendt && l.hoyde < aapenH / 3, 'skjult: ingen rader, ingen melding, ingen knapp — én linje', JSON.stringify({ ...l, aapenH }));
  sjekk(m.poster.some(p => p.sti === '/skjul' && p.body?.skjult === true), 'POST /skjul { skjult:true }', JSON.stringify(m.poster));
  await trykk('#fddSkjul'); await page.waitForTimeout(500);
  l = await deler(page);
  sjekk(l && l.skjul === 'Skjul' && l.rader === 7 && l.melding && !l.skjult && l.knapp === 'Send til 7 kunder' && m.poster.some(p => p.sti === '/skjul' && p.body?.skjult === false), '«Vis»: lista, meldingen og knappen er tilbake, POST /skjul { skjult:false }', JSON.stringify(l));
  sjekk(errs.length === 0, '8 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{   // skjult fra før (svaret har antall 0, ingen kunder) → linja UTEN tall; «Vis» henter lista
  const { ctx, page, errs, trykk } = await apne({ data: fddData({ antall: 7, skjult: true }), fdd: { aapen: fddData({ antall: 7 }) } });
  let l = await deler(page);
  sjekk(l && l.skjul === 'Vis' && /^Kunder som bør klippe seg før \d+\. \w+$/.test(l.tekst) && l.rader === 0 && l.melding === null, 'skjult fra før (antall 0 i svaret): linja uten tall, «Vis» finnes', JSON.stringify(l));
  await trykk('#fddSkjul'); await page.waitForTimeout(600);
  l = await deler(page);
  sjekk(l && l.skjul === 'Skjul' && l.rader === 7, 'skjult fra før → «Vis»: lista hentes', JSON.stringify(l));
  sjekk(errs.length === 0, '8b ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 9. Ny henting: like data tegner ingenting på nytt; valget overlever nye data; åpen bekreftelse står ──
{
  const { ctx, page, errs, m, trykk } = await apne({ data: fddData({ antall: 4 }) });
  await trykk('#forDuDrar .fdd-rad >> nth=1'); await page.waitForTimeout(100);
  await page.evaluate(() => { window.__rad = document.querySelector('#forDuDrar .fdd-rad'); });
  const før = m.gets; await hentPaaNytt(page);
  sjekk(m.gets > før && await page.evaluate(() => window.__rad === document.querySelector('#forDuDrar .fdd-rad')) && !(await rader(page))[1].valgt, 'like data ved ny henting: radene byttes ikke ut, og den som er tatt ut er fortsatt ute');
  m.data = { ...m.data, antall: 3, kunder: m.data.kunder.filter((_, i) => i !== 3) };   // én kunde har booket og faller ut
  await hentPaaNytt(page);
  const r = await rader(page);
  sjekk(r.length === 3 && !r[1].valgt && r[0].valgt && (await deler(page)).knapp === 'Send til 2 kunder', 'nye data: lista følger backend, valget står (én tatt ut → «Send til 2 kunder»)', JSON.stringify(r));
  await trykk('#fddSend'); await page.waitForTimeout(100);
  sjekk(await page.evaluate(() => panelOpptatt()), 'åpen bekreftelse: Oversikt regnes som opptatt (friskOpp tegner ikke over den)');
  sjekk(errs.length === 0, '9 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 10. PC 1280 + tastatur ──
{
  const { ctx, page, errs, m } = await apne({ bredde: 1280, hoyde: 1000, data: fddData({ antall: 7, uten: 2 }) });
  await page.focus('#forDuDrar .fdd-rad >> nth=0'); await page.keyboard.press('Space'); await page.waitForTimeout(100);
  let r = await rader(page);
  sjekk(!r[0].valgt && await page.evaluate(() => document.activeElement === document.querySelector('#forDuDrar .fdd-rad')), 'tastatur: Mellomrom tar kunden ut, fokus blir på raden', JSON.stringify(r[0]));
  await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  sjekk((await rader(page))[0].valgt, 'tastatur: Enter tar kunden inn igjen');
  await page.click('#fddSend'); await page.waitForTimeout(100);
  sjekk(await page.evaluate(() => document.activeElement?.dataset.fdd === 'avbryt'), 'bekreftelsen: fokus på «Avbryt»');
  await bilde(page, 'pc-bekreftelse-1280-mork', 'PC 1280: bekreftelsen');
  await page.click('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(600);
  sjekk(sender(m).length === 1 && (await deler(page)).sendt === `Sendt til 7 kunder ${DM}`, 'PC: sendt til 7');
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  sjekk(sw <= 1280, 'PC: ingen overflyt', sw);
  sjekk(errs.length === 0, '10 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 11. Bilder 320/375 × mørk/lys (+ WebKit 375) ──
for (const [bredde, tema, motor = 'chromium'] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light'], [375, 'dark', 'webkit']]) {
  const T = `${motor === 'webkit' ? 'WebKit ' : ''}${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`, n = s => `${s}-${motor === 'webkit' ? 'webkit-' : ''}${bredde}-${tema === 'light' ? 'lys' : 'mork'}`;
  const bildeData = fddData({ antall: 7, uten: 2, eget: { 0: 10, 3: 5, 6: 4 } }); bildeData.kunder[6].siste_besok = pluss(IDAG, -23);   // uker: 8 7 6 6 5 5 3 → rød, oransje, gul og én uten farge
  const { ctx, page, errs, m, prod, trykk } = await apne({ bredde, tema, motor, hoyde: 1040, data: bildeData });
  const innenfor = async hva => { const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    const ut = await page.$$eval('#forDuDrar *', (e, b) => e.filter(x => x.getClientRects().length && x.getBoundingClientRect().right > b + 0.5).length, bredde);
    sjekk(sw <= bredde && ut === 0, `${T} ${hva}: ingen overflyt, alt innenfor skjermen`, JSON.stringify({ sw, ut })); };
  await innenfor('lista');
  const treff = await page.evaluate(() => { const e = document.getElementById('fddSkjul'), q = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'); return Math.round(q.height - parseFloat(a.top) - parseFloat(a.bottom)); });
  sjekk(treff >= 44 && (await page.$$eval('#forDuDrar .fdd-rad, #fddSend', b => b.map(x => Math.round(x.getBoundingClientRect().height)))).every(h => h >= 44), `${T}: radene, knappen og «Skjul» har ≥ 44 px trykkflate`, treff);
  if (tema === 'light') sjekk(await page.$eval('#fddSend', b => getComputedStyle(b).backgroundColor) !== 'rgb(255, 255, 255)', `${T}: i lys modus er knappen dashbordets mørke .btn`);
  await bilde(page, n('1-liste'), `1 Alle valgt (${T})`);
  await trykk('#forDuDrar .fdd-rad >> nth=2'); await page.waitForTimeout(150);
  await bilde(page, n('2-en-ute'), `2 Én kunde tatt ut (${T})`);
  await trykk('#forDuDrar .fdd-rad >> nth=2');
  for (let i = 0; i < 7; i++) await trykk(`#forDuDrar .fdd-rad >> nth=${i}`);   // alle tatt ut
  await page.waitForTimeout(150);
  sjekk((await deler(page)).knapp === 'Velg hvem som skal få SMS' && (await deler(page)).av, `${T}: ingen valgt → «Velg hvem som skal få SMS», av`);
  await innenfor('ingen valgt');
  await bilde(page, n('2b-ingen'), `2b Ingen valgt (${T})`);
  for (let i = 0; i < 7; i++) await trykk(`#forDuDrar .fdd-rad >> nth=${i}`);   // alle inn igjen
  await trykk('#fddSend'); await page.waitForTimeout(200);
  await innenfor('bekreftelsen');
  await bilde(page, n('3-bekreft'), `3 Bekreftelsen (${T})`);
  await trykk('#forDuDrar [data-fdd="ja"]'); await page.waitForTimeout(700);
  sjekk((await deler(page)).sendt === `Sendt til 7 kunder ${DM}`, `${T}: sendt til 7`, JSON.stringify(await deler(page)));
  await bilde(page, n('4-sendt'), `4 Etterpå (${T})`);
  m.data = { ...m.data, antall: 9, kunder: m.data.kunder.concat([kunde(7), kunde(8)]) };
  await hentPaaNytt(page);
  await innenfor('nye kunder');
  await bilde(page, n('5-nye'), `5 Nye kunder senere (${T})`);
  await trykk('#fddSkjul'); await page.waitForTimeout(250);
  await bilde(page, n('6-skjult'), `6 Skjult (${T})`);
  sjekk(errs.length === 0 && prod().length === 0, `${T}: ingen JS-feil, ingen kall mot prod`, errs.concat(prod()).join(' | '));
  await ctx.close();
}
// Arket: én rad per tilstand, kolonnene 320 mørk · 320 lys · 375 mørk · 375 lys
const KOL = ['320-mork', '320-lys', '375-mork', '375-lys'];
const tilArk = ['1-liste', '2-en-ute', '2b-ingen', '3-bekreft', '4-sendt', '5-nye', '6-skjult'].flatMap(s => KOL.map(k => bilder.find(b => b.fil.endsWith(`${s}-${k}.png`)))).filter(Boolean);
console.log('ark: ' + await lagArk(br, { tittel: 'Oversikt — «Før du drar»: BarberHQ sender SMS-en (320/375, mørk/lys)', bilder: tilArk, ut: `${OUT}/ARK-for-du-drar.png`, kolonner: 4,
  merknad: 'TESTDATA — mocket API, ingen prod-data og ingen SMS sendt. Kolonnene: 320 mørk · 320 lys · 375 mørk · 375 lys.' }));
await br.close(); if (wk) await wk.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

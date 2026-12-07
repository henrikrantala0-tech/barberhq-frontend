// seksjon3-sjekk.mjs — sjekker seksjon 3 «Produktet» i utkastet og tar skjermbilder. Kjøres før hver commit som rører seksjonen:
//   node _utkast/hero-varianter/sjekk/seksjon3-sjekk.mjs            (krever vis-lokalt.mjs på port 4810)
// Sjekker i Chromium og WebKit, på 320, 375 og 1280: ingen JS-feil, ingen sideveis scroll på siden, ingen kall mot prod
// (trybarberhq.com og /api/ blokkeres og telles), høyden på seksjonen, karusellen (sveip, faner, piltaster), avspillingen
// (mobil: bare lysbildet i midten spiller; PC: de spiller etter tur, de to som venter er dempet og står på første tilstand —
// SMS-mobilen med påminnelsen inne, aldri som tom samtale;
// pause utenfor bildet), redusert bevegelse (sluttilstanden står stille, ingen demping), enden på tråden, og at bookingmobilen
// aldri er tom — verken gjennom en hel runde eller mens bildene lastes (prøves med 1,5 s forsinkelse på bildene).
// Skjermbilder (TESTDATA) og seksjon3-sjekk.json skrives til .render-ut/seksjon3/. Avslutter med kode 1 hvis noe er rødt.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(import.meta.dirname, '../../..');
const require = createRequire(path.join(REPO, 'package.json'));
const { chromium, webkit } = require('playwright');
const UT = path.join(REPO, '.render-ut/seksjon3'); fs.mkdirSync(UT, { recursive: true });
const BASE = 'http://127.0.0.1:4810/_utkast/hero-varianter/';
let prod = 0; const feil = [], rodt = [];
const krav = (ok, tekst) => { if (!ok) rodt.push(tekst); return ok; };

async function ny(b, w, h, opt = {}, tregeBilder = 0) {   // tregeBilder: forsinkelse i ms på bookingbildene (treg linje)
  const mob = w < 800;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mob ? 2 : 1, isMobile: mob && b.browserType().name() !== 'firefox', hasTouch: mob, reducedMotion: 'reduce', ...opt });
  const page = await ctx.newPage(); const navn = b.browserType().name();
  page.on('pageerror', e => feil.push(`${navn} ${w}: ${e.message}`));
  page.on('response', r => { if (r.status() >= 400) feil.push(`${navn} ${w}: ${r.status()} ${r.url()}`); });
  await page.route('**/*', async r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); }
    if (tregeBilder && u.includes('/seksjon3/booking/')) await new Promise(ok => setTimeout(ok, tregeBilder)); return r.continue(); });
  await page.goto(BASE + '?ren=1&inn=0', { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.bhqHero.vis(0)); await page.waitForTimeout(500);
  return { ctx, page };
}
const midtstill = page => page.evaluate(() => { const f = document.querySelector('#pKar .ph').getBoundingClientRect(); scrollBy(0, Math.round(f.top + f.height / 2 - innerHeight / 2)); });
// PC: hvem har turen, hvem spiller, og hvor dempet hver mobil og tekst er.
const PCNAA = () => { const t = window.bhqS3.tilstand(), lys = [...document.querySelectorAll('#pKar .p-lys')], tk = [...document.querySelectorAll('.p-tekst')], bk = [...document.querySelectorAll('.s3-booking .bk-side')], sms = [...document.querySelectorAll('.s3-sms .sms-chat')];
  return { tur: window.bhqS3.tur(), spiller: t.filter(s => s.gaar).map(s => s.lysbilde).join(','), styrke: lys.map(l => +(+getComputedStyle(l).opacity).toFixed(2)).join('/'), skala: lys.map(l => +new DOMMatrix(getComputedStyle(l).transform).a.toFixed(3)).join('/'),
    tekst: tk.map(x => +(+getComputedStyle(x).opacity).toFixed(2)).join('/'), tall: tk.map(x => getComputedStyle(x.querySelector('.p-nr')).color.replace(/\s/g, '')).join('/'),
    bookingSide: bk.findIndex(s => !s.classList.contains('venter') && !s.classList.contains('forbi')), bookingBilde: bk[0] ? [...bk[0].querySelectorAll('img')].findIndex(i => i.classList.contains('vis')) : -1,
    smsSamtale: sms.findIndex(c => !c.classList.contains('venter') && !c.classList.contains('forbi')), smsMeldinger: sms[0] ? sms[0].querySelectorAll('.sms-boble:not(.skjult)').length : -1 }; };
// Prøvetaker (kjøres i siden, ett mål per bilde): hvor godt bookingmobilens skjerm er dekket av en side med et LASTET bilde.
// Dekning = andelen av skjermbredden siden dekker × sidens synlighet × flatens synlighet. Under 0,3 regnes som tom skjerm.
const PROVETAKER = () => { const fl = document.querySelector('.s3-booking .s3-flate'); window.__dekk = { min: 1, bilder: 0, tomme: 0 }; window.__stopp = false;
  (function maal() { const r = fl.getBoundingClientRect(), fo = +getComputedStyle(fl).opacity; let best = 0;
    fl.querySelectorAll('.bk-side').forEach(s => { const x = s.getBoundingClientRect(), b = Math.max(0, Math.min(x.right, r.right) - Math.max(x.left, r.left)) / r.width, img = s.querySelector('img.vis');
      if (img && img.complete && img.naturalWidth) best = Math.max(best, b * +getComputedStyle(s).opacity * fo); });
    const d = window.__dekk; d.bilder++; d.min = +Math.min(d.min, best).toFixed(2); if (best < .3) d.tomme++; if (!window.__stopp) requestAnimationFrame(maal); })(); };
// Rull seksjonen inn og vent til alt i den er lastet (bildene er lazy).
async function tilSeksjon(page) {
  await page.evaluate(() => { const s = document.getElementById('produkt'); scrollTo(0, Math.round(s.getBoundingClientRect().top + scrollY - 20)); });
  await page.waitForTimeout(400);
  await page.evaluate(async () => { const venter = window.bhqS3 && window.bhqS3.klar; if (venter) await venter();
    await Promise.all([...document.querySelectorAll('#produkt img')].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; }))); });
  await page.waitForTimeout(300);
}
const MAAL = () => { const sek = document.getElementById('produkt'), r = sek.getBoundingClientRect(), h2 = document.getElementById('produktTittel').getBoundingClientRect();
  const prikk = document.querySelector('.trad-prikk'), pr = prikk.getBoundingClientRect(), kar = document.getElementById('pKar'), kr = kar.getBoundingClientRect();
  const lys = [...kar.querySelectorAll('.p-lys')].map(l => { const x = l.getBoundingClientRect(); return { l: Math.round(x.left), r: Math.round(x.right), b: Math.round(x.width), synligPx: Math.max(0, Math.round(Math.min(x.right, innerWidth) - Math.max(x.left, 0))) }; });
  const fig = kar.querySelector('.ph').getBoundingClientRect();
  return { seksjonH: Math.round(r.height), vinduH: innerHeight, over: document.documentElement.scrollWidth - innerWidth, tittelLinjer: Math.round(h2.height / parseFloat(getComputedStyle(document.getElementById('produktTittel')).lineHeight)),
    prikk: { x: Math.round(pr.left + pr.width / 2), overTittel: Math.round(h2.top - (pr.top + pr.height / 2)), midt: Math.round(pr.left + pr.width / 2 - innerWidth / 2), vist: getComputedStyle(prikk).opacity },
    mobil: { b: Math.round(fig.width), h: Math.round(fig.height), andelAvBredden: +(fig.width / innerWidth).toFixed(3) }, lys, karusell: getComputedStyle(kar).overflowX, karScroll: kar.scrollWidth - kar.clientWidth,
    faner: [...document.querySelectorAll('.p-faner [role=tab]')].map(f => f.textContent + (f.getAttribute('aria-selected') === 'true' ? '*' : '') + (f.checkVisibility() ? '' : ' (skjult)')).join(' | '),
    tekster: [...document.querySelectorAll('.p-tekst')].map(t => (getComputedStyle(t).visibility === 'visible' ? '' : '(skjult) ') + t.innerText.replace(/\s*\n\s*/g, ' · ')), aktiv: window.bhqS3.aktiv(),
    etterTur: sek.classList.contains('tur'), styrke: [...kar.querySelectorAll('.p-lys')].map(l => +(+getComputedStyle(l).opacity).toFixed(2)).join('/'),
    statuslinje: [...kar.querySelectorAll('.ph .status')].map(s => getComputedStyle(s).color.replace(/\s/g, '') + ' på ' + getComputedStyle(s.parentElement).backgroundColor.replace(/\s/g, '')).join(' | ') }; };

const ut = { chromium: {}, webkit: {} };
for (const motor of [chromium, webkit]) {
  const navn = motor.name(); let b;
  try { b = await motor.launch(); } catch (e) { ut[navn] = { kunneIkkeStartes: String(e.message).split('\n')[0] }; krav(false, navn + ' kunne ikke startes'); continue; }
  for (const [w, h] of [[320, 568], [375, 812], [1280, 800]]) {
    const { ctx, page } = await ny(b, w, h); await tilSeksjon(page); const m = await page.evaluate(MAAL); ut[navn][w] = m;
    krav(m.over === 0, `${navn} ${w}: sideveis scroll ${m.over} px`);
    krav(Math.abs(m.prikk.midt) <= 2 && m.prikk.overTittel >= 8 && m.prikk.overTittel <= 30, `${navn} ${w}: prikken står ikke rett over tittelen (${JSON.stringify(m.prikk)})`);
    if (w < 1000) { krav(m.karusell === 'auto' && m.karScroll > 0, `${navn} ${w}: karusellen ruller ikke`); krav(m.lys[1].synligPx >= 12, `${navn} ${w}: neste mobil stikker ikke frem (${m.lys[1].synligPx} px)`);
      krav(m.tekster.filter(t => !t.startsWith('(skjult)')).length === 1, `${navn} ${w}: ikke nøyaktig én tekst synlig`); }
    else { krav(m.karScroll <= 0 && m.faner.includes('(skjult)'), `${navn} ${w}: PC skal ikke ha karusell eller faner`); krav(m.tekster.every(t => !t.startsWith('(skjult)')), `${navn} ${w}: alle tre tekstene skal synes`);
      krav(!m.etterTur && m.styrke === '1/1/1', `${navn} ${w}: redusert bevegelse skal ikke dempe noen (${m.etterTur} ${m.styrke})`); }
    if (navn === 'chromium') {
      await page.addStyleTag({ content: '.nav{visibility:hidden!important}' });
      const sek = page.locator('#produkt');
      if (w < 1000) {
        await sek.screenshot({ path: path.join(UT, `TESTDATA-s3-${w}-lysbilde1.png`) });
        for (const i of [1, 2]) { await page.evaluate(i => window.bhqS3.gaaTil(i, true), i); await page.waitForTimeout(500); await sek.screenshot({ path: path.join(UT, `TESTDATA-s3-${w}-lysbilde${i + 1}.png`) }); }
      } else await sek.screenshot({ path: path.join(UT, `TESTDATA-s3-${w}.png`) });
    }
    await ctx.close();
  }
  // Karusellen og avspillingen med vanlig bevegelse (375).
  // «spiller» = lysbildene som har en avspiller i gang. Riktig er: bare lysbildet i midten (hvis det har en avspiller), ingen andre.
  { const { ctx, page } = await ny(b, 375, 812, { reducedMotion: 'no-preference' }); const k = ut[navn].bevegelse = {};
    const NAA = () => { const t = window.bhqS3.tilstand(), a = window.bhqS3.aktiv(); return { aktiv: a, spiller: t.filter(s => s.gaar).map(s => s.lysbilde), harAvspiller: t.map(s => s.lysbilde),
      riktig: t.every(s => s.gaar === (s.lysbilde === a)) }; };
    k.forScroll = await page.evaluate(NAA);   // seksjonen er ikke i bildet ennå
    await tilSeksjon(page); await page.evaluate(() => { const f = document.querySelector('#pKar .ph').getBoundingClientRect(); scrollBy(0, Math.round(f.top + f.height / 2 - innerHeight / 2)); }); await page.waitForTimeout(900);
    k.lysbilde1 = await page.evaluate(NAA);
    await page.click('#pFane2'); await page.waitForTimeout(1200);
    k.etterFane3 = { ...(await page.evaluate(NAA)), ...(await page.evaluate(() => ({ valgt: document.querySelector('.p-faner [aria-selected=true]').textContent, tekst: document.querySelector('.p-tekst.vis h3').textContent }))) };
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(1200);
    k.etterPilVenstre = { ...(await page.evaluate(NAA)), fokus: await page.evaluate(() => document.activeElement.id) };
    await page.evaluate(() => { const kar = document.getElementById('pKar'); kar.scrollTo({ left: 0, behavior: 'instant' }); }); await page.waitForTimeout(900);
    k.etterSveipTilbake = await page.evaluate(NAA);
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(700);
    k.utenforBildet = await page.evaluate(NAA);
    krav(k.forScroll.spiller.length === 0 && k.utenforBildet.spiller.length === 0, `${navn}: noe spiller utenfor bildet`);
    krav(k.lysbilde1.aktiv === 0 && k.lysbilde1.riktig, `${navn}: bare lysbilde 1 skal spille (${JSON.stringify(k.lysbilde1)})`);
    krav(k.etterFane3.aktiv === 2 && k.etterFane3.valgt === 'Påminnelse' && k.etterFane3.riktig, `${navn}: fanen «Påminnelse» (${JSON.stringify(k.etterFane3)})`);
    krav(k.etterPilVenstre.aktiv === 1 && k.etterPilVenstre.fokus === 'pFane1' && k.etterPilVenstre.riktig, `${navn}: pil venstre på fanene (${JSON.stringify(k.etterPilVenstre)})`);
    krav(k.etterSveipTilbake.aktiv === 0 && k.etterSveipTilbake.riktig, `${navn}: sveip tilbake til lysbilde 1 (${JSON.stringify(k.etterSveipTilbake)})`);
    await ctx.close(); }
  // PC med vanlig bevegelse: de spiller etter tur (booking → oversikt → SMS → booking). Den som har turen har full styrke;
  // de to andre står på første tilstand, dempet til 55 % og skalert til 0,97. Bookingmobilen prøvetas gjennom hele sin runde.
  // Vinduet er 1280 × 1060 her, så hele seksjonen (1001 px) får plass: et skjermbilde av et element som er høyere enn vinduet
  // tas på en annen måte av Playwright og viste første tilstand i mobilene selv om de var midt i animasjonen.
  { const { ctx, page } = await ny(b, 1280, 1060, { reducedMotion: 'no-preference' }); const k = ut[navn].pc = {}, bilder = navn === 'chromium';
    const bildeAvSeksjonen = async fil => { const r = await page.evaluate(() => { const x = document.getElementById('produkt').getBoundingClientRect(); return { x: 0, y: Math.max(0, x.top), width: innerWidth, height: Math.min(innerHeight, x.bottom) - Math.max(0, x.top) }; }); await page.screenshot({ path: path.join(UT, fil), clip: r }); };
    await tilSeksjon(page); await page.addStyleTag({ content: '.nav{visibility:hidden!important}' }); await page.evaluate(PROVETAKER); await page.waitForTimeout(3200);
    k.start = await page.evaluate(PCNAA);
    krav(k.start.tur === 0 && k.start.spiller === '0' && k.start.styrke === '1/0.55/0.55' && k.start.skala === '1/0.97/0.97' && k.start.tekst === '1/0.55/0.55' && k.start.tall.startsWith('rgb(255,255,255)'), `${navn} 1280: booking skal ha turen, de andre dempet (${JSON.stringify(k.start)})`);
    krav(k.start.smsSamtale === 0 && k.start.smsMeldinger === 1, `${navn} 1280: SMS-mobilen skal vente med påminnelsen inne, ikke som tom samtale (${JSON.stringify(k.start)})`);
    if (bilder) await bildeAvSeksjonen('TESTDATA-s3-1280-booking-aktiv.png');
    await page.waitForFunction(() => window.bhqS3.tur() === 1, null, { timeout: 45000 });
    k.dekningBooking = await page.evaluate(() => { window.__stopp = true; return window.__dekk; }); await page.waitForTimeout(700);
    k.etterBooking = await page.evaluate(PCNAA);
    krav(k.dekningBooking.tomme === 0, `${navn} 1280: bookingmobilen var tom i ${k.dekningBooking.tomme} av ${k.dekningBooking.bilder} bilder (minste dekning ${k.dekningBooking.min})`);
    krav(k.etterBooking.tur === 1 && k.etterBooking.spiller === '1' && k.etterBooking.styrke === '0.55/1/0.55' && k.etterBooking.bookingSide === 0 && k.etterBooking.bookingBilde === 0, `${navn} 1280: etter booking skal oversikt spille og booking stå på forsiden (${JSON.stringify(k.etterBooking)})`);
    await page.evaluate(() => window.bhqS3.forfra(2)); await page.waitForTimeout(550);
    k.smsStart = await page.evaluate(PCNAA);   // turen starter fra tom samtale: meldingen fra ventetilstanden er tonet ut
    krav(k.smsStart.tur === 2 && k.smsStart.smsMeldinger === 0, `${navn} 1280: SMS skal starte fra tom samtale når den får turen (${JSON.stringify(k.smsStart)})`);
    await page.waitForTimeout(1750);
    k.sms = await page.evaluate(PCNAA);
    krav(k.sms.tur === 2 && k.sms.spiller === '2' && k.sms.styrke === '0.55/0.55/1' && k.sms.smsMeldinger === 1, `${navn} 1280: SMS skal ha turen (${JSON.stringify(k.sms)})`);
    if (bilder) await bildeAvSeksjonen('TESTDATA-s3-1280-sms-aktiv.png');
    await page.waitForFunction(() => window.bhqS3.tur() === 0, null, { timeout: 25000 }); await page.waitForTimeout(700);
    k.etterSms = await page.evaluate(PCNAA);
    krav(k.etterSms.tur === 0 && k.etterSms.spiller === '0' && k.etterSms.smsSamtale === 0 && k.etterSms.smsMeldinger === 1, `${navn} 1280: etter SMS skal booking spille og SMS vente med påminnelsen inne (${JSON.stringify(k.etterSms)})`);
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(700);
    k.utenforBildet = (await page.evaluate(PCNAA)).spiller; krav(k.utenforBildet === '', `${navn} 1280: noe spiller utenfor bildet (${k.utenforBildet})`);
    await ctx.close(); }
  // Trege bilder (1,5 s forsinkelse på bookingbildene): mobilen skal vise forsiden (forhåndsvisningen) og ikke spille før
  // bildene er lastet. Det scrolles rett til seksjonen uten å vente på noe.
  { const { ctx, page } = await ny(b, 1280, 800, { reducedMotion: 'no-preference' }, 1500); const k = ut[navn].tregeBilder = {};
    await page.evaluate(() => { const f = document.querySelector('#pKar .ph').getBoundingClientRect(); scrollTo(0, Math.round(f.top + scrollY + f.height / 2 - innerHeight / 2)); }); await page.waitForTimeout(500);
    const NAA = () => { const fig = document.querySelector('.s3-booking'), fl = fig.querySelector('.s3-flate'), side = fl.querySelector('.bk-side'), b = side.querySelector('img'), t = window.bhqS3.tilstand().find(s => s.lysbilde === 0);
      return { spiller: t.gaar, steg: t.steg, forsteBildeLastet: !!(b.complete && b.naturalWidth), forhaandsvisning: side.style.backgroundImage.slice(0, 22), flate: getComputedStyle(fl).opacity, bakgrunn: getComputedStyle(side).backgroundColor.replace(/\s/g, '') }; };
    k.mensDetLastes = await page.evaluate(NAA); await page.waitForTimeout(3500); k.etterLasting = await page.evaluate(NAA);
    krav(!k.mensDetLastes.spiller && k.mensDetLastes.steg === 0 && k.mensDetLastes.flate === '1' && (k.mensDetLastes.forsteBildeLastet || k.mensDetLastes.forhaandsvisning.startsWith('url("data:image')), `${navn} 1280 trege bilder: mobilen skal vise forsiden og vente (${JSON.stringify(k.mensDetLastes)})`);
    krav(k.etterLasting.spiller && k.etterLasting.forsteBildeLastet && k.etterLasting.forhaandsvisning === '', `${navn} 1280 trege bilder: skal spille når bildene er lastet (${JSON.stringify(k.etterLasting)})`);
    await ctx.close(); }
  await b.close();
}
ut.feil = feil; ut.prod = prod; ut.rodt = rodt;
krav(feil.length === 0, 'JS-feil eller 4xx/5xx: ' + feil.join(' | ')); krav(prod === 0, prod + ' kall mot prod (blokkert)');
fs.writeFileSync(path.join(UT, 'seksjon3-sjekk.json'), JSON.stringify(ut, null, 1));
for (const navn of ['chromium', 'webkit']) for (const w of [320, 375, 1280]) { const m = ut[navn][w]; if (m) console.log(navn.padEnd(8), String(w).padEnd(5), 'seksjon', m.seksjonH, 'px (vindu ' + m.vinduH + ') · over', m.over, '· mobil', m.mobil.b + '×' + m.mobil.h, '(' + Math.round(m.mobil.andelAvBredden * 100) + ' %)', '· neste synlig', m.lys[1].synligPx, 'px · tittel', m.tittelLinjer, 'linje(r) · prikk', m.prikk.overTittel, 'px over'); }
for (const navn of ['chromium', 'webkit']) { const u = ut[navn]; if (!u.bevegelse) continue;
  console.log(navn, 'mobil 375, bevegelse:', Object.entries(u.bevegelse).map(([k, v]) => `${k}: aktiv ${v.aktiv} spiller [${v.spiller}]`).join(' · '));
  console.log(navn, 'PC 1280, etter tur:', Object.entries(u.pc).map(([k, v]) => typeof v === 'object' && 'tur' in v ? `${k}: tur ${v.tur} spiller [${v.spiller}] styrke ${v.styrke}` : `${k}: ${JSON.stringify(v)}`).join(' · '));
  console.log(navn, 'PC 1280, trege bilder:', JSON.stringify(u.tregeBilder));
  console.log(navn, 'statuslinjer (375):', u[375] && u[375].statuslinje); }
console.log('JS-feil:', feil.length, '· kall mot prod:', prod, '· skjermbilder i', UT);
console.log(rodt.length ? 'RØDT:\n  ' + rodt.join('\n  ') : 'GRØNT');
process.exit(rodt.length ? 1 : 0);

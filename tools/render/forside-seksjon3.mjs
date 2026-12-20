// tools/render/forside-seksjon3.mjs — forsiden (site/no/index.html), seksjon 3 «Alt du trenger!»: de tre animerte mobilene.
// Erstatter produktvisning.mjs (den gamle produktvisningen er borte; vakta er slettet 08.12.2026).
//   node tools/render/forside-seksjon3.mjs
// Sjekker i Chromium og WebKit, på 320, 375 og 1280: ingen JS-feil, ingen sideveis scroll på siden, ingen kall mot prod
// (menyens innloggingssjekk besvares her; alt annet mot trybarberhq.com og /api/ blokkeres og telles), høyden på seksjonen,
// karusellen (sveip, faner, piltaster), avspillingen
// (mobil: bare lysbildet i midten spiller; PC: de spiller etter tur, de to som venter er dempet og står på første tilstand —
// SMS-mobilen med påminnelsen inne, aldri som tom samtale;
// pause utenfor bildet), redusert bevegelse (sluttilstanden står stille, ingen demping), enden på tråden, og at bookingmobilen
// aldri er tom — verken gjennom en hel runde eller mens bildene lastes (prøves med 1,5 s forsinkelse på bildene).
// Skjermbilder (innholdet er demobarberen Grand Barber) og seksjon3-sjekk.json skrives til .render-ut/forside-seksjon3/.
// Avslutter med kode 1 hvis noe er rødt.
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { REPO, startServer, vent, tegnet, stille, inngangFerdig } from './fixtures/forside-felles.mjs';
// Ingen faste ventetider etter trykk og scroll (18.12.2026): hver sjekk venter på utfallet den skal se (vent(), maks 20 s), så
// vakta tåler en opptatt maskin. Unntaket er «karusellen skal ikke bytte av seg selv», som må se en hel SMS-runde gå.
const UT = path.join(REPO, '.render-ut/forside-seksjon3'); fs.mkdirSync(UT, { recursive: true });
const { server, forside: BASE } = await startServer();
const SESJON = u => u.includes('api.trybarberhq.com/api/dashboard/session');   // menyens innloggingssjekk: besvares her (401)
let prod = 0; const feil = [], rodt = [];
const krav = (ok, tekst) => { if (!ok) rodt.push(tekst); return ok; };

async function ny(b, w, h, opt = {}, tregeBilder = 0) {   // tregeBilder: forsinkelse i ms på bookingbildene (treg linje)
  const mob = w < 800;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mob ? 2 : 1, isMobile: mob && b.browserType().name() !== 'firefox', hasTouch: mob, reducedMotion: 'reduce', ...opt });
  const page = await ctx.newPage(); const navn = b.browserType().name();
  page.on('pageerror', e => feil.push(`${navn} ${w}: ${e.message}`));
  page.on('response', r => { if (r.status() >= 400 && !SESJON(r.url())) feil.push(`${navn} ${w}: ${r.status()} ${r.url()}`); });
  await page.route('**/*', async r => { const u = r.request().url();
    if (SESJON(u) && r.request().method() === 'GET') return r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': r.request().headers()['origin'] || '*', 'access-control-allow-credentials': 'true' }, body: '{}' });
    if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); }
    if (tregeBilder && u.includes('/seksjon3/booking/')) await new Promise(ok => setTimeout(ok, tregeBilder)); return r.continue(); });
  await page.goto(BASE, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready);
  await inngangFerdig(page);   // PC med bevegelse: inngangen i heroen (vifta) er ferdig
  await page.evaluate(() => window.bhqHero.vis(0)); await tegnet(page);
  return { ctx, page };
}
// Karusellen: hvilket lysbilde som er i midten, hvem som spiller (riktig = bare det i midten), og hvilket steg bookinganimasjonen står på.
const KARNAA = () => { const t = window.bhqS3.tilstand(), a = window.bhqS3.aktiv(); return { aktiv: a, spiller: t.filter(s => s.gaar).map(s => s.lysbilde), harAvspiller: t.map(s => s.lysbilde),
  riktig: t.every(s => s.gaar === (s.lysbilde === a)), stegBooking: (t.find(s => s.lysbilde === 0) || {}).steg }; };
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
  await tegnet(page);   // de late bildene er bestilt
  await page.evaluate(async () => { const venter = window.bhqS3 && window.bhqS3.klar; if (venter) await venter();
    await Promise.all([...document.querySelectorAll('#produkt img')].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; }))); });
  await stille(page, '#pKar'); await tegnet(page);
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
    tittel: document.getElementById('produktTittel').textContent, litenTekst: sek.querySelectorAll('.p-liten').length,
    etterTur: sek.classList.contains('tur'), styrke: [...kar.querySelectorAll('.p-lys')].map(l => +(+getComputedStyle(l).opacity).toFixed(2)).join('/'),
    statuslinje: [...kar.querySelectorAll('.ph .status')].map(s => getComputedStyle(s).color.replace(/\s/g, '') + ' på ' + getComputedStyle(s.parentElement).backgroundColor.replace(/\s/g, '')).join(' | ') }; };

const ut = { chromium: {}, webkit: {} };
for (const motor of [chromium, webkit]) {
  const navn = motor.name(); let b;
  try { b = await motor.launch(); } catch (e) { ut[navn] = { kunneIkkeStartes: String(e.message).split('\n')[0] }; krav(false, navn + ' kunne ikke startes'); continue; }
  for (const [w, h] of [[320, 568], [375, 812], [1280, 800]]) {
    const { ctx, page } = await ny(b, w, h); await tilSeksjon(page); const m = await page.evaluate(MAAL); ut[navn][w] = m;
    krav(m.over === 0, `${navn} ${w}: sideveis scroll ${m.over} px`);
    krav(m.tittel === 'Alt du trenger!' && m.tekster[0].includes('01 · Enkel og profesjonell bookingside · Ledige timer, priser og bilder på én side.') && m.litenTekst === 0 && !m.tekster.join(' ').includes('SMS-pakke'), `${navn} ${w}: teksten stemmer ikke (${m.tittel} | ${m.tekster.join(' | ')})`);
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
        for (const i of [1, 2]) { await page.evaluate(i => window.bhqS3.gaaTil(i, true), i); await stille(page, '#pKar'); await vent(page, () => window.bhqS3.aktiv(), a => a === i); await tegnet(page); await sek.screenshot({ path: path.join(UT, `TESTDATA-s3-${w}-lysbilde${i + 1}.png`) }); }
      } else await sek.screenshot({ path: path.join(UT, `TESTDATA-s3-${w}.png`) });
    }
    await ctx.close();
  }
  // Karusellen og avspillingen med vanlig bevegelse (375).
  // «spiller» = lysbildene som har en avspiller i gang. Riktig er: bare lysbildet i midten (hvis det har en avspiller), ingen andre.
  // Brukeren bytter selv, også midt i en animasjon: sveip (ekte berøringshendelser i Chromium) og faner. Ingenting i mobilen
  // skal fange sveipet, karusellen skal følge fingeren, lysbildet som forlates skal stå på start når det kommer tilbake, og
  // karusellen skal aldri bytte av seg selv.
  { const { ctx, page } = await ny(b, 375, 812, { reducedMotion: 'no-preference' }); const k = ut[navn].bevegelse = {}, NAA = KARNAA;
    k.forScroll = await page.evaluate(NAA);   // seksjonen er ikke i bildet ennå
    await tilSeksjon(page); await midtstill(page);
    k.lysbilde1 = await vent(page, NAA, s => s.aktiv === 0 && s.riktig && s.spiller.includes(0));
    await vent(page, NAA, s => s.stegBooking >= 1);   // nå er bookinganimasjonen i gang (Skinfade er valgt, steg 1)
    // Det som treffes midt på bookingmobilens skjerm, er ikke noe inne i innholdet (.s3-flate tar ikke imot trykk).
    k.treffIMobilen = await page.evaluate(() => { const r = document.querySelector('.s3-booking').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e ? (e.closest('.s3-flate') ? 'innholdet' : e.closest('.p-lys') ? 'mobilen' : e.tagName) : 'ingenting'; });
    krav(k.treffIMobilen === 'mobilen', `${navn}: et trykk midt i bookingmobilen skal treffe mobilen, ikke innholdet (${k.treffIMobilen})`);
    if (navn === 'chromium') {
      const cdp = await ctx.newCDPSession(page), kar = () => page.evaluate(() => Math.round(document.getElementById('pKar').scrollLeft));
      // Dra fingeren dx px sideveis fra punktet `fra`; returnerer hvor langt karusellen har rullet når fingeren har flyttet seg `maal` px.
      const sveip = async (fra, dx, maal) => { const pt = x => [{ x: Math.round(x), y: Math.round(fra.y), id: 1 }], start = await kar(); let midt = null;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(fra.x) });
        for (let d = 10; d <= Math.abs(dx); d += 10) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(fra.x + Math.sign(dx) * d) }); await page.waitForTimeout(16); if (d === maal) midt = (await kar()) - start; }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await stille(page, '#pKar'); return midt; };   // scroll-snap er ferdig
      const p1 = await page.evaluate(() => { const f = document.querySelector('.s3-booking').getBoundingClientRect(); return { x: f.left + f.width * .75, y: f.top + f.height * .5 }; });
      k.stegFoerSveip = (await page.evaluate(NAA)).stegBooking;
      k.karusellFulgte = await sveip(p1, -220, 120);   // px karusellen hadde rullet da fingeren hadde flyttet seg 120 px
      k.etterSveip = await vent(page, NAA, s => s.aktiv === 1 && s.riktig && s.stegBooking === 0);
      krav(k.stegFoerSveip >= 1, `${navn}: sveipet skulle prøves midt i bookinganimasjonen (steg ${k.stegFoerSveip})`);
      krav(k.karusellFulgte >= 85 && k.karusellFulgte <= 125, `${navn}: karusellen skal følge fingeren (rullet ${k.karusellFulgte} px på 120 px sveip)`);
      krav(k.etterSveip.aktiv === 1 && k.etterSveip.riktig && k.etterSveip.stegBooking === 0, `${navn}: sveip midt i bookinganimasjonen skal gi lysbilde 2, og booking skal stå på start (${JSON.stringify(k.etterSveip)})`);
      // Sveip som starter på kalenderens dagstripe i dashbordklonen (i det ekte dashbordet kan den rulles sideveis).
      const stripe = () => page.evaluate(() => { const d = document.querySelector('.s3-dash .dk-vert').shadowRoot.getElementById('calDays'), r = d.getBoundingClientRect(); return { x: r.left + r.width * .7, y: r.top + r.height / 2, rullet: d.scrollLeft, kanRulles: d.scrollWidth - d.clientWidth }; });
      const p2 = await stripe(); await sveip(p2, -220, 0);
      k.etterSveipPaaDagstripa = { ...(await vent(page, NAA, s => s.aktiv === 2 && s.riktig)), dagstripaRullet: (await stripe()).rullet, dagstripaKanRulles: p2.kanRulles };
      krav(k.etterSveipPaaDagstripa.aktiv === 2 && k.etterSveipPaaDagstripa.riktig && k.etterSveipPaaDagstripa.dagstripaRullet === 0, `${navn}: sveip på dagstripa skal flytte karusellen, ikke rulle dagstripa (${JSON.stringify(k.etterSveipPaaDagstripa)})`);
    }
    await page.click('#pFane2');
    k.etterFane3 = { ...(await vent(page, NAA, s => s.aktiv === 2 && s.riktig && s.stegBooking === 0)), ...(await page.evaluate(() => ({ valgt: document.querySelector('.p-faner [aria-selected=true]').textContent, tekst: document.querySelector('.p-tekst.vis h3').textContent }))) };
    // SMS-løkka (ca. 10 s): følg en hel runde — til SMS-avspilleren har vært gjennom alle stegene og er tilbake på start — og se at
    // karusellen står på lysbilde 3 hele tiden. Det er en hel runde som skal gå, ikke en fast tid.
    if (navn === 'chromium') { k.etterEnHelSmsRunde = await page.evaluate(() => new Promise(ok => { const t0 = performance.now(); let paaSlutten = false, bytte = null;
        (function f() { const t = window.bhqS3.tilstand(), sms = t.find(s => s.lysbilde === 2) || {}, a = window.bhqS3.aktiv(); if (a !== 2 && bytte === null) bytte = a;
          if (sms.steg >= 4) paaSlutten = true;
          if ((paaSlutten && sms.steg === 0) || performance.now() - t0 > 40000) ok({ aktiv: bytte === null ? a : bytte, riktig: t.every(s => s.gaar === (s.lysbilde === a)), helRunde: paaSlutten && sms.steg === 0, ms: Math.round(performance.now() - t0) });
          else setTimeout(f, 50); })(); }));
      krav(k.etterEnHelSmsRunde.helRunde && k.etterEnHelSmsRunde.aktiv === 2 && k.etterEnHelSmsRunde.riktig, `${navn}: karusellen skal ikke bytte av seg selv (${JSON.stringify(k.etterEnHelSmsRunde)})`); }
    await page.evaluate(() => addEventListener('keydown', () => { window.__tast = Date.now(); }, { capture: true, once: true }));
    await page.keyboard.press('ArrowLeft');
    k.etterPilVenstre = { ...(await vent(page, NAA, s => s.aktiv === 1 && s.riktig)), fokus: await page.evaluate(() => document.activeElement.id) };
    // Et fanebytte låser karusellen i 700 ms mens den glir (gaaTil → laastTil), og scroll i den tiden bytter ikke lysbilde. Vent til
    // den har glidd ferdig OG låsen er ute — målt i siden fra selve tastetrykket — før brukeren «sveiper» tilbake.
    await stille(page, '#pKar'); await page.waitForFunction(() => Date.now() > window.__tast + 750, null, { timeout: 20000 });
    await page.evaluate(() => { const kar = document.getElementById('pKar'); kar.scrollTo({ left: 0, behavior: 'instant' }); }); await stille(page, '#pKar');
    k.etterSveipTilbake = await vent(page, NAA, s => s.aktiv === 0 && s.riktig && s.stegBooking === 0);
    await page.evaluate(() => scrollTo(0, 0));
    k.utenforBildet = await vent(page, NAA, s => s.spiller.length === 0);
    krav(k.forScroll.spiller.length === 0 && k.utenforBildet.spiller.length === 0, `${navn}: noe spiller utenfor bildet`);
    krav(k.lysbilde1.aktiv === 0 && k.lysbilde1.riktig, `${navn}: bare lysbilde 1 skal spille (${JSON.stringify(k.lysbilde1)})`);
    krav(k.etterFane3.aktiv === 2 && k.etterFane3.valgt === 'Påminnelse' && k.etterFane3.riktig && k.etterFane3.stegBooking === 0, `${navn}: fanen «Påminnelse» midt i en animasjon (${JSON.stringify(k.etterFane3)})`);
    krav(k.etterPilVenstre.aktiv === 1 && k.etterPilVenstre.fokus === 'pFane1' && k.etterPilVenstre.riktig, `${navn}: pil venstre på fanene (${JSON.stringify(k.etterPilVenstre)})`);
    krav(k.etterSveipTilbake.aktiv === 0 && k.etterSveipTilbake.riktig && k.etterSveipTilbake.stegBooking === 0, `${navn}: tilbake til lysbilde 1 skal starte bookinganimasjonen forfra (${JSON.stringify(k.etterSveipTilbake)})`);
    await ctx.close(); }
  // Nettbrett (768): naboene synes godt, men bare lysbildet i midten spiller, og et lysbilde man går tilbake til, starter forfra.
  { const { ctx, page } = await ny(b, 768, 1024, { reducedMotion: 'no-preference' }); const k = ut[navn].nettbrett = {};
    await tilSeksjon(page); await midtstill(page);
    k.lysbilde1 = await vent(page, KARNAA, s => s.aktiv === 0 && s.riktig && s.stegBooking >= 1);
    await page.click('#pFane1'); k.lysbilde2 = await vent(page, KARNAA, s => s.aktiv === 1 && s.riktig && s.spiller.includes(1));
    await page.click('#pFane0'); k.tilbake = await vent(page, KARNAA, s => s.aktiv === 0 && s.riktig && s.stegBooking === 0 && s.spiller.includes(0));
    krav(k.lysbilde1.aktiv === 0 && k.lysbilde1.riktig && k.lysbilde1.stegBooking >= 1, `${navn} 768: bare lysbilde 1 skal spille (${JSON.stringify(k.lysbilde1)})`);
    krav(k.lysbilde2.aktiv === 1 && k.lysbilde2.riktig, `${navn} 768: bare lysbilde 2 skal spille (${JSON.stringify(k.lysbilde2)})`);
    krav(k.tilbake.aktiv === 0 && k.tilbake.riktig && k.tilbake.stegBooking === 0, `${navn} 768: tilbake til lysbilde 1 skal starte forfra (${JSON.stringify(k.tilbake)})`);
    await ctx.close(); }
  // PC med vanlig bevegelse: de spiller etter tur (booking → oversikt → SMS → booking). Den som har turen har full styrke;
  // de to andre står på første tilstand, dempet til 55 % og skalert til 0,97. Bookingmobilen prøvetas gjennom hele sin runde.
  // Vinduet er 1280 × 1060 her, så hele seksjonen (1001 px) får plass: et skjermbilde av et element som er høyere enn vinduet
  // tas på en annen måte av Playwright og viste første tilstand i mobilene selv om de var midt i animasjonen.
  { const { ctx, page } = await ny(b, 1280, 1060, { reducedMotion: 'no-preference' }); const k = ut[navn].pc = {}, bilder = navn === 'chromium';
    const bildeAvSeksjonen = async fil => { const r = await page.evaluate(() => { const x = document.getElementById('produkt').getBoundingClientRect(); return { x: 0, y: Math.max(0, x.top), width: innerWidth, height: Math.min(innerHeight, x.bottom) - Math.max(0, x.top) }; }); await page.screenshot({ path: path.join(UT, fil), clip: r }); };
    await tilSeksjon(page); await page.addStyleTag({ content: '.nav{visibility:hidden!important}' }); await page.evaluate(PROVETAKER);
    k.start = await vent(page, PCNAA, s => s.tur === 0 && s.spiller === '0' && s.styrke === '1/0.55/0.55' && s.skala === '1/0.97/0.97' && s.tekst === '1/0.55/0.55' && s.smsMeldinger === 1);
    krav(k.start.tur === 0 && k.start.spiller === '0' && k.start.styrke === '1/0.55/0.55' && k.start.skala === '1/0.97/0.97' && k.start.tekst === '1/0.55/0.55' && k.start.tall.startsWith('rgb(255,255,255)'), `${navn} 1280: booking skal ha turen, de andre dempet (${JSON.stringify(k.start)})`);
    krav(k.start.smsSamtale === 0 && k.start.smsMeldinger === 1, `${navn} 1280: SMS-mobilen skal vente med påminnelsen inne, ikke som tom samtale (${JSON.stringify(k.start)})`);
    if (bilder) await bildeAvSeksjonen('TESTDATA-s3-1280-booking-aktiv.png');
    // Mobilene er knapper når de spiller etter tur: hånd over de som venter (og teksten under dem), ikke over den aktive.
    k.knapper = await page.evaluate(() => [...document.querySelectorAll('#pKar .p-lys')].map(l => [l.getAttribute('role'), l.getAttribute('aria-pressed'), l.tabIndex, getComputedStyle(l).cursor].join(':')).join(' | ') + ' || tekst: ' + [...document.querySelectorAll('.p-tekst')].map(t => getComputedStyle(t).cursor).join('/'));
    krav(k.knapper === 'button:true:0:auto | button:false:0:pointer | button:false:0:pointer || tekst: auto/pointer/pointer', `${navn} 1280: mobilene skal være knapper med hånd over de som venter (${k.knapper})`);
    await page.waitForFunction(() => window.bhqS3.tur() === 1, null, { timeout: 45000 });
    k.dekningBooking = await page.evaluate(() => { window.__stopp = true; return window.__dekk; });
    k.etterBooking = await vent(page, PCNAA, s => s.tur === 1 && s.spiller === '1' && s.styrke === '0.55/1/0.55' && s.bookingSide === 0 && s.bookingBilde === 0);
    krav(k.dekningBooking.tomme === 0, `${navn} 1280: bookingmobilen var tom i ${k.dekningBooking.tomme} av ${k.dekningBooking.bilder} bilder (minste dekning ${k.dekningBooking.min})`);
    krav(k.etterBooking.tur === 1 && k.etterBooking.spiller === '1' && k.etterBooking.styrke === '0.55/1/0.55' && k.etterBooking.bookingSide === 0 && k.etterBooking.bookingBilde === 0, `${navn} 1280: etter booking skal oversikt spille og booking stå på forsiden (${JSON.stringify(k.etterBooking)})`);
    // Brukeren velger selv: et klikk på SMS-mobilen mens oversikten spiller gir den turen med en gang, fra start.
    await page.click('#pLys2');
    k.smsStart = { ...(await vent(page, PCNAA, s => s.tur === 2 && s.spiller === '2' && s.smsMeldinger === 0)), fokusring: await page.evaluate(() => getComputedStyle(document.getElementById('pLys2')).outlineStyle) };   // turen starter fra tom samtale: meldingen fra ventetilstanden er tonet ut
    krav(k.smsStart.tur === 2 && k.smsStart.spiller === '2' && k.smsStart.smsMeldinger === 0, `${navn} 1280: et klikk på SMS-mobilen skal gi den turen med en gang, fra tom samtale (${JSON.stringify(k.smsStart)})`);
    krav(k.smsStart.fokusring === 'none', `${navn} 1280: fokusringen skal ikke vises ved museklikk (${k.smsStart.fokusring})`);
    k.sms = await vent(page, PCNAA, s => s.tur === 2 && s.spiller === '2' && s.styrke === '0.55/0.55/1' && s.smsMeldinger === 1);
    krav(k.sms.tur === 2 && k.sms.spiller === '2' && k.sms.styrke === '0.55/0.55/1' && k.sms.smsMeldinger === 1, `${navn} 1280: SMS skal ha turen (${JSON.stringify(k.sms)})`);
    if (bilder) await bildeAvSeksjonen('TESTDATA-s3-1280-sms-aktiv.png');
    await page.waitForFunction(() => window.bhqS3.tur() === 0, null, { timeout: 25000 });
    k.etterSms = await vent(page, PCNAA, s => s.tur === 0 && s.spiller === '0' && s.smsSamtale === 0 && s.smsMeldinger === 1);
    krav(k.etterSms.tur === 0 && k.etterSms.spiller === '0' && k.etterSms.smsSamtale === 0 && k.etterSms.smsMeldinger === 1, `${navn} 1280: etter SMS skal booking spille og SMS vente med påminnelsen inne (${JSON.stringify(k.etterSms)})`);
    // Klikk på teksten under en mobil som venter, og så tastatur: Tab til neste mobil og Enter. Fokusringen vises ved tastatur.
    // Bookingen skal være kommet et stykke i animasjonen før klikket, så «booking står på forsiden» etterpå betyr noe.
    await vent(page, PCNAA, s => s.bookingSide > 0 || s.bookingBilde > 0); await page.click('#pTekst1 h3');
    k.etterTekstklikk = await vent(page, PCNAA, s => s.tur === 1 && s.spiller === '1' && s.bookingSide === 0 && s.bookingBilde === 0);
    krav(k.etterTekstklikk.tur === 1 && k.etterTekstklikk.spiller === '1' && k.etterTekstklikk.bookingSide === 0 && k.etterTekstklikk.bookingBilde === 0, `${navn} 1280: et klikk på teksten under oversikten skal gi den turen, og booking skal stå på forsiden (${JSON.stringify(k.etterTekstklikk)})`);
    await page.locator('#pLys1').focus(); await page.keyboard.press('Tab');
    k.tastatur = await page.evaluate(() => ({ fokus: document.activeElement.id, fokusring: getComputedStyle(document.activeElement).outlineStyle }));
    await page.keyboard.press('Enter');
    k.etterEnter = await vent(page, PCNAA, s => s.tur === 2 && s.spiller === '2');
    krav(k.tastatur.fokus === 'pLys2' && k.tastatur.fokusring === 'solid', `${navn} 1280: Tab skal gå til neste mobil med synlig fokusring (${JSON.stringify(k.tastatur)})`);
    krav(k.etterEnter.tur === 2 && k.etterEnter.spiller === '2', `${navn} 1280: Enter på en mobil skal gi den turen (${JSON.stringify(k.etterEnter)})`);
    await page.evaluate(() => scrollTo(0, 0));
    k.utenforBildet = (await vent(page, PCNAA, s => s.spiller === '')).spiller; krav(k.utenforBildet === '', `${navn} 1280: noe spiller utenfor bildet (${k.utenforBildet})`);
    await ctx.close(); }
  // Trege bilder (1,5 s forsinkelse på bookingbildene): mobilen skal vise forsiden (forhåndsvisningen) og ikke spille før
  // bildene er lastet. Det scrolles rett til seksjonen uten å vente på noe.
  { const { ctx, page } = await ny(b, 1280, 800, { reducedMotion: 'no-preference' }, 1500); const k = ut[navn].tregeBilder = {};
    await page.evaluate(() => { const f = document.querySelector('#pKar .ph').getBoundingClientRect(); scrollTo(0, Math.round(f.top + scrollY + f.height / 2 - innerHeight / 2)); }); await tegnet(page);   // to bilder: synligheten er meldt, bildene er bestilt (og holdes igjen i 1,5 s)
    const NAA = () => { const fig = document.querySelector('.s3-booking'), fl = fig.querySelector('.s3-flate'), side = fl.querySelector('.bk-side'), b = side.querySelector('img'), t = window.bhqS3.tilstand().find(s => s.lysbilde === 0);
      return { spiller: t.gaar, steg: t.steg, forsteBildeLastet: !!(b.complete && b.naturalWidth), forhaandsvisning: side.style.backgroundImage.slice(0, 22), flate: getComputedStyle(fl).opacity, bakgrunn: getComputedStyle(side).backgroundColor.replace(/\s/g, ''),
        bilderIgjen: [...fl.querySelectorAll('img')].filter(i => !i.complete).length }; };
    k.mensDetLastes = await page.evaluate(NAA); k.etterLasting = await vent(page, NAA, s => s.spiller && s.forsteBildeLastet && s.forhaandsvisning === '');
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
  const kar = o => Object.entries(o).map(([k, v]) => v && typeof v === 'object' && 'aktiv' in v ? `${k}: aktiv ${v.aktiv} spiller [${v.spiller}] booking steg ${v.stegBooking}` : `${k}: ${JSON.stringify(v)}`).join(' · ');
  console.log(navn, 'mobil 375, bevegelse:', kar(u.bevegelse));
  console.log(navn, 'nettbrett 768:', kar(u.nettbrett));
  console.log(navn, 'PC 1280, etter tur:', Object.entries(u.pc).map(([k, v]) => typeof v === 'object' && 'tur' in v ? `${k}: tur ${v.tur} spiller [${v.spiller}] styrke ${v.styrke}` : `${k}: ${JSON.stringify(v)}`).join(' · '));
  console.log(navn, 'PC 1280, trege bilder:', JSON.stringify(u.tregeBilder));
  console.log(navn, 'statuslinjer (375):', u[375] && u[375].statuslinje); }
console.log('JS-feil:', feil.length, '· kall mot prod:', prod, '· skjermbilder i', UT);
console.log(rodt.length ? 'RØDT:\n  ' + rodt.join('\n  ') : 'GRØNT');
process.exit(rodt.length ? 1 : 0);

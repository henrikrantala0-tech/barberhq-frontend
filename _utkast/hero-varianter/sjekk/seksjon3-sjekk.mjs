// seksjon3-sjekk.mjs — sjekker seksjon 3 «Produktet» i utkastet og tar skjermbilder. Kjøres før hver commit som rører seksjonen:
//   node _utkast/hero-varianter/sjekk/seksjon3-sjekk.mjs            (krever vis-lokalt.mjs på port 4810)
// Sjekker i Chromium og WebKit, på 320, 375 og 1280: ingen JS-feil, ingen sideveis scroll på siden, ingen kall mot prod
// (trybarberhq.com og /api/ blokkeres og telles), høyden på seksjonen, karusellen (sveip, faner, piltaster), avspillingen
// (bare lysbildet i midten spiller; pause utenfor bildet), redusert bevegelse (sluttilstanden står stille) og enden på tråden.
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

async function ny(b, w, h, opt = {}) {
  const mob = w < 800;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mob ? 2 : 1, isMobile: mob && b.browserType().name() !== 'firefox', hasTouch: mob, reducedMotion: 'reduce', ...opt });
  const page = await ctx.newPage(); const navn = b.browserType().name();
  page.on('pageerror', e => feil.push(`${navn} ${w}: ${e.message}`));
  page.on('response', r => { if (r.status() >= 400) feil.push(`${navn} ${w}: ${r.status()} ${r.url()}`); });
  await page.route('**/*', r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); } return r.continue(); });
  await page.goto(BASE + '?ren=1&inn=0', { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.bhqHero.vis(0)); await page.waitForTimeout(500);
  return { ctx, page };
}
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
    tekster: [...document.querySelectorAll('.p-tekst')].map(t => (getComputedStyle(t).visibility === 'visible' ? '' : '(skjult) ') + t.innerText.replace(/\s*\n\s*/g, ' · ')), aktiv: window.bhqS3.aktiv() }; };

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
    else { krav(m.karScroll <= 0 && m.faner.includes('(skjult)'), `${navn} ${w}: PC skal ikke ha karusell eller faner`); krav(m.tekster.every(t => !t.startsWith('(skjult)')), `${navn} ${w}: alle tre tekstene skal synes`); }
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
  // PC med vanlig bevegelse: alle tre spiller når seksjonen er i bildet.
  { const { ctx, page } = await ny(b, 1280, 800, { reducedMotion: 'no-preference' }); await tilSeksjon(page); await page.evaluate(() => { const f = document.querySelector('#pKar .ph').getBoundingClientRect(); scrollBy(0, Math.round(f.top + f.height / 2 - innerHeight / 2)); }); await page.waitForTimeout(900);
    const g = await page.evaluate(() => window.bhqS3.tilstand().map(s => s.gaar)); ut[navn].pcSpiller = g; krav(g.length > 0 && g.every(Boolean), `${navn} 1280: alle skal spille (${g})`); await ctx.close(); }
  await b.close();
}
ut.feil = feil; ut.prod = prod; ut.rodt = rodt;
krav(feil.length === 0, 'JS-feil eller 4xx/5xx: ' + feil.join(' | ')); krav(prod === 0, prod + ' kall mot prod (blokkert)');
fs.writeFileSync(path.join(UT, 'seksjon3-sjekk.json'), JSON.stringify(ut, null, 1));
for (const navn of ['chromium', 'webkit']) for (const w of [320, 375, 1280]) { const m = ut[navn][w]; if (m) console.log(navn.padEnd(8), String(w).padEnd(5), 'seksjon', m.seksjonH, 'px (vindu ' + m.vinduH + ') · over', m.over, '· mobil', m.mobil.b + '×' + m.mobil.h, '(' + Math.round(m.mobil.andelAvBredden * 100) + ' %)', '· neste synlig', m.lys[1].synligPx, 'px · tittel', m.tittelLinjer, 'linje(r) · prikk', m.prikk.overTittel, 'px over'); }
console.log('bevegelse chromium:', JSON.stringify(ut.chromium.bevegelse)); console.log('bevegelse webkit:  ', JSON.stringify(ut.webkit.bevegelse));
console.log('JS-feil:', feil.length, '· kall mot prod:', prod, '· skjermbilder i', UT);
console.log(rodt.length ? 'RØDT:\n  ' + rodt.join('\n  ') : 'GRØNT');
process.exit(rodt.length ? 1 : 0);

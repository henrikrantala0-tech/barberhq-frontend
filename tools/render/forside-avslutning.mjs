// tools/render/forside-avslutning.mjs — forsiden (site/no/index.html): seksjon 4 «Bygd for å fylle stolen», seksjon 5
// (avslutningen) og footeren. Erstatter cta-kontrast.mjs (kontrasten mot bildet i den gamle .final-cta; slettet 08.12.2026).
//   node tools/render/forside-avslutning.mjs
// 320, 375 og 1280 i Chromium og WebKit: JS-feil, sideveis scroll, kall mot prod (blokkeres og telles), rekkefølgen på seksjonene,
// tekstene, lenkene (fila de peker på finnes), ikonfargene, oppsettet (PC: tittel til venstre / rader til høyre, tekst til venstre /
// bilde til høyre; mobil: stablet, bildet over teksten), at bildet er lastet og maskert uten hard kant, kontrasten mellom hver
// tekst i seksjon 5 og det lyseste som ligger bak, inntoningen (og at alt står ferdig ved redusert bevegelse), og at footeren har
// de samme lenkene som de andre markedssidene (priser.html) — «Alt på ett sted» skal treffe seksjon 3.
// Bilder → .render-ut/forside-avslutning/: seksjon4-<bredde>.png, seksjon5-<bredde>.png og footer-<bredde>.png.
// Skriver avslutning-sjekk.json. Avslutter med kode 1 hvis noe er rødt.
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import sharp from 'sharp';
import { REPO, startServer, tegnet, stille } from './fixtures/forside-felles.mjs';
const UT = path.join(REPO, '.render-ut/forside-avslutning'); fs.mkdirSync(UT, { recursive: true });
const { forside: BASE } = await startServer();
const UTKAST = path.join(REPO, 'site/no');   // lenkene på siden er relative til site/no/
let prod = 0; const feil = [], rodt = [], krav = (ok, t) => { if (!ok) rodt.push(t); return ok; };
async function ny(b, w, h, opt = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 800, hasTouch: w < 800, reducedMotion: 'no-preference', ...opt });
  const page = await ctx.newPage(), navn = b.browserType().name(); page.on('pageerror', e => feil.push(`${navn} ${w}: ${e.message}`));
  await page.route('**/*', r => { const u = r.request().url();
    if (u.includes('api.trybarberhq.com/api/dashboard/session') && r.request().method() === 'GET') return r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': r.request().headers()['origin'] || '*', 'access-control-allow-credentials': 'true' }, body: '{}' });
    if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); } return r.continue(); });
  await page.goto(BASE, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready); await tegnet(page);
  return { ctx, page };
}
const lum = ([r, g, bl]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(bl); };
const kontrast = (a, c) => { const x = lum(a), y = lum(c); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2); };
// Inntoningen i seksjonen er ferdig for delene som er i vinduet: ingen overgang går, og de står i full styrke (maks 20 s —
// tones de aldri inn, feiler sjekken etterpå med styrken den så). Venter på utfallet, ikke en fast tid (18.12.2026).
const tonetInn = (page, sel) => page.waitForFunction(sel => [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })
  .every(e => e.getAnimations().length === 0 && getComputedStyle(e).opacity === '1'), sel, { timeout: 20000 }).catch(() => {});
// Skroll seksjonen inn (bildet lastes lat), vent på bildet og på inntoningen.
async function tilSeksjon(page, id) {
  await page.evaluate(id => document.getElementById(id).scrollIntoView({ block: 'start' }), id); await tegnet(page);
  await page.evaluate(async () => { const b = document.querySelector('.slutt-bilde'); if (b.getBoundingClientRect().top < innerHeight * 2 && !b.complete) await new Promise(r => { b.addEventListener('load', r); b.addEventListener('error', r); }); });
  await tonetInn(page, '#' + id + ' .tone');
}
// Boksen til et element, i vinduets koordinater.
const boks = (page, sel) => page.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }, sel);
// Hele elementet inn i vinduet (vinduet gjøres høyt nok), og boksen i vinduets koordinater. IKKE helsidebilde (fullPage): da gjør
// nettleseren vinduet like høyt som siden et øyeblikk, heroen (som følger vindushøyden) vokser, og utsnittet treffer feil sted.
async function iVinduet(page, sel, w, h) {
  const hh = await page.evaluate(sel => Math.ceil(document.querySelector(sel).getBoundingClientRect().height), sel);
  await page.setViewportSize({ width: w, height: Math.max(h, hh + 20) }); await page.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: 'end' }), sel); await stille(page); await tegnet(page);
  return boks(page, sel);
}
async function bilde(page, sel, fil, w, h) { const r = await iVinduet(page, sel, w, h); await page.screenshot({ path: path.join(UT, fil), clip: { x: 0, y: r.y, width: w, height: r.h } }); }
// Fasiten for footeren: en annen markedsside (priser.html — tools/check-nav.mjs holder mal-sidene like). Lenketekst + adresse;
// lenka til forsidens seksjon 3 heter «index.html#produkt» der og «#produkt» på forsiden selv.
const side = fs.readFileSync(path.join(REPO, 'site/no/priser.html'), 'utf8'), fotStart = side.indexOf('<footer class="foot">'), fot = side.slice(fotStart, side.indexOf('</footer>', fotStart));
const fasitFot = [...fot.matchAll(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map(m => (m[2].replace(/<[^>]+>/g, '').trim() || 'ikon') + ' → ' + m[1].replace(/^index\.html#/, '#'));
const TEKST = { merke: 'Med Vekst', h4: 'Bygd for å fylle stolen.', l4: 'Fire verktøy som henter kundene tilbake og gir deg nye.',
  rader: ['Automatisk rebooking|Opptil to SMS når det er tid for ny klipp.|rgb(77, 139, 255)', 'Verving|Kunder verver venner. Du styrer rabatten.|rgb(177, 140, 240)', 'Før du drar|SMS til kunder som bør klippe seg før ferien din.|rgb(224, 132, 74)', 'Lojalitetsprogram|Kunden fyller kortet. Du setter reglene.|rgb(62, 207, 126)'],
  lenke: 'Se alle funksjoner', h5: 'Lag bookingsiden din i dag.', l5: 'Fra skjema til ferdig side med en gang.', punkter: ['Ingen provisjon per booking', 'Bare du på siden', 'Gratis å starte'], knapp: 'Kom i gang gratis', note: 'Ingen kort · Gratis uten tidsgrense' };
const ut = {};
for (const motor of [chromium, webkit]) {
  const navn = motor.name(); let b; try { b = await motor.launch(); } catch (e) { krav(false, navn + ' kunne ikke startes: ' + String(e.message).split('\n')[0]); continue; }
  const u = ut[navn] = {};
  for (const [w, h] of [[320, 568], [375, 812], [1280, 800]]) {
    const pc = w >= 1000, m = u[w] = {};
    // ── Inntoningen (med bevegelse): skjult før seksjonen er i bildet, synlig etterpå ──
    { const { ctx, page } = await ny(b, w, h);
      // .tone-klar settes av scriptet, og delene under bretten toner da fra 1 til 0 over 0,7 s. Målingen venter til den overgangen
      // er ferdig: uten ikonfonten (08.12.2026) er siden ferdig lastet tidligere, og målingen traff midt i den (0,0075 i stedet for 0).
      await page.waitForFunction(() => [...document.querySelectorAll('.tone')].every(e => e.getAnimations().length === 0), null, { timeout: 5000 });
      m.foer = await page.evaluate(() => ({ klar: document.documentElement.classList.contains('tone-klar'), styrke: [...document.querySelectorAll('.tone')].map(e => +getComputedStyle(e).opacity) }));
      await tilSeksjon(page, 'vekst'); await page.evaluate(() => document.querySelector('.fyll-lenke').scrollIntoView({ block: 'center' })); await tegnet(page); await tonetInn(page, '#vekst .tone');
      m.etter4 = await page.evaluate(() => [...document.querySelectorAll('#vekst .tone')].map(e => +(+getComputedStyle(e).opacity).toFixed(2)));
      m.animerer = await page.evaluate(() => [...new Set([...document.querySelectorAll('.tone')].flatMap(e => getComputedStyle(e).transitionProperty.split(', ')))].sort().join(', '));
      await tilSeksjon(page, 'slutt'); m.etter5 = await page.evaluate(() => +(+getComputedStyle(document.querySelector('#slutt .tone')).opacity).toFixed(2));
      krav(m.foer.klar && m.foer.styrke.every(x => x === 0), `${navn} ${w}: delene skal være skjult til de kommer i bildet (${JSON.stringify(m.foer)})`);
      krav(m.etter4.every(x => x === 1) && m.etter5 === 1, `${navn} ${w}: delene skal være tonet inn når de er i bildet (${m.etter4.join('/')} · ${m.etter5})`);
      krav(m.animerer === 'opacity, transform', `${navn} ${w}: bare opacity og transform skal animeres (${m.animerer})`);
      await ctx.close(); }
    // ── Resten måles med redusert bevegelse: alt står ferdig ──
    const { ctx, page } = await ny(b, w, h, { reducedMotion: 'reduce' });
    m.redusert = await page.evaluate(() => ({ klar: document.documentElement.classList.contains('tone-klar'), styrke: [...document.querySelectorAll('.tone')].every(e => getComputedStyle(e).opacity === '1') }));
    krav(!m.redusert.klar && m.redusert.styrke, `${navn} ${w}: ved redusert bevegelse skal alt stå ferdig (${JSON.stringify(m.redusert)})`);
    await tilSeksjon(page, 'vekst'); await tilSeksjon(page, 'slutt');
    m.over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); krav(m.over === 0, `${navn} ${w}: sideveis scroll (${m.over} px)`);
    m.rekkefolge = await page.evaluate(() => [...document.querySelectorAll('body > section, body > footer')].map(e => e.id || e.className).join(' → '));
    krav(m.rekkefolge.endsWith('produkt → vekst → slutt → foot') && !/vekst-plass/.test(m.rekkefolge), `${navn} ${w}: rekkefølgen etter seksjon 3 (${m.rekkefolge})`);
    // Seksjon 4
    const s4 = m.s4 = await page.evaluate(() => { const q = s => document.querySelector(s), t = e => e.textContent.replace(/\s+/g, ' ').trim(), r = e => e.getBoundingClientRect(), merke = q('.fyll-merke'), cs = getComputedStyle(merke);
      return { hoyde: Math.round(r(q('#vekst')).height), merke: t(merke), merkeFarge: cs.color, merkeKant: cs.borderTopWidth + ' ' + cs.borderTopColor, merkeRadius: parseFloat(cs.borderTopLeftRadius) >= r(merke).height / 2,
        h: t(q('#fyllTittel')), hLinjer: Math.round(r(q('#fyllTittel')).height / parseFloat(getComputedStyle(q('#fyllTittel')).lineHeight)), l: t(q('.fyll-linje')),
        rader: [...document.querySelectorAll('.fyll-rad')].map(e => t(e.querySelector('h3')) + '|' + t(e.querySelector('p')) + '|' + getComputedStyle(e.querySelector('svg')).color),
        ikoner: [...document.querySelectorAll('.fyll-rad svg')].map(e => Math.round(r(e).width) + '×' + Math.round(r(e).height)), bokser: [...document.querySelectorAll('.fyll-rad')].some(e => { const c = getComputedStyle(e); return c.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(c.borderLeftWidth) > 0; }),
        linjer: [...document.querySelectorAll('.fyll-rad')].map(e => getComputedStyle(e).borderBottomWidth + ' ' + getComputedStyle(e).borderBottomColor), lenke: t(q('.fyll-lenke')), lenkeHref: q('.fyll-lenke').getAttribute('href'), lenkeHoyde: Math.round(r(q('.fyll-lenke')).height), pil: !!q('.fyll-lenke svg'),
        toppHoyre: Math.round(r(q('.fyll-topp')).right), toppBunn: Math.round(r(q('.fyll-topp')).bottom), raderVenstre: Math.round(r(q('.fyll-rader')).left), raderTopp: Math.round(r(q('.fyll-rader')).top), toppJuster: getComputedStyle(q('.fyll-topp')).textAlign }; });
    krav(s4.merke === TEKST.merke && s4.merkeFarge === 'rgb(212, 160, 63)' && s4.merkeKant.startsWith('1px') && s4.merkeRadius, `${navn} ${w}: merket «Med Vekst» (gull, tynn kant, pilleform): ${JSON.stringify([s4.merke, s4.merkeFarge, s4.merkeKant, s4.merkeRadius])}`);
    krav(s4.h === TEKST.h4 && s4.l === TEKST.l4, `${navn} ${w}: tittel/linje i seksjon 4 (${s4.h} / ${s4.l})`);
    krav(JSON.stringify(s4.rader) === JSON.stringify(TEKST.rader), `${navn} ${w}: radene i seksjon 4 (${JSON.stringify(s4.rader)})`);
    krav(!s4.bokser && s4.linjer.every(x => x.startsWith('1px')) && s4.ikoner.every(x => x === '24×24'), `${navn} ${w}: rader med hårlinjer, uten bokser, ikon 24 px (${JSON.stringify([s4.bokser, s4.linjer, s4.ikoner])})`);
    // Lenka: fila finnes, og ankeret er det funksjoner-siden svarer på (tools/render/funksjoner-anker.mjs sjekker selve hoppet).
    krav(s4.lenke === TEKST.lenke && s4.pil && s4.lenkeHoyde >= 44 && s4.lenkeHref === 'funksjoner.html#fa-kunder-tilbake' && fs.existsSync(path.resolve(UTKAST, s4.lenkeHref.split('#')[0]))
      && fs.readFileSync(path.resolve(UTKAST, s4.lenkeHref.split('#')[0]), 'utf8').includes('id="fa-kunder-tilbake"'), `${navn} ${w}: lenka «Se alle funksjoner» (${JSON.stringify([s4.lenke, s4.lenkeHref, s4.lenkeHoyde])})`);
    krav(pc ? (s4.toppHoyre <= s4.raderVenstre && s4.toppJuster === 'left') : (s4.toppBunn <= s4.raderTopp && s4.toppJuster === 'center'), `${navn} ${w}: oppsettet i seksjon 4 (${JSON.stringify([s4.toppHoyre, s4.raderVenstre, s4.toppBunn, s4.raderTopp, s4.toppJuster])})`);
    // Seksjon 5
    const s5 = m.s5 = await page.evaluate(() => { const q = s => document.querySelector(s), t = e => e.textContent.replace(/\s+/g, ' ').trim(), r = e => e.getBoundingClientRect(), b = q('.slutt-bilde'), cs = getComputedStyle(b), kn = q('.slutt a.btn');
      return { hoyde: Math.round(r(q('#slutt')).height), h: t(q('#sluttTittel')), hLinjer: Math.round(r(q('#sluttTittel')).height / parseFloat(getComputedStyle(q('#sluttTittel')).lineHeight)), l: t(q('.slutt-linje')), punkter: [...document.querySelectorAll('.slutt-punkter li')].map(t), hakeFarge: [...new Set([...document.querySelectorAll('.slutt-punkter svg')].map(e => getComputedStyle(e).color))].join(),
        knapp: t(kn), knappHref: kn.getAttribute('href'), knappFarge: getComputedStyle(kn).backgroundColor + ' / ' + getComputedStyle(kn).color, knappHoyde: Math.round(r(kn).height), note: t(q('.slutt-note')),
        bildeLastet: b.complete && b.naturalWidth > 0, bildeFil: b.currentSrc.split('/').pop(), maske: (cs.maskImage || cs.webkitMaskImage || '').split('linear-gradient').length - 1, sammen: cs.maskComposite || cs.webkitMaskComposite || '',
        bildeBunn: Math.round(r(b).bottom), bildeVenstre: Math.round(r(b).left), tekstTopp: Math.round(r(q('#sluttTittel')).top), tekstHoyre: Math.round(Math.max(...[...q('.slutt-tekst').querySelectorAll('h2,p,li,a')].map(e => r(e).right))), tekstJuster: getComputedStyle(q('.slutt-tekst')).textAlign, paneler: !!q('#slutt .hjorne, #slutt svg .panel') }; });
    krav(s5.h === TEKST.h5 && s5.l === TEKST.l5 && JSON.stringify(s5.punkter) === JSON.stringify(TEKST.punkter) && s5.hakeFarge === 'rgb(77, 139, 255)', `${navn} ${w}: tekstene i seksjon 5 (${JSON.stringify([s5.h, s5.l, s5.punkter, s5.hakeFarge])})`);
    krav(s5.knapp === TEKST.knapp && s5.knappFarge === 'rgb(37, 99, 235) / rgb(255, 255, 255)' && s5.knappHoyde >= 44 && s5.knappHref === 'kom-i-gang.html' && fs.existsSync(path.resolve(UTKAST, s5.knappHref)) && s5.note === TEKST.note, `${navn} ${w}: knappen i seksjon 5 (${JSON.stringify([s5.knapp, s5.knappFarge, s5.knappHref, s5.note])})`);
    krav(s5.bildeLastet && s5.maske === (pc ? 2 : 1) && !s5.paneler, `${navn} ${w}: bildet i seksjon 5 skal være lastet og maskert (${JSON.stringify([s5.bildeLastet, s5.bildeFil, s5.maske, s5.sammen])})`);
    krav(pc ? (s5.tekstJuster === 'left' && s5.tekstHoyre <= s5.bildeVenstre + 0.3 * (w - s5.bildeVenstre)) : (s5.tekstJuster === 'center' && s5.tekstTopp > s5.bildeBunn - 140), `${navn} ${w}: oppsettet i seksjon 5 (${JSON.stringify([s5.tekstJuster, s5.tekstHoyre, s5.bildeVenstre, s5.tekstTopp, s5.bildeBunn])})`);
    // Bilder av seksjonene (med teksten), så bakgrunnen alene til kontrast og kanter.
    // Menylinja står fast øverst og ville ligget over toppen av seksjonen i bildene.
    await page.addStyleTag({ content: '.nav{visibility:hidden!important}' });
    if (navn === 'chromium' && w !== 320) { await bilde(page, '#vekst', `seksjon4-${w}.png`, w, h); await bilde(page, 'footer.foot', `footer-${w}.png`, w, h); await bilde(page, '#slutt', `seksjon5-${w}.png`, w, h); }
    const sb = await iVinduet(page, '#slutt', w, h), bb = await boks(page, '.slutt-bilde');
    const felt = await page.evaluate(() => [...document.querySelectorAll('#sluttTittel, .slutt-linje, .slutt-punkter li, .slutt-note')].map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number); return { navn: e.id || e.className || e.textContent.trim(), x: Math.max(0, Math.round(r.left)), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), farge: c }; }));
    const st = await page.addStyleTag({ content: '.slutt-tekst{visibility:hidden!important}' }); await tegnet(page);
    const { data } = await sharp(await page.screenshot({ clip: { x: 0, y: sb.y, width: w, height: sb.h } })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const px = (x, y) => { const i = (y * w + x) * 3; return [data[i], data[i + 1], data[i + 2]]; };
    m.kontrast = felt.map(f => { let lysest = [0, 0, 0], l = -1;   // lyseste 8 × 8-felt bak teksten
      for (let y = f.y - sb.y; y + 8 <= f.y - sb.y + f.h; y += 4) for (let x = f.x; x + 8 <= Math.min(w, f.x + f.w); x += 4) { let r = 0, g = 0, bl = 0; for (let dy = 0; dy < 8; dy++) for (let dx = 0; dx < 8; dx++) { const p = px(x + dx, y + dy); r += p[0]; g += p[1]; bl += p[2]; } const c = [r / 64, g / 64, bl / 64], v = lum(c); if (v > l) { l = v; lysest = c.map(Math.round); } }
      return { navn: f.navn.slice(0, 26), kontrast: kontrast(f.farge, lysest), bak: lysest.join(',') }; });
    krav(m.kontrast.every(k => k.kontrast >= 4.5), `${navn} ${w}: teksten i seksjon 5 mot bildet (${JSON.stringify(m.kontrast.filter(k => k.kontrast < 4.5))})`);
    // Kantene på bildet: fargen langs ytterkanten skal være sidens bakgrunn (10,10,10) — ingen hard kant. Viewportkanter teller ikke.
    const avvik = pkt => Math.max(...pkt.map(([x, y]) => Math.max(...px(Math.min(w - 1, Math.max(0, x)), Math.min(sb.h - 1, Math.max(0, y))).map(v => Math.abs(v - 10)))));
    const x0 = bb.x, x1 = Math.min(w, bb.x + bb.w) - 1, y0 = bb.y - sb.y, y1 = y0 + bb.h - 1, bort = (a, c, n = 60) => Array.from({ length: n }, (_, i) => Math.round(a + (c - a) * i / (n - 1)));
    m.kanter = { topp: avvik(bort(x0, x1).map(x => [x, y0 + 1])), bunn: avvik(bort(x0, x1).map(x => [x, y1 - 1])), venstre: bb.x > 0 ? avvik(bort(y0, y1).map(y => [x0 + 1, y])) : 'viewportkant', hoyre: bb.x + bb.w < w ? avvik(bort(y0, y1).map(y => [x1 - 1, y])) : 'viewportkant' };
    krav(Object.values(m.kanter).every(v => v === 'viewportkant' || v <= 5), `${navn} ${w}: hard kant rundt bildet i seksjon 5 (${JSON.stringify(m.kanter)})`);
    // Bildet skal faktisk synes der det skal: lyseste punkt i bildeflaten.
    let maks = 0; for (let y = y0; y <= y1; y += 3) for (let x = x0; x <= x1; x += 3) maks = Math.max(maks, px(x, y)[0]); m.lysestIBildet = maks; krav(maks > 120, `${navn} ${w}: bildet i seksjon 5 synes ikke (lyseste punkt ${maks})`);
    await st.evaluate(e => e.remove());
    // Footeren
    m.fot = await page.evaluate(() => ({ lenker: [...document.querySelectorAll('footer.foot a')].map(a => (a.textContent.trim() || 'ikon') + ' → ' + a.getAttribute('href')), mal: (() => { const e = document.getElementById('produkt'); return e ? e.querySelector('h2').textContent.trim() : null; })(),
      // Ikonene er inline SVG (Tabler-ikonfonten på 790 KB lastes ikke lenger, 08.12.2026): tre ikoner, 16 × 16, tegnet i lenkens farge.
      ikoner: (l => l.length === 3 && !document.querySelector('link[href*="tabler"]') ? l.map(a => { const s = a.querySelector('svg'), b = s && s.getBoundingClientRect(); return !!s && !a.querySelector('i') && Math.round(b.width) === 16 && Math.round(b.height) === 16 && s.querySelectorAll('path').length > 0 && getComputedStyle(s).stroke === getComputedStyle(a).color; }) : [false])([...document.querySelectorAll('.foot-social a')]), logo: (() => { const i = document.querySelector('.foot-brand img'); return i.complete && i.naturalWidth > 0; })(), hoyde: Math.round(document.querySelector('footer.foot').getBoundingClientRect().height) }));
    krav(JSON.stringify(m.fot.lenker) === JSON.stringify(fasitFot), `${navn} ${w}: footeren skal ha de samme lenkene som priser.html (${JSON.stringify(m.fot.lenker)} mot ${JSON.stringify(fasitFot)})`);
    krav(m.fot.mal === 'Alt du trenger!' && m.fot.logo && m.fot.ikoner.every(Boolean), `${navn} ${w}: «Alt på ett sted» skal treffe seksjon 3, logo og ikoner skal vises (${JSON.stringify([m.fot.mal, m.fot.logo, m.fot.ikoner])})`);
    await ctx.close();
  }
  await b.close();
}
krav(feil.length === 0, 'JS-feil: ' + feil.join(' | ')); krav(prod === 0, prod + ' kall mot prod (blokkert)');
fs.writeFileSync(path.join(UT, 'avslutning-sjekk.json'), JSON.stringify({ ut, feil, prod, rodt }, null, 1));
for (const [navn, u] of Object.entries(ut)) for (const [w, m] of Object.entries(u)) { if (!m.s4 || !m.s5 || !m.kontrast) continue;
  console.log(navn.padEnd(8), String(w).padEnd(5), `seksjon 4: ${m.s4.hoyde} px (tittel ${m.s4.hLinjer} linje(r)) · seksjon 5: ${m.s5.hoyde} px (tittel ${m.s5.hLinjer} linje(r), bilde ${m.s5.bildeFil}) · footer ${m.fot.hoyde} px · over ${m.over}`);
  console.log(' '.repeat(15) + 'kontrast i seksjon 5: ' + m.kontrast.map(k => `${k.navn} ${k.kontrast}`).join(' · '));
  console.log(' '.repeat(15) + 'kanter (avvik fra bakgrunnen): ' + JSON.stringify(m.kanter) + ' · lyseste punkt i bildet ' + m.lysestIBildet + ' · inntoning ' + m.etter4.join('/') + ' · ' + m.etter5); }
console.log('footer-lenker:', fasitFot.length, '· JS-feil:', feil.length, '· kall mot prod:', prod, '· bilder i', UT); console.log(rodt.length ? 'RØDT:\n  ' + rodt.join('\n  ') : 'GRØNT');
process.exit(rodt.length ? 1 : 0);

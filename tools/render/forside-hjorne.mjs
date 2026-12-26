// tools/render/forside-hjorne.mjs — forsiden (site/no/index.html): Hjørne-bakgrunnen i heroen (fra 1000 px) — uttoningen og
// «aktivt panel» når mobilen bytter skjerm. Måler også bildetider, så den går alene i for-push (ALENE).
//   node tools/render/forside-hjorne.mjs                     hele sjekken, Chromium og WebKit
//   node tools/render/forside-hjorne.mjs meny 0.4 0.5 0.6    bare kontrasten bak menylenkene (Chromium), for hver slørstyrke —
//                                                            til å finne den laveste styrken som holder 4,5 : 1
//   · UTTONINGEN (1280 × 800, 1440 × 900, 2276 × 1209, bare bakgrunnen, hvilestillingen): ingen hard kant nederst i heroen (de
//     nederste radene er sidens #0a0a0a, og overgangen til seksjon 2 har ikke noe hopp), ingen vannrett kant i nederste
//     tredjedel, og panel-4 leses omtrent like godt som panel-3 øverst (sammenlignes med før-bildet fra hjorne-streker.mjs).
//   · MENYEN: kontrasten mellom hver menylenke og det som ligger bak, i alle tre tilstandene (hvert panel aktivt), på
//     1000–2276 px. Kravet er 4,5 : 1. Den laveste verdien per bredde rapporteres.
//   · AKTIVT PANEL: riktig panel lyser (full styrke + lyset) og de andre er dempet til halv hvilestyrke, etter trykk på en
//     fremdriftsstrek og etter at byttet skjer av seg selv; bare opacity animeres; panel-4 er aldri aktivt, men synes;
//     hvilestilling ved redusert bevegelse; ingenting under 1000 px; stille når heroen er ute av syne.
//     Tre bilder av heroen på 1280 × 800, ett per tilstand → .render-ut/forside-hjorne/TESTDATA-hjorne-aktivt-panel-<1|2|3>.png.
//   · Bildetider (rAF) under et bytte (hodeløs nettleser uten skjermkort: en øvre grense; rapporteres, feiler ikke).
// Skriver .render-ut/forside-hjorne/hjorne-sjekk.json. Avslutter med kode 1 hvis noe er rødt. Menyens innloggingssjekk besvares
// her; alt annet mot prod blokkeres og telles.
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import sharp from 'sharp';
import { REPO, startServer } from './fixtures/forside-felles.mjs';
const UT = path.join(REPO, '.render-ut/forside-hjorne'); fs.mkdirSync(UT, { recursive: true });
const { forside: BASE } = await startServer();
const BARE_MENY = process.argv[2] === 'meny', STYRKER = process.argv.slice(3).map(Number).filter(x => x >= 0 && x <= 1);
const BREDDER = [[1000, 800], [1100, 800], [1200, 800], [1280, 800], [1366, 768], [1440, 900], [1600, 900], [1920, 1080], [2276, 1209]];
let prod = 0; const feil = [], rodt = [], krav = (ok, t) => { if (!ok) rodt.push(t); return ok; };
async function ny(b, w, h, sok = '', opt = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 800, hasTouch: w < 800, reducedMotion: 'no-preference', ...opt });
  const page = await ctx.newPage(), navn = b.browserType().name(); page.on('pageerror', e => feil.push(`${navn} ${w}: ${e.message}`));
  await page.route('**/*', r => { const u = r.request().url();
    if (u.includes('api.trybarberhq.com/api/dashboard/session') && r.request().method() === 'GET') return r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': r.request().headers()['origin'] || '*', 'access-control-allow-credentials': 'true' }, body: '{}' });
    if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); } return r.continue(); });
  await page.goto(BASE, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(w >= 1000 && opt.reducedMotion !== 'reduce' ? 1900 : 400);   // PC med bevegelse: inngangen (vifta) er ferdig
  return { ctx, page };
}
const lum = ([r, g, bl]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(bl); };
const kontrast = (a, c) => { const x = lum(a), y = lum(c); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2); };
function snitt(d, W, x0, y0, bw, bh) { let r = 0, g = 0, bl = 0; for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) { const i = (y * W + x) * 3; r += d[i]; g += d[i + 1]; bl += d[i + 2]; } const n = bw * bh; return [Math.round(r / n), Math.round(g / n), Math.round(bl / n)]; }
const STATE = () => window.bhqHero.hjorne();
// Laveste kontrast bak menylenkene på én bredde, over alle tre tilstandene. slor: overstyr slørstyrken (til prøving), ellers sidens egen.
async function meny(b, w, h, slor) {
  const { ctx, page } = await ny(b, w, h); let minst = 99, hvor = '';
  if (slor !== undefined) await page.addStyleTag({ content: `.bg-hjorne::before{opacity:${slor}!important}` });
  await page.addStyleTag({ content: '.nav *{transition:none!important}' });
  for (const s of [0, 1, 2]) { await page.evaluate(s => window.bhqHero.vis(s), s); await page.waitForTimeout(850);
    // Fargen leses først når vaktas egen skjuling fra forrige tilstand er helt borte. Overgangen (color .2s) kan stå stille i sekunder i WebKit når
    // maskinen er presset; da leste vakta sin egen gjennomsiktige tekst (kontrast 1,06). Derfor er overgangene i menyen av i hele målingen.
    const lenker = await page.evaluate(() => [...document.querySelectorAll('.nav a')].filter(a => a.checkVisibility() && !a.classList.contains('nav-cta') && a.textContent.trim()).map(a => { const r = a.getBoundingClientRect(), c = getComputedStyle(a).color.match(/[\d.]+/g).slice(0, 3).map(Number); return { tekst: a.textContent.trim(), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), farge: c }; }));
    krav(lenker.length >= 4 && lenker.every(l => Math.max(...l.farge) > 0), `menylenkene hadde ingen lesbar farge på ${w} (${JSON.stringify(lenker.map(l => l.farge))})`);
    // Teksten skjules UTEN overgang (lenkene har transition:color .2s — ellers måles halvveis skjult tekst som bakgrunn).
    const st = await page.addStyleTag({ content: '.nav *{color:transparent!important;transition:none!important}.nav svg,.nav img{opacity:0!important}' }); await page.waitForTimeout(150);
    const { data } = await sharp(await page.screenshot({ clip: { x: 0, y: 0, width: w, height: 120 } })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (const l of lenker) { if (l.y + l.h > 118 || l.x < 0 || l.x + l.w > w) continue;
      for (let x = l.x; x + 12 <= l.x + l.w; x += 6) { const bak = snitt(data, w, x, l.y, 12, l.h), k = kontrast(l.farge, bak);   // lyseste felt (12 px bredt) bak lenka
        if (k < minst) { minst = k; hvor = `«${l.tekst}» ved x ${x}, panel-${s + 1} aktivt, bakgrunn rgb(${bak})`; } } }
    await st.evaluate(e => e.remove());
  }
  await ctx.close(); return { minsteKontrast: minst, hvor };
}

if (BARE_MENY) {
  const b = await chromium.launch();
  for (const slor of STYRKER.length ? STYRKER : [undefined]) { const rad = [];
    for (const [w, h] of BREDDER) { const m = await meny(b, w, h, slor); rad.push(`${w}: ${m.minsteKontrast}`); if (m.minsteKontrast < 4.5) console.log('   under 4,5 på', w, '·', m.hvor); }
    console.log('slør', slor === undefined ? '(sidens egen)' : slor, '→', rad.join(' · ')); }
  await b.close(); console.log('JS-feil:', feil.length ? feil : 'ingen', '· kall mot prod:', prod); process.exit(0);
}

const ut = { chromium: {}, webkit: {} };
for (const motor of [chromium, webkit]) {
  const navn = motor.name(); let b; try { b = await motor.launch(); } catch (e) { krav(false, navn + ' kunne ikke startes: ' + String(e.message).split('\n')[0]); continue; }
  const u = ut[navn];
  // ── Uttoningen (hvilestillingen) ──
  u.uttoning = {};
  for (const [w, h] of [[1280, 800], [1440, 900], [2276, 1209]]) {
    const { ctx, page } = await ny(b, w, h, '', { reducedMotion: 'reduce' });
    await page.addStyleTag({ content: '.hero-wrap,.nav,#problem .trad-svg{visibility:hidden!important}' }); await page.waitForTimeout(200);
    const heroH = await page.evaluate(() => Math.round(document.getElementById('top').getBoundingClientRect().height));
    const { data } = await sharp(await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: w, height: heroH + 40 } })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const rad = y => { let s = 0, mx = 0; for (let x = 0; x < w; x++) { const i = (y * w + x) * 3, v = (data[i] + data[i + 1] + data[i + 2]) / 3; s += v; mx = Math.max(mx, v); } return { snitt: +(s / w).toFixed(2), maks: Math.round(mx) }; };
    const nederst = [heroH - 60, heroH - 20, heroH - 3].map(rad), under = rad(heroH + 10);
    let lengsteKant = 0; for (let y = Math.round(heroH * .66); y < heroH - 1; y++) { let n = 0; for (let x = 0; x < w; x++) { const a = ((y + 1) * w + x) * 3, c = ((y - 1) * w + x) * 3; if (Math.abs(data[a + 1] - data[c + 1]) >= 3) n++; } lengsteKant = Math.max(lengsteKant, n); }
    const s = Math.max(w / 2560, heroH / 1440), X = x => Math.round(w - (2560 - x) * s), y18 = Math.round(heroH * .18);   // 18 % ned: under sløret bak menyen
    const p3 = snitt(data, w, X(1739.2 + 79) - 8, y18 - 10, 16, 20), p4 = snitt(data, w, X(1516 + 79) - 8, y18 - 10, 16, 20);
    const m = u.uttoning[w + '×' + h] = { heroH, nederst, under, lengsteVannretteKantINederstTredjedel: lengsteKant, panel3: p3, panel4: p4, kontrastMotBakgrunn: { panel3: kontrast(p3, [10, 10, 10]), panel4: kontrast(p4, [10, 10, 10]) } };
    krav(nederst.every(r => Math.abs(r.snitt - under.snitt) <= 1.2 && r.maks <= 22), `${navn} ${w}: hard kant nederst i heroen (${JSON.stringify(nederst)} mot ${JSON.stringify(under)})`);
    krav(lengsteKant < 60, `${navn} ${w}: vannrett kant i nederste tredjedel av heroen (${lengsteKant} px lang)`);
    krav(m.kontrastMotBakgrunn.panel4 >= 1.6 && m.kontrastMotBakgrunn.panel4 >= m.kontrastMotBakgrunn.panel3 * .5, `${navn} ${w}: panel-4 leses ikke tydelig øverst i hvilestillingen (${JSON.stringify(m.kontrastMotBakgrunn)})`);
    await ctx.close();
  }
  if (navn === 'chromium') {   // før-bildet (2×, utsnitt fra 44 % av bredden): samme punkter
    const fil = path.join(UT, 'TESTDATA-hjorne-1280-for.png');
    if (fs.existsSync(fil)) { const { data, info } = await sharp(fil).removeAlpha().raw().toBuffer({ resolveWithObject: true }); const w = 1280, heroH = u.uttoning['1280×800'].heroH, s = Math.max(w / 2560, heroH / 1440);
      const px = x => Math.round((w - (2560 - x) * s - w * .44) * 2), y = Math.round(heroH * .18 * 2), f = x => snitt(data, info.width, px(x) - 16, y - 20, 32, 40);
      const p3 = f(1739.2 + 79), p4 = f(1516 + 79); u.uttoning.foer1280 = { panel3: p3, panel4: p4, kontrastMotBakgrunn: { panel3: kontrast(p3, [10, 10, 10]), panel4: kontrast(p4, [10, 10, 10]) } }; }
  }
  // ── Menyen over panelene ──
  u.meny = {};
  for (const [w, h] of BREDDER) { const m = u.meny[w] = await meny(b, w, h); krav(m.minsteKontrast >= 4.5, `${navn} ${w}: menyteksten har kontrast ${m.minsteKontrast} mot bakgrunnen (${m.hvor})`); }
  // ── Aktivt panel ──
  { const { ctx, page } = await ny(b, 1280, 800), k = u.aktivtPanel = {}; const strek = i => page.locator('.strek').nth(i).click();
    // Hold bookingsiden fast først (er lastingen treg, kan rotasjonen alt ha gått ett steg). Et trykk på en strek slipper den igjen.
    await page.evaluate(() => window.bhqHero.vis(0)); await page.waitForTimeout(900);
    const T0 = await page.evaluate(STATE), dempet = T0.hvile.map(x => +(x * T0.dempet).toFixed(2));
    const forventet = s => dempet.map((x, i) => i === s ? T0.aktiv : x).join('/'), lysF = s => [0, 1, 2, 3].map(i => i === s ? T0.lysstyrke : 0).join('/');
    const naer = (a, f) => a.every((x, i) => Math.abs(x - +f.split('/')[i]) < .011);
    k.start = T0;
    if (navn === 'chromium') await page.screenshot({ path: path.join(UT, 'TESTDATA-hjorne-aktivt-panel-1.png') });
    // Mens byttet går: hva som animeres i bakgrunnen (CSS-overganger og Web Animations). Bare opacity er lov.
    await strek(1); await page.waitForTimeout(120);
    k.underveis = await page.evaluate(() => { const el = document.getElementById('hjorne'), eg = new Set(); let n = 0, lengst = 0;
      document.getAnimations().forEach(a => { const t = a.effect && a.effect.target; if (!t || !el.contains(t)) return; n++; lengst = Math.max(lengst, a.effect.getTiming().duration); if (a.transitionProperty) eg.add(a.transitionProperty); else a.effect.getKeyframes().forEach(kf => Object.keys(kf).forEach(p => { if (!['offset', 'easing', 'composite', 'computedOffset'].includes(p)) eg.add(p); })); });
      return { antall: n, egenskaper: [...eg].sort().join(', '), varighetMs: lengst }; });
    await page.waitForTimeout(900); k.etterTrykk = await page.evaluate(STATE);
    if (navn === 'chromium') { await page.screenshot({ path: path.join(UT, 'TESTDATA-hjorne-aktivt-panel-2.png') }); await strek(2); await page.waitForTimeout(1000); await page.screenshot({ path: path.join(UT, 'TESTDATA-hjorne-aktivt-panel-3.png') }); await strek(1); await page.waitForTimeout(900); }
    await page.waitForTimeout(8400); k.etterAvSegSelv = await page.evaluate(STATE);   // pausen etter et trykk er 8 s, så går rotasjonen videre
    krav(k.underveis.antall > 0 && k.underveis.egenskaper === 'opacity' && k.underveis.varighetMs === 600, `${navn}: bare opacity skal animeres, i 0,6 s (${JSON.stringify(k.underveis)})`);
    krav(k.start.skjerm === 0 && naer(k.start.styrke, forventet(0)) && k.start.lys.join('/') === lysF(0), `${navn}: bookingsiden skal lyse opp panel-1 og dempe de andre (${JSON.stringify(k.start)})`);
    krav(k.etterTrykk.skjerm === 1 && naer(k.etterTrykk.styrke, forventet(1)) && k.etterTrykk.lys.join('/') === lysF(1), `${navn}: kalenderen skal lyse opp panel-2 (${JSON.stringify(k.etterTrykk)})`);
    krav(k.etterAvSegSelv.skjerm === 2 && naer(k.etterAvSegSelv.styrke, forventet(2)), `${navn}: bakgrunnen skal følge byttet som skjer av seg selv, til panel-3 (${JSON.stringify(k.etterAvSegSelv)})`);
    krav([k.start, k.etterTrykk, k.etterAvSegSelv].every(t => Math.abs(t.styrke[3] - dempet[3]) < .011 && t.lys[3] === 0), `${navn}: panel-4 skal aldri være aktivt`);
    // Panel-4 (dempet) og et dempet panel-3 skal fortsatt synes: fargen midt i de loddrette armene, 18 % ned i heroen, mot bakgrunnen.
    await page.evaluate(() => window.bhqHero.vis(0)); await page.waitForTimeout(900); const st = await page.addStyleTag({ content: '.hero-wrap,.nav{visibility:hidden!important}' }); await page.waitForTimeout(150);
    { const heroH = await page.evaluate(() => Math.round(document.getElementById('top').getBoundingClientRect().height)), w = 1280, s = Math.max(w / 2560, heroH / 1440), X = x => Math.round(w - (2560 - x) * s), y = Math.round(heroH * .18);
      const { data } = await sharp(await page.screenshot({ clip: { x: 0, y: 0, width: w, height: 400 } })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const f = x => snitt(data, w, X(x) - 8, y - 10, 16, 20), p = [f(2185.6 + 79), f(1962.4 + 79), f(1739.2 + 79), f(1516 + 79)];
      k.medPanel1Aktivt = p.map((c, i) => ({ panel: i + 1, rgb: c.join(','), kontrastMotBakgrunn: kontrast(c, [10, 10, 10]) }));
      krav(k.medPanel1Aktivt.slice(1).every(x => x.kontrastMotBakgrunn >= 1.25), `${navn}: de dempede panelene skal fortsatt synes (${JSON.stringify(k.medPanel1Aktivt)})`);
      krav(k.medPanel1Aktivt[0].kontrastMotBakgrunn >= k.medPanel1Aktivt[1].kontrastMotBakgrunn * 2, `${navn}: det aktive panelet skal skille seg tydelig ut (${JSON.stringify(k.medPanel1Aktivt)})`); }
    await st.evaluate(e => e.remove());
    // Heroen ute av syne: ingenting skjer med bakgrunnen.
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(600); const foer = (await page.evaluate(STATE)).skjerm;
    await page.waitForTimeout(4200); k.uteAvSyne = { foer, etter: (await page.evaluate(STATE)).skjerm };
    krav(k.uteAvSyne.foer === k.uteAvSyne.etter, `${navn}: bakgrunnen skal stå stille når heroen er ute av syne (${JSON.stringify(k.uteAvSyne)})`);
    await ctx.close(); }
  { const { ctx, page } = await ny(b, 1280, 800, '', { reducedMotion: 'reduce' }); u.redusert = await page.evaluate(STATE);
    krav(u.redusert.skjerm === -1 && u.redusert.styrke.join('/') === u.redusert.hvile.join('/') && u.redusert.lys.join('/') === '0/0/0/0', `${navn}: redusert bevegelse skal gi hvilestillingen (${JSON.stringify(u.redusert)})`); await ctx.close(); }
  u.smalt = {};
  for (const [w, h] of [[768, 1024], [375, 812]]) { const { ctx, page } = await ny(b, w, h); await page.waitForTimeout(4000);
    const m = u.smalt[w] = { skjerm: (await page.evaluate(STATE)).skjerm, vist: await page.evaluate(() => getComputedStyle(document.getElementById('hjorne')).display), over: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) };
    krav(m.skjerm === -1 && m.vist === 'none' && m.over === 0, `${navn} ${w}: Hjørne-bakgrunnen skal ikke tegnes eller animeres under 1000 px (${JSON.stringify(m)})`); await ctx.close(); }
  // ── Bildetider under et bytte ──
  u.bildetider = {};
  for (const [w, h] of [[1280, 800], [2276, 1209]]) { const sok = '';
    const { ctx, page } = await ny(b, w, h); await page.waitForTimeout(500);
    await page.evaluate(() => { window.__t = []; let sist = performance.now(); (function r(n) { window.__t.push(n - sist); sist = n; if (window.__t.length < 400) requestAnimationFrame(r); })(sist); });
    await page.locator('.strek').nth(1).click(); await page.waitForTimeout(1300); await page.locator('.strek').nth(2).click(); await page.waitForTimeout(1300);
    const t = (await page.evaluate(() => window.__t.slice(2))).sort((x, y) => x - y);
    u.bildetider[w + (sok ? ' uten Hjørne' : ' med aktivt panel')] = { bilder: t.length, median: +t[t.length >> 1].toFixed(1), p95: +t[Math.floor(t.length * .95)].toFixed(1), lengste: +t[t.length - 1].toFixed(1) };
    await ctx.close();
  }
  await b.close();
}
krav(feil.length === 0, 'JS-feil: ' + feil.join(' | ')); krav(prod === 0, prod + ' kall mot prod (blokkert)');
fs.writeFileSync(path.join(UT, 'hjorne-sjekk.json'), JSON.stringify({ ut, feil, prod, rodt }, null, 1));
for (const navn of ['chromium', 'webkit']) { const u = ut[navn]; if (!u.uttoning) continue;
  for (const [k, m] of Object.entries(u.uttoning)) console.log(navn.padEnd(8), k.padEnd(10), m.heroH ? `nederst ${m.nederst.map(r => r.snitt + '/' + r.maks).join(' ')} · under ${m.under.snitt} · lengste kant nederst ${m.lengsteVannretteKantINederstTredjedel} px · ` : 'FØR · ', `panel-3 kontrast ${m.kontrastMotBakgrunn.panel3} · panel-4 kontrast ${m.kontrastMotBakgrunn.panel4}`);
  console.log(navn.padEnd(8), 'meny, laveste kontrast:', Object.entries(u.meny).map(([w, m]) => `${w}: ${m.minsteKontrast}`).join(' · '));
  const lavest = Object.entries(u.meny).sort((a, c) => a[1].minsteKontrast - c[1].minsteKontrast)[0]; console.log(navn.padEnd(8), '  lavest:', lavest[0], 'px ·', lavest[1].minsteKontrast, '·', lavest[1].hvor);
  const a = u.aktivtPanel; console.log(navn.padEnd(8), 'aktivt panel: start', a.start.styrke.join('/'), 'lys', a.start.lys.join('/'), '· underveis', JSON.stringify(a.underveis), '· etter trykk', a.etterTrykk.styrke.join('/'), '· av seg selv', a.etterAvSegSelv.styrke.join('/'), '· ute av syne', JSON.stringify(a.uteAvSyne));
  console.log(navn.padEnd(8), '  med panel-1 aktivt (18 % ned):', a.medPanel1Aktivt.map(x => `panel-${x.panel} rgb(${x.rgb}) ${x.kontrastMotBakgrunn}`).join(' · '));
  console.log(navn.padEnd(8), 'redusert:', u.redusert.styrke.join('/'), '· under 1000 px:', JSON.stringify(u.smalt));
  console.log(navn.padEnd(8), 'bildetider (ms):', Object.entries(u.bildetider).map(([k, t]) => `${k}: median ${t.median} p95 ${t.p95} lengste ${t.lengste}`).join(' | ')); }
console.log('JS-feil:', feil.length, '· kall mot prod:', prod); console.log(rodt.length ? 'RØDT:\n  ' + rodt.join('\n  ') : 'GRØNT');
process.exit(rodt.length ? 1 : 0);

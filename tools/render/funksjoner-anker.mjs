// tools/render/funksjoner-anker.mjs — ankeret funksjoner.html#fa-kunder-tilbake (lenket fra «Se alle funksjoner» på forsiden).
//
// «Få kunder tilbake» er andre del av den låste scenen #kjernefunksjoner, ikke en egen seksjon. Med scenen bygget hopper siden
// rett til posisjonen scenen regner ut av ScrollTrigger-en sin (t = 118 av 207); uten scenen (redusert bevegelse / uten JS)
// lander man på den statiske lista #fkFallback.
//
// Vakter (exit 1 ved avvik), i Chromium og WebKit, på desktop 1280 × 800 (Lenis på i Chromium) og mobil 375 × 812 (uten Lenis):
//   1. Direkte lasting med hashen: scrollY = scenens egen posisjon, scenen er låst (pin) og i synsfeltet, tittelen er
//      «Få kunder tilbake», første steg «Automatisk rebooking» står, rebooking-diagrammet synes, fallback-lista er skjult.
//   2. En ny ScrollTrigger.refresh() flytter ikke siden, og pin-starten er den samme som uten hash (ingen negativ start = ingen
//      låst pin). Etter at brukeren scroller, hopper siden ikke tilbake; scenen slipper i enden; tilbake på toppen står
//      telefonen på hero-plassen, og J-kroken følger samme bane som på en side lastet uten hash (0, halvveis, landing).
//   3. Ny lasting (reload) på hashen: som 1.
//   4. Klikk på lenka som peker hit (--fra <adresse> <selektor>, standard: forsiden): som 1.
//   5. Uten hash: siden starter på toppen, og målene (pin-start/-slutt for alle scener, dokumenthøyde) er de samme som med hash.
//      Med --mot <fil> (en eldre funksjoner.html) sammenlignes de samme målene og skjermbilder mot den versjonen.
//   6. Redusert bevegelse og uten JS: lander på #fkFallback (overskriften «Få kunder tilbake» øverst i synsfeltet).
// Skjermbilder → .render-ut/funksjoner-anker/. Ingen request forlater localhost bortsett fra GSAP/Lenis/fonter fra CDN.
//   node tools/render/funksjoner-anker.mjs [--mot <eldre funksjoner.html>] [--fra <side> <selektor>]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { cdnFraDisk, erCdn } from './fixtures/cdn-disk.mjs';

const REPO = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(REPO, '.render-ut/funksjoner-anker');
fs.mkdirSync(OUT, { recursive: true });
const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv.slice(i + 1, i + 3); };
const MOT = arg('--mot') ? path.resolve(arg('--mot')[0]) : null;
const FRA = arg('--fra') || ['/site/no/index.html', 'a[href$="funksjoner.html#fa-kunder-tilbake"]'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.json': 'application/json', '.ico': 'image/x-icon' };
// Serverer repo-rota (siden ligger i site/no/, lenka kan ligge et annet sted). /site/no/funksjoner-foer.html = fila fra --mot.
const server = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  const f = MOT && u === '/site/no/funksjoner-foer.html' ? MOT : path.join(REPO, u);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}`, SIDE = BASE + '/site/no/funksjoner.html', HASH = '#fa-kunder-tilbake';

const sjekker = [], sjekk = (navn, ok, detalj = '') => sjekker.push({ navn, ok: !!ok, detalj: typeof detalj === 'string' ? detalj : JSON.stringify(detalj) });
const feil = [], ute = []; let api = 0;
const sharp = (await import('sharp')).default;
// Andel piksler som skiller to skjermbilder (mer enn 24 i en kanal). Heroen har litt tidsstyrt bevegelse, så «likt» = under 1 %.
async function ulikhet(a, c) { const [x, y] = await Promise.all([a, c].map(b => sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (x.info.width !== y.info.width || x.info.height !== y.info.height) return 1; let n = 0; for (let i = 0; i < x.data.length; i += 3) if (Math.abs(x.data[i] - y.data[i]) > 24 || Math.abs(x.data[i + 1] - y.data[i + 1]) > 24 || Math.abs(x.data[i + 2] - y.data[i + 2]) > 24) n++; return n / (x.data.length / 3); }
// To baner er like når telefonen står likt halvveis og ved landing (± 1 px). På toppen står den på hero-plassen, som svever
// opp og ned av seg selv (tidsstyrt; målt 476–494 px på samme side fra kjøring til kjøring): der er kravet ± 30 px loddrett.
const likBane = (a, c) => a.length === c.length && a.every((p, i) => p.every((v, k) => Math.abs(v - c[i][k]) <= (i === 0 && k === 0 ? 30 : 1)));
async function ny(b, profil, opt = {}) {
  const mobil = profil === 'mobil', navn = b.browserType().name();
  const ctx = await b.newContext({ viewport: mobil ? { width: 375, height: 812 } : { width: 1280, height: 800 }, deviceScaleFactor: 1, ...(mobil ? { isMobile: navn !== 'firefox', hasTouch: true } : {}), ...opt });
  const page = await ctx.newPage(); page.on('pageerror', e => feil.push(`${navn} ${profil}: ${e.message}`));
  await page.route('**/*', r => { const u = new URL(r.request().url());
    if (u.hostname === 'localhost') return r.fallback(); if (erCdn(u.hostname)) return cdnFraDisk(r);   // CDN fra disk: en hengende CDN-forespørsel ga networkidle-tidsavbrudd
    // Menyens innloggingssjekk (GET /api/dashboard/session) besvares her — ikke innlogget. Ingenting når prod.
    if (/\/api\//.test(u.pathname) && r.request().method() === 'GET') { api++; return r.fulfill({ status: 401, contentType: 'application/json', body: '{}' }); }
    ute.push(r.request().method() + ' ' + u.href); return r.abort(); });
  return { ctx, page };
}
const klar = async page => { await page.waitForLoadState('networkidle'); await page.evaluate(() => document.fonts && document.fonts.ready); await page.waitForTimeout(1600); };
// Tilstanden til scenen og siden, lest i siden.
const tilstand = page => page.evaluate(() => { const $ = id => document.getElementById(id), o = e => e ? +(+getComputedStyle(e).opacity).toFixed(2) : null, r = e => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bunn: Math.round(b.bottom), venstre: Math.round(b.left), b: Math.round(b.width) }; };
  const har = !!window.ScrollTrigger, alle = har ? ScrollTrigger.getAll() : [], st = alle.find(s => s.pin && s.pin.id === 'ksPin'), steg = document.querySelector('.ks-step[data-step="3"]'), nav = document.querySelector('.nav'), fb = $('fkFallback');
  return { y: Math.round(scrollY), maal: typeof window.bhqFaKunderTilbakeY === 'function' ? window.bhqFaKunderTilbakeY() : null, lenis: !!window.bhqLenis, vh: innerHeight, navH: nav ? Math.round(nav.getBoundingClientRect().height) : 0,
    st: st ? { start: Math.round(st.start), slutt: Math.round(st.end), aktiv: st.isActive, p: +st.progress.toFixed(4) } : null, alle: alle.map(s => Math.round(s.start) + '–' + Math.round(s.end)).join(' '), hoyde: document.documentElement.scrollHeight,
    h2: o($('ksH2')), h2b: o($('ksH2b')), h2bTekst: $('ksH2b') ? $('ksH2b').textContent.trim() : '', steg: o(steg), stegTekst: steg ? steg.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) : '', dia: o($('dReA')), overlegg: o($('ksDiagrams')),
    pin: $('ksPin') ? r($('ksPin')) : null, telefon: $('ksPhoneTravel') ? r($('ksPhoneTravel')) : null, fallback: fb ? getComputedStyle(fb).display : null, fbTopp: fb && getComputedStyle(fb).display !== 'none' ? Math.round(fb.getBoundingClientRect().top) : null }; });
// Kravene til «landet på Få kunder tilbake» (animert scene).
function landet(merke, t) {
  sjekk(merke + ': scrollY = scenens egen posisjon', t.maal != null && Math.abs(t.y - t.maal) <= 2, { y: t.y, maal: t.maal });
  sjekk(merke + ': posisjonen er regnet av ScrollTrigger (t 118 av 207)', t.st && Math.abs(t.maal - (t.st.start + (t.st.slutt - t.st.start) * 118 / 207)) <= 1 && Math.abs(t.st.p - 118 / 207) < 0.004, t.st);
  sjekk(merke + ': scenen er låst og i synsfeltet (ingen låst pin på feil sted)', t.st && t.st.aktiv && t.st.start > 0 && t.pin && t.pin.top >= t.navH - 2 && t.pin.top < t.vh * 0.6, { st: t.st, pin: t.pin, navH: t.navH });
  sjekk(merke + ': tittelen er «Få kunder tilbake»', t.h2b === 1 && t.h2 === 0 && t.h2bTekst === 'Få kunder tilbake', { h2: t.h2, h2b: t.h2b, tekst: t.h2bTekst });
  sjekk(merke + ': første steg «Automatisk rebooking» står', t.steg === 1 && /Automatisk rebooking/.test(t.stegTekst), { steg: t.steg, tekst: t.stegTekst });
  sjekk(merke + ': rebooking-diagrammet synes, fallback-lista er skjult', t.dia >= 0.95 && t.overlegg === 1 && t.fallback === 'none', { dia: t.dia, overlegg: t.overlegg, fallback: t.fallback });
}
const hopp = async (page, y) => { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(60); await page.evaluate(() => { if (window.PinInit && PinInit.snapp) PinInit.snapp(); }); await page.waitForTimeout(250); };
// J-kroken: hvor telefonen står på toppen, halvveis i reisen og ved landing.
async function bane(page) { const st = (await tilstand(page)).st, ut = [];
  for (const y of [0, Math.round(st.start / 2), st.start]) { await hopp(page, y); const t = await tilstand(page); ut.push([t.telefon.top, t.telefon.venstre, t.telefon.b]); }
  await hopp(page, 0); return ut; }

for (const motor of [chromium, webkit]) {
  let b; try { b = await motor.launch(); } catch (e) { sjekk(motor.name() + ' starter', false, String(e.message).split('\n')[0]); continue; }
  for (const profil of ['desktop', 'mobil']) {
    const M = `${motor.name()} ${profil}`;
    // ── 5 (først: fasiten uten hash) ──
    let uten, utenBane;
    { const { ctx, page } = await ny(b, profil); await page.goto(SIDE); await klar(page); uten = await tilstand(page);
      sjekk(M + ': uten hash starter siden på toppen', uten.y === 0 && uten.st && !uten.st.aktiv && uten.fallback === 'none', { y: uten.y, st: uten.st });
      sjekk(M + (profil === 'desktop' && motor.name() === 'chromium' ? ': Lenis er på' : ': Lenis følger pekertypen'), profil === 'mobil' ? !uten.lenis : (motor.name() !== 'chromium' || uten.lenis), { lenis: uten.lenis });
      utenBane = await bane(page);
      if (MOT) { const p2 = await ctx.newPage(); await p2.goto(BASE + '/site/no/funksjoner-foer.html'); await klar(p2); const foer = await tilstand(p2), foerBane = await bane(p2);
        sjekk(M + ': uten hash er målene som før endringen (--mot)', foer.alle === uten.alle && foer.hoyde === uten.hoyde && likBane(foerBane, utenBane), { foer: [foer.alle, foer.hoyde, foerBane], naa: [uten.alle, uten.hoyde, utenBane] });
        // Skjermbilder på samme scrollposisjoner (scenene er rene funksjoner av scroll): toppen, J-kroken, landing, t60, t118, t150.
        const andel = []; for (const y of [0, Math.round(uten.st.start / 2), uten.st.start, ...[60, 118, 150].map(t => Math.round(uten.st.start + (uten.st.slutt - uten.st.start) * t / 207))]) {
          await hopp(page, y); await hopp(p2, y); andel.push(+(await ulikhet(await page.screenshot(), await p2.screenshot()) * 100).toFixed(2)); }
        sjekk(M + ': uten hash er skjermbildene like før og etter endringen (--mot)', andel.every(a => a < 1), 'ulike piksler i %: ' + andel.join(' · ')); await hopp(page, 0); }
      await ctx.close(); }
    // ── 1 og 2: direkte lasting med hashen ──
    { const { ctx, page } = await ny(b, profil); await page.goto(SIDE + HASH); await klar(page); const t = await tilstand(page);
      landet(M + ', direkte', t);
      sjekk(M + ': med hash er målene de samme som uten hash', t.alle === uten.alle && t.hoyde === uten.hoyde, { med: [t.alle, t.hoyde], uten: [uten.alle, uten.hoyde] });
      if (motor.name() === 'chromium') await page.screenshot({ path: path.join(OUT, `anker-${profil}.png`) });
      await page.evaluate(() => ScrollTrigger.refresh()); await page.waitForTimeout(700); const t2 = await tilstand(page);
      landet(M + ', etter ny refresh', t2); sjekk(M + ': refresh flytter ikke pin-starten', t2.st.start === uten.st.start && t2.st.slutt === uten.st.slutt, { naa: t2.st, uten: uten.st });
      // Brukeren scroller videre: siden skal ikke hoppe tilbake til ankeret.
      if (profil === 'desktop') { await page.mouse.move(640, 400); await page.mouse.wheel(0, 500); } else { await page.evaluate(() => { window.dispatchEvent(new Event('touchstart')); scrollBy(0, 500); }); }
      await page.waitForTimeout(1500); await page.evaluate(() => ScrollTrigger.refresh()); await page.waitForTimeout(700); const t3 = await tilstand(page);
      sjekk(M + ': etter at brukeren scroller, hopper siden ikke tilbake til ankeret', t3.y > t.y + 300 && t3.st.aktiv, { foer: t.y, etter: t3.y, st: t3.st });
      await hopp(page, t3.st.slutt + 300); const t4 = await tilstand(page);
      sjekk(M + ': scenen slipper i enden (pinnen står ikke fast)', !t4.st.aktiv && t4.st.p === 1 && t4.pin.bunn < t4.vh, { st: t4.st, pin: t4.pin });
      const medBane = await bane(page); sjekk(M + ': J-kroken følger samme bane som uten hash (topp · halvveis · landing)', likBane(medBane, utenBane), { med: medBane, uten: utenBane });
      // ── 3: ny lasting på hashen ──
      await page.goto(SIDE + HASH); await klar(page); await page.reload(); await klar(page); landet(M + ', ny lasting', await tilstand(page));
      await ctx.close(); }
    // ── 4: klikk på lenka ──
    { const { ctx, page } = await ny(b, profil); await page.goto(BASE + FRA[0]); await page.waitForLoadState('networkidle');
      const lenke = page.locator(FRA[1]).first();
      if (await lenke.count()) { await lenke.scrollIntoViewIfNeeded(); await page.waitForTimeout(900); await Promise.all([page.waitForURL(u => u.pathname.endsWith('/site/no/funksjoner.html') && u.hash === HASH), lenke.click()]); await klar(page);
        landet(M + ', klikk fra ' + FRA[0], await tilstand(page)); if (motor.name() === 'chromium') await page.screenshot({ path: path.join(OUT, `anker-etter-klikk-${profil}.png`) }); }
      else sjekk(M + ': lenka finnes på ' + FRA[0], false, FRA[1]);
      await ctx.close(); }
    // ── 6: redusert bevegelse og uten JS ──
    for (const [merke, opt] of [['redusert bevegelse', { reducedMotion: 'reduce' }], ['uten JS', { javaScriptEnabled: false }]]) {
      const { ctx, page } = await ny(b, profil, opt); await page.goto(SIDE + HASH); await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500);
      // Uten JS kan ikke siden evalueres: boksene leses med locator.
      const fb = await page.locator('#fkFallback').boundingBox(), h2 = await page.locator('#fkFallback h2').boundingBox(), vh = page.viewportSize().height;
      sjekk(`${M}, ${merke}: lander på #fkFallback (overskriften øverst i synsfeltet)`, fb && h2 && fb.y > -5 && fb.y < 140 && h2.y > 0 && h2.y < vh * 0.4, { fallbackTopp: fb && Math.round(fb.y), h2Topp: h2 && Math.round(h2.y) });
      if (motor.name() === 'chromium' && profil === 'mobil') await page.screenshot({ path: path.join(OUT, `anker-${merke.replace(/ /g, '-')}-mobil.png`) });
      await ctx.close(); }
  }
  await b.close();
}
server.close();
sjekk('ingen JS-feil', feil.length === 0, feil.join(' | '));
sjekk('ingen request ut av localhost (bortsett fra CDN)', ute.length === 0, ute.slice(0, 5).join(' | '));
const rode = sjekker.filter(s => !s.ok);
for (const s of sjekker) console.log((s.ok ? '  ok   ' : '  RØD  ') + s.navn + (s.ok ? '' : '  → ' + s.detalj));
for (const s of sjekker.filter(s => s.ok && /--mot/.test(s.navn))) console.log('       ' + s.navn + ' → ' + s.detalj);
console.log(`\n${sjekker.length - rode.length} av ${sjekker.length} grønne · innloggingssjekker besvart lokalt: ${api} · bilder i ${OUT}`);
process.exit(rode.length ? 1 : 0);

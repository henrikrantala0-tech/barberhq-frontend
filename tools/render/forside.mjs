// tools/render/forside.mjs — hele forsiden (site/no/index.html, ny 08.12.2026) på 320, 375, 768, 1280 og 1440 i Chromium og WebKit.
// Erstatter hero-video.mjs (heroen har ikke video lenger) og er den brede vakta for siden; seksjonene har egne vakter:
// forside-hjorne (heroens bakgrunn), forside-seksjon3 (de tre mobilene), forside-avslutning (seksjon 4, 5 og footer) og
// forside-klon (dashbordklonen og bookingbildene mot kilden).
//
// Vakter (exit 1 ved avvik):
//   1. Ingen JS-feil, ingen sideveis scroll (øverst og etter at hele siden er rullet gjennom), ingen fil som mangler (404).
//   2. Ingen kall ut av localhost bortsett fra fonter/CDN. Menyens innloggingssjekk (GET /api/dashboard/session) besvares av
//      testen og er det ENESTE kallet siden gjør mot API-et — nøyaktig ett per lasting.
//   3. <head>: tittel, beskrivelse, ÉN canonical, OG-bilde, JSON-LD som kan leses (Gratis 0 / Vekst 179), ingen noindex.
//   4. Rekkefølgen: hero → problemet → produktet → Vekst → avslutningen → footer. Ingen bryterlinje, ingen rester fra utkastet
//      («TESTDATA», ../../site/, ?ren).
//   5. Alle bilder er lastet etter at siden er rullet gjennom, og ingen mobilskjerm er tom: flaten i hver mobil (heroen og de tre
//      i seksjon 3) fotograferes og skal ha innhold (spredning i pikslene), ikke én farge.
//   6. Alle lenker virker: fila finnes i site/no/, ankeret finnes på siden det peker til. «Se alle funksjoner» går til
//      funksjoner.html#fa-kunder-tilbake, «Alt på ett sted» til seksjon 3.
//   7. Heroen: halv mobil under 700 px (heroen er ikke høyere enn vinduet, mobilen er kuttet), vifte med tre mobiler ellers;
//      fra 1000 px er Hjørne-bakgrunnen på med ett aktivt panel, under 1000 px tegnes den ikke.
//   8. Menyknappen: utlogget er den skjult øverst (hero-knappen er den ene «Kom i gang»-knappen) og kommer når hero-knappen er
//      rullet ut. Innlogget står «Mitt dashbord» → dashboard.html synlig hele tiden.
// Skjermbilder → .render-ut/forside/ (toppen av siden per bredde, Chromium).
//   node tools/render/forside.mjs
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import sharp from 'sharp';
import { REPO, SITE, startServer, nyTeller, kobleTil, vent, tegnet, stille, inngangFerdig, bilderLastet } from './fixtures/forside-felles.mjs';

const OUT = path.join(REPO, '.render-ut/forside'); fs.mkdirSync(OUT, { recursive: true });
const { server, forside } = await startServer();
const sjekker = [], sjekk = (navn, ok, detalj = '') => sjekker.push({ navn, ok: !!ok, detalj: typeof detalj === 'string' ? detalj : JSON.stringify(detalj) });
const BREDDER = [[320, 568], [375, 812], [768, 1024], [1280, 800], [1440, 900]];
const NO = path.join(SITE, 'no');

// ── Kilden: det som kan leses uten nettleser ──
const html = fs.readFileSync(path.join(NO, 'index.html'), 'utf8');
sjekk('kilden: én canonical', (html.match(/<link rel="canonical"/g) || []).length === 1 && html.includes('<link rel="canonical" href="https://trybarberhq.com/no/">'));
sjekk('kilden: ingen noindex, ingen rester fra utkastet', !/noindex/i.test(html) && !/TESTDATA|\.\.\/\.\.\/|class="velger"|URLSearchParams|hero-varianter\/(telefon|seksjon3|avslutning)/.test(html), (html.match(/noindex|TESTDATA|\.\.\/\.\.\/|class="velger"|URLSearchParams/g) || []).slice(0, 5).join(' '));
sjekk('kilden: ingen video i heroen', !/<video/i.test(html));
{ const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/); let ld = null; try { ld = JSON.parse(m[1]); } catch (_) {}
  const tilbud = ld && ld['@graph'] && (ld['@graph'].find(x => x['@type'] === 'SoftwareApplication') || {}).offers;
  sjekk('kilden: JSON-LD kan leses (Gratis 0, Vekst 179)', tilbud && tilbud.map(o => o.name + ' ' + o.price).join(' · ') === 'Gratis 0 · Vekst 179', tilbud && tilbud.map(o => o.name + ' ' + o.price)); }
// Filene i forside/: ingen «TESTDATA» i navnene, og bildene er gyldige.
{ const filer = []; (function gaa(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? gaa(path.join(d, f.name)) : filer.push(path.join(d, f.name)); })(path.join(NO, 'forside'));
  const ugyldig = filer.filter(f => f.endsWith('.webp')).filter(f => { const b = fs.readFileSync(f); return !(b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP'); });
  sjekk('forside/: vanlige filnavn og gyldige bilder', !filer.some(f => /TESTDATA/.test(path.basename(f))) && ugyldig.length === 0, filer.filter(f => /TESTDATA/.test(f)).concat(ugyldig).map(f => path.basename(f)).join(' ')); }

async function ny(b, w, h, opt = {}, innlogget = false) {
  const navn = b.browserType().name(), teller = nyTeller();
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 800, hasTouch: w < 800, reducedMotion: 'no-preference', ...opt });
  const page = await ctx.newPage(); await kobleTil(page, teller, { innlogget, merke: `${navn} ${w}` });
  await page.goto(forside, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready);
  await inngangFerdig(page); await bilderLastet(page, '#top img'); await tegnet(page);   // PC: inngangen (vifta) er ferdig; heroens skjermbilder er lastet
  return { ctx, page, teller };
}
// Er flaten tom? Standardavviket i pikslene på et utsnitt (en ensfarget flate har 0).
async function spredning(page, boks) { if (!boks || boks.width < 20 || boks.height < 20) return 0;
  const s = await sharp(await page.screenshot({ clip: boks })).stats(); return Math.max(...s.channels.map(c => c.stdev)); }
const synligBoks = (page, sel) => page.evaluate(sel => [...document.querySelectorAll(sel)].map(e => { const r = e.getBoundingClientRect(), x = Math.max(0, r.left), y = Math.max(0, r.top), x2 = Math.min(innerWidth, r.right), y2 = Math.min(innerHeight, r.bottom);
  return x2 - x > 20 && y2 - y > 20 ? { x, y, width: x2 - x, height: y2 - y } : null; }), sel);

for (const motor of [chromium, webkit]) {
  let b; try { b = await motor.launch(); } catch (e) { sjekk(motor.name() + ' starter', false, String(e.message).split('\n')[0]); continue; }
  for (const [w, h] of BREDDER) {
    const M = `${motor.name()} ${w}`, { ctx, page, teller } = await ny(b, w, h), pc = w >= 1000, mobil = w < 700;
    if (motor.name() === 'chromium') await page.screenshot({ path: path.join(OUT, `forside-topp-${w}.png`) });
    // 3 og 4
    const d = await page.evaluate(() => ({ tittel: document.title, beskrivelse: (document.querySelector('meta[name=description]') || {}).content, og: (document.querySelector('meta[property="og:image"]') || {}).content, lang: document.documentElement.lang,
      rekke: [...document.querySelectorAll('body > header, body > section, body > footer')].map(e => e.id || e.className).join(' → '), h: [...document.querySelectorAll('h1, h2')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
      velger: !!document.querySelector('.velger'), ren: document.documentElement.className }));
    sjekk(M + ': <head> (tittel, beskrivelse, OG-bilde, språk)', d.tittel === 'BarberHQ – Bookingside for barbere i Norge' && /bookingside/.test(d.beskrivelse || '') && /og-image\.png$/.test(d.og || '') && d.lang === 'no', d);
    sjekk(M + ': rekkefølgen på seksjonene', d.rekke === 'top → problem → produkt → vekst → slutt → foot' && !d.velger, d.rekke);
    sjekk(M + ': overskriftene', d.h === 'Flere kunder.Mindre styr. | Alt rundt bookingen skaper styr. | Alt du trenger! | Bygd for å fylle stolen. | Lag bookingsiden din i dag.', d.h);
    // 7: heroen øverst
    const hero = await page.evaluate(() => { const t = document.getElementById('top'), r = t.getBoundingClientRect(), hj = document.getElementById('hjorne'), en = document.getElementById('mobilEn').getBoundingClientRect();
      return { h: Math.round(r.height), vh: innerHeight, klasser: t.className, hjorne: getComputedStyle(hj).display, tilstand: window.bhqHero && window.bhqHero.hjorne ? window.bhqHero.hjorne().skjerm : null,
        vifte: [...document.querySelectorAll('#scene .ph')].filter(p => p.getBoundingClientRect().width > 0).length, enBunn: Math.round(en.bottom), enHoyde: Math.round(en.height), over: document.documentElement.scrollWidth - innerWidth }; });
    sjekk(M + ': ingen sideveis scroll øverst', hero.over === 0, hero.over + ' px');
    if (mobil) sjekk(M + ': halv mobil (heroen fyller ikke mer enn vinduet, mobilen er kuttet)', /\bm-halv\b/.test(hero.klasser) && /\ben\b/.test(hero.klasser) && hero.h <= hero.vh + 1 && hero.enHoyde > 0 && hero.enBunn > hero.h + 20 && hero.vifte === 0, hero);
    else sjekk(M + ': vifte med tre mobiler', hero.vifte === 3 && !/\ben\b/.test(hero.klasser), hero);
    sjekk(M + (pc ? ': Hjørne-bakgrunnen er på med ett aktivt panel' : ': Hjørne-bakgrunnen tegnes ikke under 1000 px'), pc ? hero.hjorne === 'block' && [0, 1, 2].includes(hero.tilstand) : hero.hjorne === 'none' && hero.tilstand === -1, { hjorne: hero.hjorne, aktivt: hero.tilstand });
    // 5: mobilskjermene i heroen
    { const flater = (await synligBoks(page, mobil ? '#mobilEn .screen' : '#scene .ph .screen')).filter(Boolean), sp = []; for (const f of flater) sp.push(+(await spredning(page, f)).toFixed(1));
      sjekk(M + ': ingen tom mobilskjerm i heroen', sp.length === (mobil ? 1 : 3) && sp.every(x => x > 6), 'spredning ' + sp.join(' / ')); }
    // 8: menyknappen, utlogget
    const knapp = () => page.evaluate(() => { const a = document.getElementById('navCta'), cs = getComputedStyle(a); return { tekst: a.textContent.trim(), href: a.getAttribute('href'), synlig: cs.visibility !== 'hidden' && +cs.opacity > .9, tab: a.getAttribute('tabindex'), skjult: a.getAttribute('aria-hidden') }; });
    const k0 = await knapp();
    sjekk(M + ': utlogget er menyknappen skjult øverst (hero-knappen er den ene)', k0.tekst === 'Kom i gang gratis' && k0.href === 'kom-i-gang.html' && !k0.synlig && k0.tab === '-1' && k0.skjult === 'true', k0);
    // Rull gjennom hele siden (lat lasting, inntoning), i skritt på et halvt vindu.
    const hoyde = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < hoyde; y += Math.round(h / 2)) { await page.evaluate(y => scrollTo(0, y), y); await tegnet(page); }   // to bilder per skritt: de late bildene er bestilt
    const k1 = await vent(page, () => { const a = document.getElementById('navCta'), cs = getComputedStyle(a); return { tekst: a.textContent.trim(), href: a.getAttribute('href'), synlig: cs.visibility !== 'hidden' && +cs.opacity > .9, tab: a.getAttribute('tabindex'), skjult: a.getAttribute('aria-hidden') }; }, k => k.synlig); sjekk(M + ': menyknappen kommer når hero-knappen er rullet ut', k1.synlig && k1.tab === null && k1.skjult === null, k1);
    // 5: seksjon 3 — hver mobil i vinduet, en om gangen
    { const sp = []; for (const i of [0, 1, 2]) { await page.evaluate(i => { if (window.bhqS3 && window.bhqS3.gaaTil && matchMedia('(max-width:999px)').matches) window.bhqS3.gaaTil(i); document.getElementById('pLys' + i).scrollIntoView({ block: 'center', inline: 'center' }); }, i);
        // Vent på at mobilen står i midten og innholdet er lastet: avspillerens innhold (bilder + dashbordklonen) og bildene i lysbildet.
        await stille(page, '#pKar'); await page.evaluate(async () => { if (window.bhqS3 && window.bhqS3.klar) await window.bhqS3.klar(); }); await bilderLastet(page, `#pLys${i} img`);
        if (w < 1000) await vent(page, () => window.bhqS3.aktiv(), a => a === i); await tegnet(page);
        const f = (await synligBoks(page, `#pLys${i} .ph .screen`))[0]; sp.push(+(await spredning(page, f)).toFixed(1)); }
      sjekk(M + ': ingen tom mobilskjerm i seksjon 3 (bookingsiden, dashbordet, SMS)', sp.every(x => x > 6), 'spredning ' + sp.join(' / ')); }
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await tegnet(page); await bilderLastet(page);
    // 5: bildene
    const bilder = await page.evaluate(() => [...document.images].map(i => ({ src: (i.currentSrc || i.src || i.getAttribute('data-src') || '').split('/').slice(-2).join('/'), ok: i.complete && i.naturalWidth > 0 })));
    sjekk(M + ': alle bilder er lastet', bilder.length >= 10 && bilder.every(x => x.ok), bilder.filter(x => !x.ok).map(x => x.src).join(' ') || bilder.length + ' bilder');
    // 6: lenkene
    const lenker = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => ({ tekst: a.textContent.replace(/\s+/g, ' ').trim().slice(0, 30), href: a.getAttribute('href') })));
    const dode = lenker.filter(l => { const hh = l.href; if (/^(https?:|mailto:)/.test(hh)) return false; if (hh.includes('..')) return true;
      const [fil, anker] = hh.split('#'); if (!fil) return !(anker === '' || new RegExp(`id="${anker}"`).test(html));
      const sti = path.join(NO, fil.split('?')[0]); if (!fs.existsSync(sti)) return true; return !!anker && !new RegExp(`id="${anker}"`).test(fs.readFileSync(sti, 'utf8')); });
    sjekk(M + ': alle lenker virker (fila og ankeret finnes)', lenker.length >= 20 && dode.length === 0, dode.map(l => l.tekst + ' → ' + l.href).join(' | ') || lenker.length + ' lenker');
    const finn = t => (lenker.find(l => l.tekst === t) || {}).href;
    sjekk(M + ': «Se alle funksjoner», «Alt på ett sted», «Logg inn», «Priser», «Vanlige spørsmål»', finn('Se alle funksjoner') === 'funksjoner.html#fa-kunder-tilbake' && finn('Alt på ett sted') === '#produkt' && finn('Logg inn') === 'logg-inn.html' && finn('Priser') === 'priser.html' && finn('Vanlige spørsmål') === 'vanlige-sporsmal.html' && lenker.filter(l => l.href === 'kom-i-gang.html').length >= 3,
      { funksjoner: finn('Se alle funksjoner'), produkt: finn('Alt på ett sted'), komIGang: lenker.filter(l => l.href === 'kom-i-gang.html').length });
    // 1 og 2
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    sjekk(M + ': ingen sideveis scroll etter at siden er rullet gjennom', over === 0, over + ' px');
    sjekk(M + ': ingen JS-feil, ingen fil mangler', teller.feil.length === 0 && teller.mangler.length === 0, teller.feil.concat(teller.mangler).slice(0, 4).join(' | '));
    sjekk(M + ': ingen kall ut av localhost, og nøyaktig ett innloggingsoppslag', teller.ute.length === 0 && teller.sesjon === 1, { ute: teller.ute.slice(0, 4), sesjon: teller.sesjon });
    await ctx.close();
  }
  // 8: innlogget (375 og 1280)
  for (const [w, h] of [[375, 812], [1280, 800]]) { const M = `${motor.name()} ${w} innlogget`, { ctx, page, teller } = await ny(b, w, h, {}, true);
    const k = await vent(page, () => { const a = document.getElementById('navCta'), cs = getComputedStyle(a), r = a.getBoundingClientRect(); return { tekst: a.textContent.trim(), href: a.getAttribute('href'), synlig: cs.visibility !== 'hidden' && +cs.opacity > .9 && r.width > 0, tab: a.getAttribute('tabindex'), linjer: Math.round(r.height), over: document.documentElement.scrollWidth - innerWidth }; }, k => k.synlig && k.tekst === 'Mitt dashbord');
    sjekk(M + ': «Mitt dashbord» → dashboard.html står synlig øverst', k.tekst === 'Mitt dashbord' && k.href === 'dashboard.html' && k.synlig && k.tab === null && k.over === 0 && teller.feil.length === 0, k);
    if (motor.name() === 'chromium') await page.screenshot({ path: path.join(OUT, `forside-innlogget-${w}.png`), clip: { x: 0, y: 0, width: w, height: 90 } });
    await ctx.close(); }
  await b.close();
}
server.close();
const rode = sjekker.filter(s => !s.ok);
for (const s of sjekker) console.log((s.ok ? '  ok   ' : '  RØD  ') + s.navn + (s.ok ? '' : '  → ' + s.detalj));
console.log(`\n${sjekker.length - rode.length} av ${sjekker.length} grønne · bilder i ${OUT}`);
process.exit(rode.length ? 1 : 0);

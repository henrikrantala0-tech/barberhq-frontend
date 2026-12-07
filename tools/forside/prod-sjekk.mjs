// tools/forside/prod-sjekk.mjs — sjekker forsiden I PROD etter en deploy. BARE LESING: alle forespørsler som ikke er GET/HEAD
// avbrytes i nettleseren og telles (skal være 0). Ingen skjema fylles ut eller sendes.
//   node tools/forside/prod-sjekk.mjs --vent-ny       venter (maks 15 min) til den NYE forsiden svarer på /no/, så kode 0
//   node tools/forside/prod-sjekk.mjs --vent-gammel   venter (maks 15 min) til den GAMLE forsiden er tilbake (etter en revert)
//   node tools/forside/prod-sjekk.mjs                 hele sjekken: /no/ og / på 375 og 1280, Chromium og WebKit
// Hele sjekken: siden laster (/ ender på /no/), ingen JS-feil, ingen forespørsel feiler (bortsett fra innloggingssjekken, som
// svarer 401 når man er utlogget), alle seksjonene står der, alle bilder er lastet etter at siden er rullet gjennom, ingen
// mobilskjerm er tom, animasjonene går (heroen bytter skjerm av seg selv, mobilene i seksjon 3 spiller), alle interne lenker
// svarer 200, knappene går til riktige sider, og «Se alle funksjoner» lander på «Få kunder tilbake» på funksjoner-siden.
// Bilder → .render-ut/prod/. Kode 1 hvis noe er galt.
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import sharp from 'sharp';
const REPO = path.resolve(import.meta.dirname, '../..'), OUT = path.join(REPO, '.render-ut/prod'); fs.mkdirSync(OUT, { recursive: true });
const BASE = (process.argv.find(a => /^https?:/.test(a)) || 'https://trybarberhq.com').replace(/\/$/, ''), LOKAL = process.argv.includes('--lokal');
const NY = t => t.includes('forside/telefon/telefon.js') && t.includes('id="vekst"'), GAMMEL = t => t.includes('hero-video') && !t.includes('forside/telefon/telefon.js');

if (process.argv.includes('--vent-ny') || process.argv.includes('--vent-gammel')) {
  const vilNy = process.argv.includes('--vent-ny'), t0 = Date.now();
  for (;;) { let t = '', status = 0; try { const r = await fetch(BASE + '/no/?v=' + Date.now(), { headers: { 'cache-control': 'no-cache' } }); status = r.status; t = await r.text(); } catch (e) { t = ''; }
    const ok = status === 200 && (vilNy ? NY(t) : GAMMEL(t)), min = ((Date.now() - t0) / 60000).toFixed(1);
    console.log(`${min} min: /no/ svarer ${status}, ${NY(t) ? 'NY forside' : GAMMEL(t) ? 'gammel forside' : 'ukjent innhold'}`);
    if (ok) process.exit(0); if (Date.now() - t0 > 15 * 60000) { console.log('Tidsavbrudd etter 15 min.'); process.exit(1); }
    await new Promise(r => setTimeout(r, 20000)); }
}

const sjekker = [], sjekk = (navn, ok, detalj = '') => sjekker.push({ navn, ok: !!ok, detalj: typeof detalj === 'string' ? detalj : JSON.stringify(detalj) });
let skriv = 0;
async function spredning(page, sel) { const b = await page.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), x = Math.max(0, r.left), y = Math.max(0, r.top), x2 = Math.min(innerWidth, r.right), y2 = Math.min(innerHeight, r.bottom); return x2 - x > 20 && y2 - y > 20 ? { x, y, width: x2 - x, height: y2 - y } : null; }, sel);
  if (!b) return 0; const s = await sharp(await page.screenshot({ clip: b })).stats(); return +Math.max(...s.channels.map(c => c.stdev)).toFixed(1); }

for (const motor of [chromium, webkit]) {
  let b; try { b = await motor.launch(); } catch (e) { sjekk(motor.name() + ' starter', false, String(e.message).split('\n')[0]); continue; }
  for (const [w, h] of [[375, 812], [1280, 800]]) for (const sti of ['/no/', '/']) {
    const M = `${motor.name()} ${w} ${sti}`, feil = [], daarlige = [];
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 800, hasTouch: w < 800, reducedMotion: 'no-preference' });
    const page = await ctx.newPage(); page.on('pageerror', e => feil.push(e.message));
    await page.route('**/*', r => { const m = r.request().method(); if (m !== 'GET' && m !== 'HEAD') { skriv++; return r.abort(); }
      // --lokal (prøvekjøring mot tools/forside/server.mjs): innloggingssjekken besvares her, så ingenting når prod-API-et.
      if (LOKAL && r.request().url().includes('api.trybarberhq.com')) return r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': r.request().headers()['origin'] || '*', 'access-control-allow-credentials': 'true' }, body: '{}' });
      return r.continue(); });
    page.on('response', r => { if (r.status() >= 400 && !(r.status() === 401 && r.url().includes('/api/dashboard/session'))) daarlige.push(r.status() + ' ' + r.url()); });
    page.on('requestfailed', q => { if (!/google|gstatic/.test(q.url())) daarlige.push('feilet ' + q.url()); });
    await page.goto(BASE + sti, { waitUntil: 'networkidle', timeout: 90000 }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(w >= 1000 ? 2000 : 600);
    sjekk(M + ': laster og ender på /no/', new URL(page.url()).pathname === '/no/', page.url());
    if (motor.name() === 'chromium') await page.screenshot({ path: path.join(OUT, `prod-${w}${sti === '/' ? '-rot' : ''}.png`) });
    const d = await page.evaluate(() => ({ tittel: document.title, rekke: [...document.querySelectorAll('body > header, body > section, body > footer')].map(e => e.id || e.className).join(' → '), kanoniske: document.querySelectorAll('link[rel=canonical]').length, noindex: !!document.querySelector('meta[name=robots][content*=noindex]'),
      over: document.documentElement.scrollWidth - innerWidth, hero: document.getElementById('top').className, skjerm: document.querySelector('.strek[aria-current="true"]') ? [...document.querySelectorAll('.strek')].findIndex(s => s.getAttribute('aria-current') === 'true') : -1 }));
    sjekk(M + ': den nye forsiden med alle seksjonene', d.tittel === 'BarberHQ – Bookingside for barbere i Norge' && d.rekke === 'top → problem → produkt → vekst → slutt → foot' && d.kanoniske === 1 && !d.noindex && d.over === 0, d);
    sjekk(M + ': ingen tom mobilskjerm i heroen', (await spredning(page, w < 700 ? '#mobilEn .screen' : '#scene .ph[data-plass="m"] .screen')) > 6);
    // Animasjonen i heroen: skjermen byttes av seg selv (3 s stående + 0,6 s bytte; på PC kommer første bytte etter inngangen).
    let byttet = false; for (let i = 0; i < 24 && !byttet; i++) { await page.waitForTimeout(500); byttet = await page.evaluate(s => [...document.querySelectorAll('.strek')].findIndex(x => x.getAttribute('aria-current') === 'true') !== s, d.skjerm); }
    sjekk(M + ': heroen bytter skjerm av seg selv', byttet);
    await page.waitForTimeout(900);   // byttet (0,6 s) er ferdig før panelene leses
    if (w >= 1000) sjekk(M + ': Hjørne-bakgrunnen har et aktivt panel', await page.evaluate(() => { const t = window.bhqHero.hjorne(); return getComputedStyle(document.getElementById('hjorne')).display === 'block' && [0, 1, 2].includes(t.skjerm) && Math.max(...t.styrke) === 1; }));
    // Rull gjennom, så seksjon 3.
    const hoyde = await page.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < hoyde; y += Math.round(h / 2)) { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(180); }
    await page.evaluate(() => { if (window.bhqS3 && matchMedia('(max-width:999px)').matches) window.bhqS3.gaaTil(0); document.getElementById('pLys0').scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(1200);
    const s0 = await page.evaluate(() => window.bhqS3.tilstand().find(s => s.lysbilde === 0)); await page.waitForTimeout(4500); const s1 = await page.evaluate(() => window.bhqS3.tilstand().find(s => s.lysbilde === 0));
    sjekk(M + ': bookingmobilen i seksjon 3 spiller', s1 && (s1.gaar || s1.steg > 0) && s0 && s1.steg !== s0.steg, { foer: s0, etter: s1 });
    const sp = []; for (const i of [0, 1, 2]) { await page.evaluate(i => { if (matchMedia('(max-width:999px)').matches) window.bhqS3.gaaTil(i); document.getElementById('pLys' + i).scrollIntoView({ block: 'center', inline: 'center' }); }, i); await page.waitForTimeout(1500); sp.push(await spredning(page, `#pLys${i} .ph .screen`)); }
    sjekk(M + ': ingen tom mobilskjerm i seksjon 3', sp.every(x => x > 6), sp.join(' / '));
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(1500);
    const bilder = await page.evaluate(() => [...document.images].map(i => ({ src: (i.currentSrc || i.src || '').split('/').slice(-2).join('/'), ok: i.complete && i.naturalWidth > 0 })));
    sjekk(M + ': alle bilder er lastet', bilder.length >= 10 && bilder.every(x => x.ok), bilder.filter(x => !x.ok).map(x => x.src).join(' ') || bilder.length + ' bilder');
    sjekk(M + ': ingen JS-feil og ingen forespørsel som feiler', feil.length === 0 && daarlige.length === 0, feil.concat(daarlige).slice(0, 5).join(' | '));
    // Lenkene: hver interne adresse svarer 200 (GET), og knappene peker riktig.
    const lenker = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => ({ tekst: a.textContent.replace(/\s+/g, ' ').trim().slice(0, 28), href: a.getAttribute('href'), abs: a.href })));
    if (sti === '/no/') { const interne = [...new Set(lenker.filter(l => new URL(l.abs).origin === new URL(BASE).origin && !l.href.startsWith('#')).map(l => l.abs.split('#')[0]))], dode = [];
      for (const u of interne) { const r = await ctx.request.get(u, { maxRedirects: 5 }); if (r.status() !== 200) dode.push(r.status() + ' ' + u); }
      sjekk(M + `: alle ${interne.length} interne lenkemål svarer 200`, dode.length === 0, dode.join(' | ')); }
    // Netlify skriver om lenkene ved deploy («pretty URLs»: kom-i-gang.html → /no/kom-i-gang), så målet sammenlignes som
    // side + anker, uten .html og uten mappa: «kom-i-gang», «funksjoner#fa-kunder-tilbake», «#produkt».
    const maal = l => { const u = new URL(l.abs), side = u.pathname.replace(/\.html$/, '').replace(/^\/no\/?/, '').replace(/\/$/, ''); return (side === '' || side === 'index' ? '' : side) + u.hash; };
    const finn = t => { const l = lenker.find(l => l.tekst === t); return l ? maal(l) : null; }, komIGang = lenker.filter(l => maal(l) === 'kom-i-gang' && /Kom i gang/.test(l.tekst)).length;
    sjekk(M + ': knappene går til riktige sider', komIGang >= 3 && finn('Logg inn') === 'logg-inn' && finn('Priser') === 'priser' && finn('Funksjoner') === 'funksjoner' && finn('Vanlige spørsmål') === 'vanlige-sporsmal' && finn('Alt på ett sted') === '#produkt' && finn('Se alle funksjoner') === 'funksjoner#fa-kunder-tilbake',
      { komIGang, loggInn: finn('Logg inn'), priser: finn('Priser'), funksjoner: finn('Se alle funksjoner'), produkt: finn('Alt på ett sted') });
    // Ankeret: klikk «Se alle funksjoner».
    if (sti === '/no/') { const lenke = page.locator('a.fyll-lenke'); await lenke.scrollIntoViewIfNeeded(); await page.waitForTimeout(900);
      await Promise.all([page.waitForURL(u => u.pathname.includes('funksjoner') && u.hash === '#fa-kunder-tilbake', { timeout: 60000 }), lenke.click()]); await page.waitForLoadState('networkidle'); await page.waitForTimeout(2500);
      const a = await page.evaluate(() => { const $ = id => document.getElementById(id), o = e => e ? +(+getComputedStyle(e).opacity).toFixed(2) : null, st = window.ScrollTrigger && ScrollTrigger.getAll().find(s => s.pin && s.pin.id === 'ksPin'), steg = document.querySelector('.ks-step[data-step="3"]');
        return { y: Math.round(scrollY), maal: window.bhqFaKunderTilbakeY ? window.bhqFaKunderTilbakeY() : null, aktiv: st ? st.isActive : null, h2b: o($('ksH2b')), tittel: $('ksH2b') ? $('ksH2b').textContent.trim() : '', steg: o(steg), stegTekst: steg ? steg.textContent.trim().slice(0, 22) : '' }; });
      sjekk(M + ': «Se alle funksjoner» lander på «Få kunder tilbake» (Automatisk rebooking)', a.maal != null && Math.abs(a.y - a.maal) <= 2 && a.aktiv && a.h2b === 1 && a.tittel === 'Få kunder tilbake' && a.steg === 1 && /Automatisk rebooking/.test(a.stegTekst), a);
      if (motor.name() === 'chromium') await page.screenshot({ path: path.join(OUT, `prod-anker-${w}.png`) }); }
    await ctx.close();
  }
  await b.close();
}
sjekk('ingen skrivende kall (alt som ikke er GET/HEAD er avbrutt og talt)', skriv === 0, skriv + ' avbrutt');
const rode = sjekker.filter(s => !s.ok);
for (const s of sjekker) console.log((s.ok ? '  ok   ' : '  RØD  ') + s.navn + (s.ok ? '' : '  → ' + s.detalj));
console.log(`\n${BASE}: ${sjekker.length - rode.length} av ${sjekker.length} grønne · bilder i ${OUT}`);
process.exit(rode.length ? 1 : 0);

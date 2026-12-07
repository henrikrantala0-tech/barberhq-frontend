// seksjon3-booking.mjs — skjermbildene til lysbilde 1 i seksjon 3 («Kundene booker selv»): hele bookingflyten på den EKTE
// v2-bookingsiden, rendret lokalt med backendens egne fyll-funksjoner (fillV2 + fillBookV2 i barberhq-backend/fyll.cjs — bare
// lest, ingenting skrives der) og mocket /api. Samme metode som hero-historie-skjermer.mjs og tools/render/fixtures/v2-fasit.mjs.
// Fixturen er delt med forsideklonen og røres ikke; den er låst til blå aksent og fredag 25. sep, så siden bygges her med:
//   · MØRK modus med aksent GULL — malens egne valg (color_mode:'mork' + aksent:'gull' → v2Tokens i v2-css.cjs), ingen egne farger
//   · kunden Marcus booker Skinfade MANDAG 28. september 2026 kl. 11:00 (klokka er fredag 25. sep 08:15)
//   · mandagens ledige tider: 09:45, 11:00, 12:00, 12:30 — de samme lukene som er ledige i kalenderen i lysbilde 2
// Flyten kjøres som en kunde gjør den, i ÉN side: forside → Skinfade → «Velg dato og tid» → 28. sep → 11:00 → «Opplysninger»
// → navn og nummer → send → «Timen er bekreftet». Hvert steg lagres som et HELT skjermbilde (hele sidens høyde, 390 px bredt
// @2x), så lysbildet kan la siden gli oppover der den må rulles. Feltene det skrives i lagres i css-px. I tillegg lagres en
// bitte liten forhåndsvisning av forsiden (48 px bred, som data-URI) — den vises i mobilen til det ekte bildet er lastet.
//   node tools/forside/booking-bilder.mjs            skriver site/no/forside/seksjon3/booking/booking-*.webp og booking-data.js
//   node tools/forside/booking-bilder.mjs --sjekk    skriver INGENTING: rendrer flyten på nytt og sammenligner med det som ligger
//                                                    i site/ (bildene piksel for piksel, målene og tekstene i booking-data.js).
//                                                    Kode 1 hvis bookingsiden har endret seg — kjør da uten --sjekk og se over.
//                                                    Brukes av tools/render/forside-klon.mjs.
// Innholdet er demobarberen Grand Barber. Ingenting når trybarberhq.com (telles). (Utkastets utgave: _utkast/hero-varianter/sjekk/seksjon3-booking.mjs.)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { BACKEND, SLUG, BILDER } from '../render/fixtures/v2-fasit.mjs';
// Profilbildet til demobarberen: fixturen serverer BarberHQ-logoen; her byttes svaret på den ene forespørselen ut.
// ⚠ Bildet er en PLASSHOLDER fra Unsplash (photo-1635273051368-de31ef6a8cc4) og skal byttes til et eget bilde: bytt fila
//   (216 × 216 WebP) og kjør dette skriptet uten --sjekk.
const PROFILBILDE = path.resolve(import.meta.dirname, 'kilde/grand-barber-profilbilde.webp');
async function brukProfilbilde(page) { const bilde = fs.readFileSync(PROFILBILDE);
  await page.route(u => u.pathname === '/images/produkt/portrett.webp', r => r.fulfill({ status: 200, contentType: 'image/webp', body: bilde })); }
const REPO = path.resolve(import.meta.dirname, '../..');
const SJEKK = process.argv.includes('--sjekk'), avvik = [];
const fyll = createRequire(path.join(BACKEND, 'fyll.cjs'))(path.join(BACKEND, 'fyll.cjs'));
const UT = path.join(REPO, 'site/no/forside/seksjon3/booking'); fs.mkdirSync(UT, { recursive: true });
const DATAFIL = path.join(REPO, 'site/no/forside/seksjon3/booking-data.js');
const W = 390, H = 806, DSF = 2;   // 806 = 772 px skjerm + 34 px sikker sone: flaten under statuslinja i rammen

const NAA = new Date('2026-09-25T08:15:00+02:00');   // fredag: Marcus booker til mandag
const DATO = '2026-09-28', TID = '11:00', NAVN = 'Marcus', TLF = '900 00 000';
const TIDER = ['09:45', '11:00', '12:00', '12:30'];
const LUKKET = 6;   // lørdag stengt
// Demobarberen — de samme opplysningene som fixturen (v2-fasit.mjs), bortsett fra aksenten.
const SERVICES = [
  { id: 'svc-skinfade', name: 'Skinfade', price_nok: 350, minutes: 30, kind: 'hoved', is_addon: false },
  { id: 'svc-saksklipp', name: 'Saksklipp', price_nok: 399, minutes: 30, kind: 'hoved', is_addon: false },
  { id: 'svc-barn', name: 'BarneKlipp', price_nok: 300, minutes: 30, kind: 'hoved', is_addon: false },
  { id: 'svc-skjegg', name: 'Skjegg', price_nok: 150, minutes: 15, kind: 'tillegg', is_addon: true },
].map(s => ({ ...s, price: s.price_nok, min: s.minutes, description: null }));
const HOURS = [1, 2, 3, 4, 5, 6, 0].map(w => ({ weekday: w, is_closed: w === LUKKET, open_time: w === LUKKET ? null : '10:00:00', close_time: w === LUKKET ? null : '18:00:00' }));
const BARBER = { slug: SLUG, shop_name: 'Grand Barber', display_name: 'Grand Barber', address: 'Storgata 33, 0184 Oslo', language: 'no', font: 'jakarta',
  aksent: 'gull', custom_accent: null, color_mode: 'mork', contact_phone: '91 23 45 23', instagram: 'grandbarber', tiktok: 'grandbarber', snapchat: 'grandbarber' };
const PAYMENT = ['vipps', 'cash'];
function forsideHtml() {
  const tpl = fs.readFileSync(path.join(BACKEND, 'forside.v2.template.html'), 'utf8');
  const order = { navn: BARBER.display_name, shop: BARBER.shop_name, adresse: BARBER.address, lang: 'no', market: 'NO', bio: 'Fades og skjeggtrim',
    pitch: 'Sitter i sentrum og har klippet siden 2019.', instagram: BARBER.instagram, tiktok: BARBER.tiktok, snapchat: BARBER.snapchat, contactPhone: BARBER.contact_phone,
    mode: 'mork', aksent: 'gull', customAccent: null, om: '', hours: HOURS, layout: 'v2', font: 'jakarta',
    services: SERVICES.filter(s => !s.is_addon), images: BILDER.galleri.map(url => ({ url })), heroImage: BILDER.portrett };
  const opts = { bookHref: '/book/' + SLUG, tz: 'Europe/Oslo', paymentMethods: PAYMENT, closedWeekdays: [LUKKET], horizonDays: 28, preview: false, forhandsvist: false,
    referral: null, reminderEnabled: true, inter: '/fonts/Inter.woff2', fontBase: '/fonts/' };
  return fyll.fillV2(tpl, order, opts, SERVICES).replace(/\{\{REFERRAL_BANNER\}\}/g, '').replace(/__CSP_NONCE__/g, '');
}
function bookHtml() {
  const tpl = fs.readFileSync(path.join(BACKEND, 'book.v2.template.html'), 'utf8');
  const opts = { inter: '/fonts/Inter.woff2', fontBase: '/fonts/', tz: 'Europe/Oslo', services: SERVICES, paymentMethods: PAYMENT, closedWeekdays: [LUKKET], horizonDays: 28,
    referral: null, reminderEnabled: true, smsUiEnabled: true, bookingLaast: false, forhandsvist: false };
  return fyll.fillBookV2(tpl, BARBER, opts).replace(/__CSP_NONCE__/g, '');
}
// /api besvares lokalt. Ingenting når et ekte API.
const poster = [];
function api(url, method, body) {
  const u = new URL(url, 'http://x'), p = u.pathname.replace('/api/barbers/' + SLUG, '');
  if (p === '/days') { const days = [];
    for (let d = new Date('2026-09-01T12:00:00Z'); d < new Date('2026-11-01T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) { const iso = d.toISOString().slice(0, 10);
      days.push({ date: iso, status: d.getUTCDay() === LUKKET ? 'closed' : (iso < '2026-09-25' ? 'past' : 'open') }); }
    return { days }; }
  if (p === '/slots') return { is_closed: false, slots: TIDER.map(l => ({ label: l, starts_at: `${u.searchParams.get('date')}T${l}:00+02:00`, ends_at: null })) };
  if (p === '/sms-consent-check') return { show_consent: true };
  if (p === '/referral-bonus-check') return { bonus: false };
  if (p === '/new-customer-check') return { referral_eligible: false };
  if (p === '/bookings' && method === 'POST') { poster.push(body); return { id: 'demo', paaminnelse_sendes: true, loyalty: null }; }
  return null;
}
const sider = { ['/' + SLUG]: forsideHtml(), ['/book/' + SLUG]: bookHtml() };
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => {
  const sti = decodeURIComponent(q.url.split('?')[0]);
  if (sider[sti]) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(sider[sti]); return; }
  if (sti.startsWith('/api/')) { let body = ''; q.on('data', c => body += c); q.on('end', () => { const svar = api(q.url, q.method, body);
    r.writeHead(svar ? 200 : 404, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(svar || { error: 'mock mangler' })); }); return; }
  const fil = sti.startsWith('/fonts/') ? path.join(BACKEND, 'fonts', path.basename(sti)) : sti.startsWith('/images/') ? path.join(REPO, 'site/no', sti) : null;
  if (!fil) { r.writeHead(404); r.end(); return; }
  fs.readFile(fil, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(fil)] || 'application/octet-stream' }); r.end(b); });
});
await new Promise(res => server.listen(0, res));
const base = `http://localhost:${server.address().port}`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const page = await ctx.newPage(); const feil = []; let prod = 0, utenfor = 0;
page.on('pageerror', e => feil.push(e.message));
page.on('request', q => { if (q.url().includes('trybarberhq.com')) prod++; });
await brukProfilbilde(page);   // Grand Barbers profilbilde (samme som i heroen) i stedet for fixturens logo
await page.route(u => !u.href.startsWith(base), r => { utenfor++; return r.abort(); });
await page.clock.install({ time: NAA });

const data = { kilde: 'Demobarberen Grand Barber (mørk modus, aksent gull), Marcus, Skinfade, mandag 28. september 2026 kl. 11:00', bredde: W, vindu: H, bilder: {}, felt: {} };
const vent = ms => page.waitForTimeout(ms);
const rekt = async sel => { const l = typeof sel === 'string' ? page.locator(sel).first() : sel; return l.evaluate(e => { const r = e.getBoundingClientRect(); return { x: +(r.left + scrollX).toFixed(1), y: +(r.top + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; }); };
async function bilde(navn) {
  await page.evaluate(() => scrollTo(0, 0)); await vent(250);
  const png = await page.screenshot({ fullPage: true }), fil = `booking-${navn}.webp`;
  if (SJEKK) {   // sammenlign det nye bildet med det som ligger i site/. Begge skaleres til css-piksler (390 px bredt) først: bildet
    // i site/ er WebP med tap, og kodingsstøyen langs tekstkantene (0,3–0,5 % av pikslene i full størrelse) skal ikke telle.
    // En piksel regnes som ulik over 48 i en kanal; over 0,1 % ulike = bookingsiden har endret seg (uendret side måler 0,00 %).
    const raa = b => sharp(b).resize({ width: W }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const ny = await raa(png), sti = path.join(UT, fil); ny.info.height *= DSF;   // høyden føres i bildets egne piksler under
    if (!fs.existsSync(sti)) { avvik.push(`${fil}: finnes ikke i site/`); data.bilder[navn] = { fil, h: Math.round(ny.info.height / DSF) }; }
    else { const gml = await raa(sti); gml.info.height *= DSF;
      if (gml.info.width !== ny.info.width || gml.info.height !== ny.info.height) avvik.push(`${fil}: størrelsen er ${ny.info.width}×${ny.info.height}, i site/ ${gml.info.width}×${gml.info.height}`);
      else { let n = 0; for (let i = 0; i < ny.data.length; i += 3) if (Math.abs(ny.data[i] - gml.data[i]) > 48 || Math.abs(ny.data[i + 1] - gml.data[i + 1]) > 48 || Math.abs(ny.data[i + 2] - gml.data[i + 2]) > 48) n++;
        const andel = n / (ny.data.length / 3) * 100; console.log(`${fil}: ${andel.toFixed(3)} % av pikslene er ulike`); if (andel > 0.1) avvik.push(`${fil}: ${andel.toFixed(2)} % av pikslene er ulike`); }
      data.bilder[navn] = { fil, h: Math.round(ny.info.height / DSF) }; }
  } else { const info = await sharp(png).webp({ quality: 80 }).toFile(path.join(UT, fil));
    data.bilder[navn] = { fil, h: Math.round(info.height / DSF), kb: +(info.size / 1024).toFixed(1) }; }
  const fast = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => ['fixed', 'sticky'].includes(getComputedStyle(e).position) && e.checkVisibility()).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '') + ':' + getComputedStyle(e).position));
  if (fast.length) data.bilder[navn].fastEllerSticky = fast;
}

// 1. Forsiden
await page.goto(`${base}/${SLUG}`, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready); await vent(300);
Object.assign(data, await page.evaluate(() => { const c = getComputedStyle(document.documentElement), b = getComputedStyle(document.body);
  return { aksent: c.getPropertyValue('--accent').trim(), fargeskjema: c.colorScheme, sideBakgrunn: b.backgroundColor !== 'rgba(0, 0, 0, 0)' ? b.backgroundColor : c.backgroundColor, tekstfarge: b.color }; }));
await bilde('1-forside');
// Forhåndsvisningen: det øverste skjermbildet av forsiden, 48 px bredt, som data-URI (vises til det ekte bildet er lastet).
{ const png = await page.screenshot(), liten = await sharp(png).resize(48).webp({ quality: 45 }).toBuffer(); data.forhaand = 'data:image/webp;base64,' + liten.toString('base64'); }
// 2. Skinfade valgt
await page.click('#front-services .service[data-id="svc-skinfade"]'); await vent(600);
await bilde('2-valgt');
const videre = page.locator('a,button').filter({ hasText: 'Velg dato og tid' }).first();
// 3. Dato og tid (ny side)
await videre.click(); await page.waitForURL('**/book/**'); await page.waitForLoadState('networkidle'); await page.evaluate(() => document.fonts.ready); await vent(500);
data.bookUrl = page.url().replace(base, '');
data.bookBakgrunn = await page.evaluate(() => { const b = getComputedStyle(document.body).backgroundColor; return b !== 'rgba(0, 0, 0, 0)' ? b : getComputedStyle(document.documentElement).backgroundColor; });
await bilde('3-dato');
// 4. Mandag 28. valgt → klokkeslettene
await page.click(`.bhq-dv-dag[data-date="${DATO}"]`); await vent(600);
data.ledigeTider = await page.evaluate(() => [...document.querySelectorAll('.time[data-label]')].filter(e => e.checkVisibility()).map(e => e.getAttribute('data-label')));
await bilde('4-dag');
// 5. 11:00 valgt
await page.click(`.time[data-label="${TID}"]`); await vent(400);
await bilde('5-tid');
// 6. Opplysninger (tomt skjema)
await page.click('#flow-to-details'); await vent(700);
await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); }); await vent(200);
await bilde('6-skjema');
for (const [navn, sel, verdi] of [['navn', '#flow-cname', NAVN], ['tlf', '#flow-cphone', TLF]])
  data.felt[navn] = { ...(await rekt(sel)), verdi, ...(await page.locator(sel).evaluate(e => { const c = getComputedStyle(e); return { skrift: parseFloat(c.fontSize), vekt: c.fontWeight, farge: c.color, bakgrunn: c.backgroundColor, innrykk: parseFloat(c.paddingLeft) + parseFloat(c.borderLeftWidth), radius: parseFloat(c.borderTopLeftRadius), kant: parseFloat(c.borderTopWidth), avstand: c.letterSpacing, plassholder: e.getAttribute('placeholder') || '' }; })) };
// 7. Utfylt
await page.fill('#flow-cname', NAVN); await page.fill('#flow-cphone', TLF); await page.locator('#flow-cphone').blur(); await vent(600);
data.felt.tlf.visesSom = await page.inputValue('#flow-cphone');
await bilde('7-utfylt');
data.sendTekst = (await page.locator('#flow-sub').innerText()).trim();
// 8. Kvittering (POST går til den lokale mocken)
await page.click('#flow-sub'); await vent(900);
data.kvittering = await page.evaluate(() => { const t = document.body.innerText; return { bekreftet: /Timen er bekreftet/.test(t), paaminnelse: (t.match(/[^\n]*påminnelse[^\n]*/i) || [null])[0], dato: (t.match(/[^\n]*28\. sep[^\n]*/) || [null])[0] }; });
await bilde('8-kvittering');
data.post = poster.map(p => { try { const o = JSON.parse(p); return { starts_at: o.starts_at, name: o.name || o.customer_name, service: o.service_id || o.service_ids }; } catch (e) { return p.slice(0, 120); } });
await browser.close(); server.close();

if (SJEKK) {   // målene og tekstene i booking-data.js (uten filstørrelser og forhåndsvisningen, som følger av kodingen)
  const uten = d => { const k = JSON.parse(JSON.stringify(d)); delete k.kbTotalt; delete k.forhaand; for (const b of Object.values(k.bilder || {})) delete b.kb; return k; };
  let gml = null; try { const t = fs.readFileSync(DATAFIL, 'utf8'); gml = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { avvik.push('booking-data.js kan ikke leses: ' + e.message); }
  if (gml) { const a = uten(gml), b = uten(data); for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[n]) !== JSON.stringify(b[n])) avvik.push(`booking-data.js «${n}»: i site/ ${JSON.stringify(a[n])}, nå ${JSON.stringify(b[n])}`.slice(0, 400)); }
  console.log('pageerror:', feil.length ? feil : 'ingen', '· mot trybarberhq.com:', prod);
  console.log(avvik.length ? 'AVVIK — bookingsiden og bildene på forsiden er ikke like lenger:\n  ' + avvik.join('\n  ') : 'bookingbildene på forsiden er like den ekte bookingsiden');
  process.exit(avvik.length || feil.length || prod ? 1 : 0);
}
data.kbTotalt = +Object.values(data.bilder).reduce((a, b) => a + b.kb, 0).toFixed(1);
fs.writeFileSync(DATAFIL,
  '// GENERERT av tools/forside/booking-bilder.mjs — ikke rediger (se docs/forside.md i repoet).\n// Mål i css-px av siden (390 px bred); x/y er fra sidens øverste venstre hjørne.\n// ' + data.kilde + '\nwindow.bhqS3Booking = ' + JSON.stringify(data, null, 1) + ';\n');
console.log(JSON.stringify(data, null, 1));
console.log('pageerror:', feil.length ? feil : 'ingen', '· forespørsler utenfor localhost (blokkert):', utenfor, '· mot trybarberhq.com:', prod);
if (feil.length || prod) process.exit(1);

// tools/render/bildeopplasting.mjs — bildeopplasting i Din side (Portrett eller logo + Arbeidene dine): samme formatsjekk og
// størrelsesgrense som backend, SVG → PNG i nettleseren, og feilmeldingen der bildet lastes opp.
//
//   node tools/render/bildeopplasting.mjs     → .render-ut/bildeopplasting/TESTDATA-*.png (375 px)
//
// Backend (src/routes/dashboard.js, multer `upload`): image/jpeg|png|webp|heic|heif, 20 MB, ellers 415 «Bildeformatet støttes
// ikke. Bruk JPG, PNG, WebP eller HEIC.» — SVG avvises. Alt mockes (fixtures/dinside-v2.mjs); ingen request når trybarberhq.com.
// Det som sjekkes er det som faktisk SENDES i POST /din-side/lagre (Content-Type og de første bytene i hver fildel).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/bildeopplasting');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL_ = `http://localhost:${server.address().port}/no/dashboard.html#dinside`;
const browser = await chromium.launch();
let feil = 0, prodLekk = 0;
const sjekk = (c, t, d = '') => { console.log((c ? '  ok   ' : '  FEIL ') + t + (c || !d ? '' : '  ' + String(d).slice(0, 400))); if (!c) feil++; };

const FORMAT = 'Bruk JPG, PNG, WebP eller HEIC.';
const STOR = 'Bildet er større enn 20 MB. Velg et mindre bilde, eller ta det på nytt med lavere oppløsning.';
const SVGFEIL = 'Logoen kunne ikke tegnes. Lagre den som PNG eller JPG og prøv igjen.';

// ── Testfiler ──
const lag = async () => {
  const p = await browser.newPage({ viewport: { width: 640, height: 480 } });
  await p.setContent('<body style="margin:0;background:linear-gradient(135deg,#0071e3,#b08c32)"><h1 style="font:700 80px sans-serif;color:#fff;margin:120px 40px">Testbilde</h1></body>');
  const jpg = await p.screenshot({ type: 'jpeg', quality: 85 }), png = await p.screenshot({ type: 'png' }); await p.close(); return { jpg, png };
};
const { jpg, png } = await lag();
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const BMP = Buffer.concat([Buffer.from('BM'), Buffer.alloc(60)]);
const heicHode = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(12)]);
const fil = {
  jpg: { name: 'klipp.jpg', mimeType: 'image/jpeg', buffer: jpg },
  png: { name: 'fade.png', mimeType: 'image/png', buffer: png },
  gif: { name: 'animasjon.gif', mimeType: 'image/gif', buffer: GIF },
  bmp: { name: 'gammel.bmp', mimeType: 'image/bmp', buffer: BMP },
  storHeic: { name: 'IMG_0042.heic', mimeType: 'image/heic', buffer: Buffer.concat([heicHode, Buffer.alloc(21 * 1024 * 1024, 7)]) },   // nettleseren kan ikke lese den → sendes urørt → 20 MB gjelder
  heicUtenType: { name: 'IMG_0043.HEIC', mimeType: '', buffer: Buffer.concat([heicHode, Buffer.alloc(4000, 3)]) },                  // Windows/Chrome: tom MIME-type, endelsen avgjør
  svg: { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect width="200" height="100" rx="18" fill="#b08c32"/><text x="100" y="64" font-size="44" font-family="sans-serif" text-anchor="middle" fill="#111">GB</text><script>window.__svgScript=1</script></svg>') },
  svgUtenStr: { name: 'tom.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>') },
};

async function ny(mock = {}) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('bhq-theme', 'dark'); } catch (_) {} });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('response', async r => { if (/trybarberhq\.com/.test(r.url()) && await r.serverAddr().catch(() => null)) prodLekk++; });
  const m = await installerDinSideMock(page, mock);
  await page.goto(URL_, { waitUntil: 'networkidle' }); await page.waitForSelector('#dv2Grid:not([hidden])', { timeout: 8000 });
  await page.evaluate(() => document.querySelector('#dv2Steg [data-steg="2"]').click()); await page.waitForTimeout(400);
  return { ctx, page, m, errs };
}
const ferdig = page => page.waitForFunction(() => !DinSideV2._S.opplaster && !DinSideV2._S.bildeLagrer, null, { timeout: 15000 }).then(() => page.waitForTimeout(300)).catch(() => {});
const lagre = m => m.utkast.filter(u => u.action === 'lagre');
const feilene = page => page.evaluate(() => { const v = id => { const e = document.getElementById(id); return e && !e.hidden && e.checkVisibility() ? e.textContent : null; };
  return { portrett: v('dv2PortrettFeil'), galleri: v('dv2BilderFeil'),
    portrettVedFeltet: !!document.getElementById('dv2PortrettFeil').closest('.dv2-fld').querySelector('#dv2Portrett'),
    galleriVedFeltet: !!document.getElementById('dv2BilderFeil').closest('.dv2-fld').querySelector('#dv2Galleri') }; });
async function skjerm(page, sel, navn) {
  await page.evaluate(s => document.querySelector(s).closest('.dv2-fld').scrollIntoView({ block: 'center' }), sel); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, `TESTDATA-${navn}-375.png`) });
}
async function slutt(c, navn) { sjekk(!c.errs.length && c.m.prod === 0, `${navn}: ingen JS-feil, ingenting uventet stoppet`, c.errs.concat(c.m.stoppet).join(' | ')); await c.ctx.close(); }

console.log('\nGyldige filer');
{ const c = await ny();
  await c.page.setInputFiles('#dv2FilPortrett', fil.jpg); await ferdig(c.page);
  const l = lagre(c.m), f = l.at(-1)?.filer || [], fe = await feilene(c.page);
  sjekk(l.length === 1 && f.length === 1 && f[0].type === 'image/jpeg' && f[0].sig.startsWith('ffd8ff') && !fe.portrett && !fe.galleri, 'JPG som portrett: sendt som image/jpeg, ingen melding', JSON.stringify({ f, fe }));
  // HEIC uten MIME-type lages i nettleseren (Playwright ville gjettet image/heic av endelsen): new File([...], 'IMG_0043.HEIC', { type: '' })
  await c.page.evaluate(([b64png, n]) => { const dt = new DataTransfer(), u8 = Uint8Array.from(atob(b64png), x => x.charCodeAt(0));
    dt.items.add(new File([u8], 'fade.png', { type: 'image/png' })); dt.items.add(new File([new Uint8Array(n)], 'IMG_0043.HEIC', { type: '' }));
    const i = document.getElementById('dv2FilGalleri'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); }, [png.toString('base64'), 4000]);
  await ferdig(c.page);
  const f2 = lagre(c.m).at(-1)?.filer || [], fe2 = await feilene(c.page);
  sjekk(f2.length === 2 && f2.some(x => x.sig === '89504e47') && f2.some(x => x.sig === '00000000' && x.str === 4000 && x.type === 'image/heic') && !fe2.portrett && !fe2.galleri, 'PNG + HEIC uten MIME-type (endelsen .HEIC) i Arbeidene dine: begge sendt, HEIC-en som image/heic (ikke octet-stream → 415), ingen melding', JSON.stringify({ f2, fe2 }));
  await slutt(c, 'gyldige'); }

console.log('\nFeil format — meldingen står der bildet lastes opp');
{ const c = await ny();
  await c.page.setInputFiles('#dv2FilPortrett', fil.gif); await ferdig(c.page);
  const fe = await feilene(c.page);
  sjekk(fe.portrett === 'Bildet kunne ikke brukes. ' + FORMAT && !fe.galleri && fe.portrettVedFeltet && !lagre(c.m).length, `GIF som portrett: «${fe.portrett}» under Portrett eller logo, ingenting sendt`, JSON.stringify(fe));
  await skjerm(c.page, '#dv2PortrettFeil', 'feil-format-portrett');
  await c.page.setInputFiles('#dv2FilPortrett', fil.jpg); await ferdig(c.page);
  sjekk(!(await feilene(c.page)).portrett, 'nytt, gyldig bilde tar bort meldingen');
  await slutt(c, 'feil-format-portrett'); }
{ const c = await ny();
  await c.page.setInputFiles('#dv2FilGalleri', [fil.jpg, fil.bmp]); await ferdig(c.page);
  const fe = await feilene(c.page), f = lagre(c.m).at(-1)?.filer || [];
  sjekk(fe.galleri === 'Ett bilde ble ikke lagt til. ' + FORMAT && !fe.portrett && fe.galleriVedFeltet && f.length === 1 && f[0].type === 'image/jpeg',
    `JPG + BMP i Arbeidene dine: JPG-en lagret, «${fe.galleri}» står under Arbeidene dine også etter lagringen`, JSON.stringify({ fe, f }));
  await skjerm(c.page, '#dv2BilderFeil', 'feil-format-galleri');
  await c.page.setInputFiles('#dv2FilGalleri', [fil.gif, fil.bmp]); await ferdig(c.page);
  sjekk((await feilene(c.page)).galleri === 'Ingen av bildene kunne brukes. ' + FORMAT, 'GIF + BMP: «Ingen av bildene kunne brukes. …»');
  await slutt(c, 'feil-format-galleri'); }

console.log('\nFor stor fil (sjekkes før opplasting)');
{ const c = await ny();
  await c.page.setInputFiles('#dv2FilGalleri', fil.storHeic); await ferdig(c.page);
  const fe = await feilene(c.page);
  sjekk(fe.galleri === STOR && !lagre(c.m).length, `21 MB HEIC (kan ikke skaleres i nettleseren): «${fe.galleri}», ingenting sendt`, JSON.stringify(fe));
  await skjerm(c.page, '#dv2BilderFeil', 'for-stor-galleri');
  await c.page.setInputFiles('#dv2FilPortrett', fil.storHeic); await ferdig(c.page);
  const fe2 = await feilene(c.page);
  sjekk(fe2.portrett === STOR && !fe2.galleri && !lagre(c.m).length, 'samme som portrett: meldingen under Portrett eller logo (og borte fra Arbeidene dine)', JSON.stringify(fe2));
  await skjerm(c.page, '#dv2PortrettFeil', 'for-stor-portrett');
  await slutt(c, 'for-stor'); }

console.log('\nSVG → PNG i nettleseren (backend tar ikke imot SVG)');
{ const c = await ny();
  await c.page.setInputFiles('#dv2FilPortrett', fil.svg); await ferdig(c.page);
  const alle = c.m.utkast.flatMap(u => u.filer), f = lagre(c.m).at(-1)?.filer || [], fe = await feilene(c.page);
  sjekk(f.length === 1 && f[0].type === 'image/png' && f[0].sig === '89504e47' && !fe.portrett, 'logo.svg som portrett: sendt som PNG (image/png, PNG-signatur)', JSON.stringify({ f, fe }));
  sjekk(!alle.some(x => /svg/i.test(x.type) || /\.svg$/i.test(x.filnavn)), 'ingen SVG sendt noe sted (heller ikke i forhåndsvisningen)', JSON.stringify(alle));
  sjekk(!(await c.page.evaluate(() => window.__svgScript)), 'scriptet i SVG-en kjørte ikke');
  // PNG-en som faktisk ble sendt (mocken viser et eget bilde etter lagringen, så den lagres her for å se resultatet)
  if (f[0] && f[0].data) { fs.writeFileSync(path.join(OUT, 'TESTDATA-svg-sendt-som.png'), f[0].data);
    const dim = { b: f[0].data.readUInt32BE(16), h: f[0].data.readUInt32BE(20) };
    sjekk(dim.b === 1200 && dim.h === 600, `PNG-en er ${dim.b}×${dim.h} (viewBox 200×100, lengste kant 1200 for portrett)`, JSON.stringify(dim)); }
  await c.page.setInputFiles('#dv2FilPortrett', fil.svgUtenStr); await ferdig(c.page);
  const fe2 = await feilene(c.page);
  sjekk(fe2.portrett === SVGFEIL && lagre(c.m).length === 1, `SVG uten størrelse: «${fe2.portrett}», ingenting nytt sendt`, JSON.stringify(fe2));
  await skjerm(c.page, '#dv2PortrettFeil', 'svg-feil-portrett');
  await slutt(c, 'svg'); }

console.log('\nLagringen feiler (serveren avviser) — meldingen ved feltet som ble lastet opp');
{ const c = await ny({ lagreFeil: { status: 415, error: 'Bildeformatet støttes ikke. ' + FORMAT } });
  await c.page.setInputFiles('#dv2FilPortrett', fil.jpg); await ferdig(c.page);
  const fe = await feilene(c.page);
  sjekk(fe.portrett === 'Bildene er ikke lagret. Bildeformatet støttes ikke. ' + FORMAT && !fe.galleri, `415 fra serveren etter portrett: «${fe.portrett}» under Portrett eller logo, uten «Prøv igjen» (samme fil gir samme svar)`, JSON.stringify(fe));
  await skjerm(c.page, '#dv2PortrettFeil', 'lagring-feilet-portrett');
  await slutt(c, 'lagring-feilet'); }

// ══ kom-i-gang (skjemaet) — samme sjekk (bildesjekk.js); meldingen i #imgErr ved opplastingsfeltet ══
const filInfo = page => page.evaluate(async () => Promise.all((window.files || []).map(async f => ({ navn: f.name, type: f.type, str: f.size,
  sig: [...new Uint8Array(await f.slice(0, 4).arrayBuffer())].map(x => x.toString(16).padStart(2, '0')).join('') }))));
async function komIGang() {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('response', async r => { if (/trybarberhq\.com/.test(r.url()) && await r.serverAddr().catch(() => null)) prodLekk++; });
  await page.route(u => { const x = new URL(u); return x.pathname.startsWith('/api/') || /trybarberhq\.com$/.test(x.hostname); }, r => r.abort());   // ingenting sendes
  await page.goto(`http://localhost:${server.address().port}/no/kom-i-gang.html`, { waitUntil: 'networkidle' });
  await page.fill('#o-name', 'Testbarber'); await page.fill('#o-shop', 'Test Barber'); await page.fill('#o-email', 'test@example.com');
  await page.evaluate(() => submitOb()); await page.waitForTimeout(300);   // steg 2 (bildene) — bare klient, ingen innsending
  return { ctx, page, errs };
}
const imgErr = page => page.$eval('#imgErr', e => e.textContent);
const venterFiler = (page, n) => page.waitForFunction(n => (window.files || []).length >= n, n, { timeout: 5000 }).catch(() => {});
console.log('\nkom-i-gang (skjemaet)');
{ const c = await komIGang();
  await c.page.setInputFiles('#fileInput', [fil.jpg, fil.gif]); await venterFiler(c.page, 1); await c.page.waitForTimeout(200);
  let fi = await filInfo(c.page), t = await imgErr(c.page);
  sjekk(fi.length === 1 && fi[0].type === 'image/jpeg' && t === 'Ikke lagt til: animasjon.gif (filtypen støttes ikke). Bruk JPG, PNG, WebP eller HEIC under 20 MB.', `JPG + GIF: JPG lagt til, «${t}»`, JSON.stringify({ fi, t }));
  await c.page.evaluate(() => document.getElementById('imgErr').scrollIntoView({ block: 'center' })); await c.page.screenshot({ path: path.join(OUT, 'TESTDATA-kom-i-gang-feil-format-375.png') });
  // HEIC med tom MIME-type (lages i nettleseren) + SVG: begge legges til, HEIC som image/heic, SVG som PNG
  await c.page.evaluate(async svg => { const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array(4000)], 'IMG_0043.HEIC', { type: '' }));
    dt.items.add(new File([svg], 'logo.svg', { type: 'image/svg+xml' })); const i = document.getElementById('fileInput'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); }, fil.svg.buffer.toString());
  await venterFiler(c.page, 3); await c.page.waitForTimeout(200);
  fi = await filInfo(c.page); t = await imgErr(c.page);
  sjekk(fi.length === 3 && fi[1].type === 'image/heic' && fi[2].type === 'image/png' && fi[2].sig === '89504e47' && t === '',
    'HEIC med tom MIME-type → image/heic (ikke avvist), logo.svg → PNG; ingen melding', JSON.stringify({ fi, t }));
  await c.page.setInputFiles('#fileInput', [fil.storHeic, fil.svgUtenStr]); await c.page.waitForTimeout(800);
  t = await imgErr(c.page);
  sjekk(t === 'Ikke lagt til: IMG_0042.heic (over 20 MB), tom.svg (kan ikke tegnes). Bruk JPG, PNG, WebP eller HEIC under 20 MB.' && (await filInfo(c.page)).length === 3, `21 MB + SVG uten størrelse: «${t}»`, t);
  await c.page.evaluate(() => document.getElementById('imgErr').scrollIntoView({ block: 'center' })); await c.page.screenshot({ path: path.join(OUT, 'TESTDATA-kom-i-gang-for-stor-og-svg-375.png') });
  sjekk(!c.errs.length, 'kom-i-gang: ingen JS-feil', c.errs.join(' | ')); await c.ctx.close(); }

// ══ Plakat-editoren: kamerarullen i «Velg bilde» — samme sjekk; et bilde som ikke kan brukes/leses gir melding i velgeren ══
const PLAKAT_REGLER = { skjoldStyrke: { min: 0.6, max: 1.4, default: 1 }, barber: { palette: 'krem', morkSperret: false, utseendeVersjon: 1 },
  maler: { tekst: { bilder: 0, formater: { '4:5': { bakgrunner: ['mork', 'beige', 'lys'], qr: true } } }, mal2: { bilder: 1, formater: { '4:5': { bakgrunner: ['mork', 'beige'], qr: true } } },
    'fire-bilder': { bilder: 4, formater: { '4:5': { bakgrunner: ['mork', 'beige'], qr: true } } } } };
const PLAKAT_BILDER = [1, 2, 3, 4].map(i => ({ id: `${i}1111111-1111-1111-1111-111111111111`, url: '/no/images/layout-profil.webp', slot: 'galleri', sort_order: i - 1 }));
async function plakat() {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  // Bare i toppvinduet: forhåndsvisningens iframe (srcdoc, samme origin) kjører også init-scripts — der ville den slettet lagringen.
  await ctx.addInitScript(() => { if (window !== window.top) return; try { localStorage.setItem('bhq-theme', 'dark'); sessionStorage.removeItem('bhq-plakat'); } catch (_) {} });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('response', async r => { if (/trybarberhq\.com/.test(r.url()) && await r.serverAddr().catch(() => null)) prodLekk++; });
  await page.route(u => { const x = new URL(u); return x.pathname.startsWith('/api/') || x.hostname === 'api.trybarberhq.com'; }, route => {
    const p = new URL(route.request().url()).pathname, json = o => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/plakat/preview') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#141414;width:1080px;height:1350px"></body></html>' });
    if (p === '/api/dashboard/plakat/render') return route.fulfill({ status: 200, contentType: 'image/png', body: png });
    if (p === '/api/dashboard/plakat/layout') return json({ canvas: { w: 1080, h: 1350 }, celler: [{ slot: 'bilde-1', x: 60, y: 120, w: 960, h: 1110, aspect: 0.8649 }], tekst: { x: 90, y: 760, w: 900, h: 340 } });
    if (p === '/api/dashboard/plakat/regler') return json(PLAKAT_REGLER);
    if (p === '/api/dashboard/profile') return json({ slug: 'grand-barber', email: 'g@b.no', hasPassword: true, name: 'Henrik', shop: 'Grand Barber', booking_horizon_days: 28 });
    if (p === '/api/dashboard/design') return json({ palette: 'krem', font: 'jakarta', layout: 'profil', mode: 'mork', customAccent: null, savedLayout: 'profil' });
    if (p === '/api/dashboard/images') return json(PLAKAT_BILDER);
    if (p === '/api/dashboard/billing/status') return json({ subscription_status: 'active', page_status: 'live', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', needs_attention: false, sms_pakker: [], sms_pakke_kan_kjopes: false });
    if (p === '/api/dashboard/settings') return json({ referral_reward_recipient: 'begge', referral_discount_pct: 45, loyalty_enabled: true, loyalty_threshold: 10, loyalty_pct: 100 });
    return json(/images|bookings|recent|services|hours|winback|referrals|rebooking|sms-logg/.test(p) ? [] : {});
  });
  await page.goto(`http://localhost:${server.address().port}/no/dashboard.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => switchPanel('vekst')); await page.waitForTimeout(800);
  await page.evaluate(() => { const h = document.querySelector('#accVerv .acc-head'); if (h && h.getAttribute('aria-expanded') !== 'true') h.click(); }); await page.waitForTimeout(300);
  await page.click('#plakatOpenVerving'); await page.waitForTimeout(500);
  await page.locator('.plakat-kort', { hasText: 'Ett bilde' }).click(); await page.waitForTimeout(1000);
  await page.locator('.pk-bildeknapper-btn', { hasText: 'Endre bilde' }).click(); await page.waitForTimeout(400);
  return { ctx, page, errs };
}
const velgerFeil = page => page.evaluate(() => { const e = document.querySelector('.pk-bildevelg-feil'); return { aapen: !!document.querySelector('.pk-bildevelg'), tekst: e && !e.hidden ? e.textContent : null }; });
const kamera = (page, f) => page.locator('.pk-bildevelg-kamera input[type=file]').setInputFiles(f).then(() => page.waitForTimeout(900));
console.log('\nPlakat-editoren (kamerarullen)');
{ const c = await plakat();
  sjekk(await c.page.evaluate(() => !!document.querySelector('.pk-bildevelg-kamera')), 'bildevelgeren med kamerarullen er åpen');
  await kamera(c.page, fil.gif); let v = await velgerFeil(c.page);
  sjekk(v.aapen && v.tekst === 'Bildet kunne ikke brukes. ' + FORMAT, `GIF: «${v.tekst}» i velgeren, velgeren står åpen`, JSON.stringify(v));
  await c.page.screenshot({ path: path.join(OUT, 'TESTDATA-plakat-feil-format-375.png') });
  await kamera(c.page, { name: 'IMG_0099.heic', mimeType: 'image/heic', buffer: Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(3000, 9)]) }); v = await velgerFeil(c.page);
  sjekk(v.aapen && v.tekst === 'Bildet kunne ikke leses. Velg et annet bilde (JPG, PNG eller WebP).', `bilde nettleseren ikke kan lese (HEIC i Chrome): «${v.tekst}» — feiler ikke stille`, JSON.stringify(v));
  await c.page.screenshot({ path: path.join(OUT, 'TESTDATA-plakat-uleselig-375.png') });
  await kamera(c.page, fil.svgUtenStr); v = await velgerFeil(c.page);
  sjekk(v.aapen && v.tekst === SVGFEIL, `SVG uten størrelse: «${v.tekst}»`, JSON.stringify(v));
  await kamera(c.page, fil.svg); v = await velgerFeil(c.page);
  const cel = await c.page.evaluate(() => { let s = null; try { s = JSON.parse(sessionStorage.getItem('bhq-plakat')); } catch (e) {} const p = s && (s.plakater || []).filter(x => x.id === s.valgtId)[0]; const im = p && p.bilder ? p.bilder['bilde-1'] : null; return { data: !!(im && im.data && /^data:image\/jpeg/.test(im.data)), w: im && im.width, h: im && im.height }; });
  sjekk(!v.aapen && cel.data && cel.w === 2160 && cel.h === 1080, `logo.svg: gjort om og lagt i cellen (${cel.w}×${cel.h}), velgeren lukket`, JSON.stringify({ v, cel }));
  sjekk(!c.errs.length, 'plakat: ingen JS-feil', c.errs.join(' | ')); await c.ctx.close(); }

await browser.close(); server.close();
sjekk(prodLekk === 0, `ingen svar fra trybarberhq.com (${prodLekk})`);
console.log(feil ? `\n${feil} FEIL` : '\nalt ok — skjermbilder i ' + OUT);
process.exit(feil ? 1 : 0);

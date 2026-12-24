// tools/funksjoner/bilder.mjs — bildene på funksjoner.html: den EKTE bookingsiden for tre barbere og den ekte «Ledige timer»-storyen.
//   node tools/funksjoner/bilder.mjs [<mappe>]        standard: site/no/funksjoner-film/
// Bookingsiden rendres lokalt med backendens egne fyll-funksjoner (som tools/render/fixtures/v2-fasit.mjs), storyen med backendens mal
// (tools/render/fixtures/story.mjs). Backend leses bare. Ingenting når prod: alt utenfor localhost avbrytes.
// Innholdet er TESTDATA, ingen kunder: Grand Barber (demobarberen, med sin egen logo), BarberHQ (B-merket for lys bakgrunn fra det
// godkjente logosettet) og FadesByNoah (som i videoen «Din egen bookingside»; bildet er valgt av Henrik). Logoene og bildet ligger i
// tools/funksjoner/raa/, kopiert fra video-mappa.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { chromium } from 'playwright'; import sharp from 'sharp';
import { storyHtml, renderPng } from '../render/fixtures/story.mjs';
const REPO = path.resolve(import.meta.dirname, '../..'), UT = path.resolve(process.argv[2] || path.join(REPO, 'site/no/funksjoner-film')); fs.mkdirSync(UT, { recursive: true });
const BACKEND = process.env.BHQ_BACKEND || path.resolve(REPO, '../barberhq-backend/barberhq-backend');
const fyll = createRequire(path.join(BACKEND, 'fyll.cjs'))(path.join(BACKEND, 'fyll.cjs'));
const TJ = [['skinfade', 'Skinfade', 350, 30], ['saksklipp', 'Saksklipp', 399, 30], ['barn', 'BarneKlipp', 300, 30], ['skjegg', 'Skjegg', 150, 15, true]]
  .map(([id, name, price, min, til]) => ({ id: 'svc-' + id, name, price_nok: price, price, minutes: min, min, kind: til ? 'tillegg' : 'hoved', is_addon: !!til, description: null }));
const HOURS = [1, 2, 3, 4, 5, 6, 0].map(w => ({ weekday: w, is_closed: w === 0, open_time: w ? '10:00:00' : null, close_time: w ? '18:00:00' : null }));
const RAA = path.join(import.meta.dirname, 'raa');
const NOAH = [['fade', 'Skinfade', 450, 30, false, 'Helt ned til huden på sidene'], ['taper', 'Taper fade', 400, 30, false, 'Kort i nakken og ved ørene'], ['skjegg2', 'Fade og skjegg', 600, 45, false, 'Fade med skjeggtrim']]
  .map(([id, name, price, min, til, description]) => ({ id: 'svc-' + id, name, price_nok: price, price, minutes: min, min, kind: 'hoved', is_addon: til, description }));
const SIDER = {
  gull: { navn: 'Grand Barber', bio: 'Fades og skjeggtrim', pitch: 'Sitter i sentrum og har klippet siden 2019.', adresse: 'Storgata 33, 0184 Oslo', font: 'fraunces', aksent: 'gull', mode: 'mork', logo: 'grand-barber.png', tj: TJ, betaling: ['vipps', 'cash'], sosial: 'grandbarber' },
  lys: { navn: 'BarberHQ', bio: 'Fades og skjeggtrim', pitch: 'Book timen din her.', adresse: '', font: 'jakarta', aksent: 'blaa', mode: 'lys', logo: 'barberhq-b-lys.svg', tj: TJ, betaling: ['vipps', 'cash'], sosial: 'barberhq' },
  noah: { navn: 'FadesByNoah', bio: 'Skinfade og taper', pitch: 'Én stol, faste kunder og rene fades.', adresse: 'Strandgaten 18, 5013 Bergen', font: 'oswald', aksent: 'egen', egen: '#c81e1e', mode: 'mork', logo: 'fadesbynoah.jpg', tj: NOAH, betaling: ['vipps', 'kort'], sosial: 'fadesbynoah' } };
const side = s => fyll.fillV2(fs.readFileSync(path.join(BACKEND, 'forside.v2.template.html'), 'utf8'), {
  navn: s.navn, shop: s.navn, adresse: s.adresse, lang: 'no', market: 'NO', bio: s.bio, pitch: s.pitch,
  instagram: s.sosial, tiktok: s.sosial, snapchat: s.sosial, contactPhone: '91 23 45 23', mode: s.mode, aksent: s.aksent, customAccent: s.egen || null, om: '', hours: HOURS, layout: 'v2', font: s.font,
  services: s.tj.filter(t => !t.is_addon), images: [], heroImage: '/logo/' + s.logo },
{ bookHref: '/book/x', tz: 'Europe/Oslo', paymentMethods: s.betaling, closedWeekdays: [0], horizonDays: 28, preview: false, forhandsvist: false, referral: null, reminderEnabled: false, inter: '/fonts/Inter.woff2', fontBase: '/fonts/' }, s.tj)
  .replace(/\{\{REFERRAL_BANNER\}\}/g, '').replace(/__CSP_NONCE__/g, '');
const server = http.createServer((q, r) => { const u = q.url.split('?')[0], n = SIDER[u.slice(1)];
  if (u.startsWith('/logo/')) { const l = path.join(RAA, path.basename(u)); r.writeHead(200, { 'Content-Type': { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' }[path.extname(l)] }); return r.end(fs.readFileSync(l)); }
  if (n) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(side(n)); }
  const f = u.startsWith('/fonts/') ? path.join(BACKEND, 'fonts', path.basename(u)) : null;
  if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': 'font/woff2' }); r.end(fs.readFileSync(f)); });
await new Promise(ok => server.listen(0, ok)); const BASE = `http://localhost:${server.address().port}`;
const b = await chromium.launch(); const maal = {};
for (const u of Object.keys(SIDER)) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 826 }, deviceScaleFactor: 2.5 }), p = await ctx.newPage(), feil = []; p.on('pageerror', e => feil.push(e.message));
  await p.route(x => !x.href.startsWith(BASE), r => r.abort());
  await p.goto(`${BASE}/${u}`, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  await p.click('#front-services .service'); await p.waitForTimeout(700); await p.evaluate(() => scrollTo(0, 0));
  maal[u] = await p.evaluate(() => ({ hoyde: document.documentElement.scrollHeight, knapper: [...document.querySelectorAll('button,a')].filter(e => /dato|tid/i.test(e.textContent) && e.checkVisibility()).map(e => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 40), x: r.x, y: r.y, w: r.width, h: r.height, bg: getComputedStyle(e).backgroundColor, rad: getComputedStyle(e).borderRadius }; }) }));
  const png = await p.screenshot(); await sharp(png).webp({ quality: 82, effort: 6 }).toFile(path.join(UT, `side-${u}.webp`)); if (feil.length) console.log('pageerror', u, feil); await ctx.close();
}
server.close();
const st = await storyHtml({ scenario: 'vanlig', nu: new Date('2027-01-29T18:30:00+01:00'), aksent: 'blaa', color_mode: 'lys', font: 'jakarta' }, { dager: 4 });
const r = await renderPng(b, st.html, { ventFit: true }); await b.close();
await sharp(r.png || r.buf || r.bilde || r).resize(720).webp({ quality: 84, effort: 6 }).toFile(path.join(UT, 'story.webp'));
console.log(JSON.stringify(maal, null, 1)); for (const f of fs.readdirSync(UT)) console.log(f, (fs.statSync(path.join(UT, f)).size / 1024).toFixed(0) + ' kB');

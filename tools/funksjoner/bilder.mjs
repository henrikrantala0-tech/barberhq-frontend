// tools/funksjoner/bilder.mjs — bildene på funksjoner.html: den EKTE bookingsiden i tre utseender og den ekte «Ledige timer»-storyen.
//   node tools/funksjoner/bilder.mjs [<mappe>]        standard: site/no/funksjoner-film/
// Bookingsiden rendres lokalt med backendens egne fyll-funksjoner (som tools/render/fixtures/v2-fasit.mjs), storyen med backendens mal
// (tools/render/fixtures/story.mjs). Backend leses bare. Ingenting når prod: alt utenfor localhost avbrytes.
// Innholdet er demobarberen Grand Barber (TESTDATA). Profilbildet er et monogram, ikke et ansikt.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { chromium } from 'playwright'; import sharp from 'sharp';
import { storyHtml, renderPng } from '../render/fixtures/story.mjs';
const REPO = path.resolve(import.meta.dirname, '../..'), UT = path.resolve(process.argv[2] || path.join(REPO, 'site/no/funksjoner-film')); fs.mkdirSync(UT, { recursive: true });
const BACKEND = process.env.BHQ_BACKEND || path.resolve(REPO, '../barberhq-backend/barberhq-backend');
const fyll = createRequire(path.join(BACKEND, 'fyll.cjs'))(path.join(BACKEND, 'fyll.cjs'));
const TJ = [['skinfade', 'Skinfade', 350, 30], ['saksklipp', 'Saksklipp', 399, 30], ['barn', 'BarneKlipp', 300, 30], ['skjegg', 'Skjegg', 150, 15, true]]
  .map(([id, name, price, min, til]) => ({ id: 'svc-' + id, name, price_nok: price, price, minutes: min, min, kind: til ? 'tillegg' : 'hoved', is_addon: !!til, description: null }));
// Profilbildet er et monogram (barberen kan laste opp portrett eller logo). Ikke et ansikt.
const MONOGRAM = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#151515"/><circle cx="100" cy="100" r="82" fill="none" stroke="#e9e6df" stroke-width="3"/><text x="100" y="124" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="70" letter-spacing="-3" fill="#e9e6df">GB</text></svg>';
const HOURS = [1, 2, 3, 4, 5, 6, 0].map(w => ({ weekday: w, is_closed: w === 0, open_time: w ? '10:00:00' : null, close_time: w ? '18:00:00' : null }));
const UTSEENDER = [['gull', 'fraunces', 'gull', 'mork'], ['lys', 'bebas', 'roed', 'lys'], ['blaa', 'jakarta', 'blaa', 'mork']];
const side = ([, font, aksent, mode]) => fyll.fillV2(fs.readFileSync(path.join(BACKEND, 'forside.v2.template.html'), 'utf8'), {
  navn: 'Grand Barber', shop: 'Grand Barber', adresse: 'Storgata 33, 0184 Oslo', lang: 'no', market: 'NO', bio: 'Fades og skjeggtrim', pitch: 'Sitter i sentrum og har klippet siden 2019.',
  instagram: 'grandbarber', tiktok: 'grandbarber', snapchat: 'grandbarber', contactPhone: '91 23 45 23', mode, aksent, customAccent: null, om: '', hours: HOURS, layout: 'v2', font,
  services: TJ.filter(s => !s.is_addon), images: [], heroImage: '/logo.webp' },
{ bookHref: '/book/x', tz: 'Europe/Oslo', paymentMethods: ['vipps', 'cash'], closedWeekdays: [0], horizonDays: 28, preview: false, forhandsvist: false, referral: null, reminderEnabled: false, inter: '/fonts/Inter.woff2', fontBase: '/fonts/' }, TJ)
  .replace(/\{\{REFERRAL_BANNER\}\}/g, '').replace(/__CSP_NONCE__/g, '');
const server = http.createServer((q, r) => { const u = q.url.split('?')[0], n = UTSEENDER.find(x => u === '/' + x[0]);
  if (u === '/logo.webp') { r.writeHead(200, { 'Content-Type': 'image/svg+xml' }); return r.end(MONOGRAM); }
  if (n) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(side(n)); }
  const f = u.startsWith('/fonts/') ? path.join(BACKEND, 'fonts', path.basename(u)) : null;
  if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': 'font/woff2' }); r.end(fs.readFileSync(f)); });
await new Promise(ok => server.listen(0, ok)); const BASE = `http://localhost:${server.address().port}`;
const b = await chromium.launch(); const maal = {};
for (const u of UTSEENDER) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 826 }, deviceScaleFactor: 2.5 }), p = await ctx.newPage(), feil = []; p.on('pageerror', e => feil.push(e.message));
  await p.route(x => !x.href.startsWith(BASE), r => r.abort());
  await p.goto(`${BASE}/${u[0]}`, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  await p.click('#front-services .service[data-id="svc-skinfade"]'); await p.waitForTimeout(700); await p.evaluate(() => scrollTo(0, 0));
  maal[u[0]] = await p.evaluate(() => ({ hoyde: document.documentElement.scrollHeight, knapper: [...document.querySelectorAll('button,a')].filter(e => /dato|tid/i.test(e.textContent) && e.checkVisibility()).map(e => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 40), x: r.x, y: r.y, w: r.width, h: r.height, bg: getComputedStyle(e).backgroundColor, rad: getComputedStyle(e).borderRadius }; }) }));
  const png = await p.screenshot(); await sharp(png).webp({ quality: 82, effort: 6 }).toFile(path.join(UT, `side-${u[0]}.webp`)); if (feil.length) console.log('pageerror', u[0], feil); await ctx.close();
}
server.close();
const st = await storyHtml({ scenario: 'vanlig', nu: new Date('2027-01-29T18:30:00+01:00'), aksent: 'blaa', color_mode: 'mork', font: 'jakarta' }, { dager: 4 });
const r = await renderPng(b, st.html, { ventFit: true }); await b.close();
await sharp(r.png || r.buf || r.bilde || r).resize(720).webp({ quality: 84, effort: 6 }).toFile(path.join(UT, 'story.webp'));
console.log(JSON.stringify(maal, null, 1)); for (const f of fs.readdirSync(UT)) console.log(f, (fs.statSync(path.join(UT, f)).size / 1024).toFixed(0) + ' kB');

// seksjon3-pc-film.mjs — bilderemse av seksjon 3 på PC med vanlig bevegelse, slik en bruker møter den (ingen venting på at
// bildene er lastet): siden åpnes, det scrolles ned med musehjulet, og de tre mobilene fotograferes mens de spiller.
//   node _utkast/hero-varianter/sjekk/seksjon3-pc-film.mjs [bredde=1280] [høyde=800] [sekunder=60] [mellomrom i ms=2000] [forsinkelse på bilder i ms=0]
// For hvert bilde logges tilstanden i hver mobil: om den spiller, hvilket steg, og for bookingmobilen om bildet som skal synes
// er lastet og hvor stor del av skjermen som er ensfarget (tom skjerm). Siste argument forsinker bookingbildene (treg linje).
// Skriver .render-ut/seksjon3/TESTDATA-pc-film-<bredde>.png. Krever vis-lokalt.mjs på port 4810. Prod blokkeres og telles.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(import.meta.dirname, '../../..');
const require = createRequire(path.join(REPO, 'package.json'));
const { chromium } = require('playwright');
const sharp = require('sharp');
const W = +process.argv[2] || 1280, H = +process.argv[3] || 800, SEK = +process.argv[4] || 60, MS = +process.argv[5] || 2000, TREG = +process.argv[6] || 0;
const UT = path.join(REPO, '.render-ut/seksjon3'); fs.mkdirSync(UT, { recursive: true });
let prod = 0; const feil = [];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage(); page.on('pageerror', e => feil.push(e.message));
await page.route('**/*', async r => { const u = r.request().url(); if (u.includes('trybarberhq.com') || u.includes('/api/')) { prod++; return r.abort(); }
  if (TREG && u.includes('/seksjon3/booking/')) await new Promise(ok => setTimeout(ok, TREG)); return r.continue(); });
await page.goto('http://127.0.0.1:4810/_utkast/hero-varianter/?ren=1&inn=0', { waitUntil: 'domcontentloaded' });
await page.mouse.move(W / 2, H / 2);
// Scroll ned som en bruker til mobilene står midt i vinduet.
for (let i = 0; i < 60; i++) { const ferdig = await page.evaluate(() => { const f = document.querySelector('#pKar .ph').getBoundingClientRect(); return f.top + f.height / 2 < innerHeight / 2 + 40; }); if (ferdig) break; await page.mouse.wheel(0, 160); await page.waitForTimeout(60); }
const TILSTAND = () => { const t = window.bhqS3.tilstand(), fig = document.querySelector('.s3-booking'), flate = fig.querySelector('.s3-flate');
  const sider = [...flate.querySelectorAll('.bk-side')], inne = sider.findIndex(s => !s.classList.contains('venter') && !s.classList.contains('forbi')), b = inne >= 0 ? sider[inne].querySelector('img.vis') : null;
  return { spiller: t.filter(s => s.gaar).map(s => s.lysbilde + 1).join(',') || '-', steg: t.map(s => (s.lysbilde + 1) + ':' + s.steg).sort().join(' '),
    booking: { side: inne + 1, bildeLastet: !!(b && b.complete && b.naturalWidth), flate: flate.className.replace('s3-flate bk', '').trim() || '-' },
    aktive: [...document.querySelectorAll('#pKar .p-lys')].map(l => l.classList.contains('spiller') ? 'S' : l.classList.contains('aktiv') ? 'a' : '.').join('') }; };
const rad = page.locator('#pKar'), t0 = Date.now(), ruter = [];
for (let i = 0; i * MS <= SEK * 1000; i++) {
  const vent = t0 + i * MS - Date.now(); if (vent > 0) await page.waitForTimeout(vent);
  const png = await rad.screenshot(), til = await page.evaluate(TILSTAND);
  // Tom skjerm i bookingmobilen: andelen av skjermflaten (under statuslinja) som har nøyaktig samme farge som midtpunktet.
  const boks = await page.evaluate(() => { const k = document.getElementById('pKar').getBoundingClientRect(), f = document.querySelector('.s3-booking').getBoundingClientRect(); return { x: f.left - k.left, y: f.top - k.top, w: f.width, h: f.height }; });
  const ut = { left: Math.round(boks.x + boks.w * .12), top: Math.round(boks.y + boks.h * .12), width: Math.round(boks.w * .76), height: Math.round(boks.h * .76) };
  const { data } = await sharp(png).extract(ut).removeAlpha().raw().toBuffer({ resolveWithObject: true }); const m = (Math.floor(ut.height / 2) * ut.width + Math.floor(ut.width / 2)) * 3; let like = 0;
  for (let p = 0; p < data.length; p += 3) if (Math.abs(data[p] - data[m]) < 4 && Math.abs(data[p + 1] - data[m + 1]) < 4 && Math.abs(data[p + 2] - data[m + 2]) < 4) like++;
  til.booking.ensfarget = Math.round(like / (data.length / 3) * 100) + ' %';
  ruter.push({ t: ((Date.now() - t0) / 1000).toFixed(1), png, til });
  console.log(ruter[ruter.length - 1].t.padStart(5), 's · spiller', til.spiller.padEnd(6), '· steg', til.steg.padEnd(16), '· booking side', til.booking.side, 'lastet', til.booking.bildeLastet ? 'ja ' : 'NEI', 'ensfarget', til.booking.ensfarget.padStart(5), til.booking.flate, '·', til.aktive);
}
await b.close();
const meta = await sharp(ruter[0].png).metadata(), S = Math.min(1, 620 / meta.width), BW = Math.round(meta.width * S), BH = Math.round(meta.height * S), KOL = Math.min(3, ruter.length), RADER = Math.ceil(ruter.length / KOL), LUFT = 10, TEKST = 22;
const lag = [];
for (let i = 0; i < ruter.length; i++) { const x = LUFT + (i % KOL) * (BW + LUFT), y = LUFT + Math.floor(i / KOL) * (BH + TEKST + LUFT);
  lag.push({ input: await sharp(ruter[i].png).resize(BW, BH).png().toBuffer(), left: x, top: y });
  lag.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="${TEKST}"><text x="${BW / 2}" y="16" font-family="Arial" font-size="14" fill="#bbb" text-anchor="middle">${ruter[i].t} s · spiller ${ruter[i].til.spiller}</text></svg>`), left: x, top: y + BH }); }
const fil = path.join(UT, `TESTDATA-pc-film-${W}.png`);
await sharp({ create: { width: LUFT + KOL * (BW + LUFT), height: LUFT + RADER * (BH + TEKST + LUFT), channels: 3, background: '#0a0a0a' } }).composite(lag).png().toFile(fil);
console.log(ruter.length, 'bilder →', fil); console.log('JS-feil:', feil.length ? feil : 'ingen', '· kall mot prod:', prod);
if (feil.length || prod) process.exit(1);

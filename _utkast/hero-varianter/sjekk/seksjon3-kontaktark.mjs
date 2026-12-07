// seksjon3-kontaktark.mjs — kontaktark for seksjon 3 og hvor mye seksjonen veier.
//   node _utkast/hero-varianter/sjekk/seksjon3-kontaktark.mjs      (kjør seksjon3-sjekk.mjs først: den tar bildene)
// Skriver .render-ut/seksjon3/index.html med sluttilstanden for hvert lysbilde på 375 og alle tre på 1280 (bildene fra
// seksjon3-sjekk.mjs, tatt med redusert bevegelse = sluttilstanden), bilderemsene av animasjonene hvis de finnes
// (seksjon3-film.mjs) og klonen ved siden av det ekte dashbordet (seksjon3-klon-sammenlign.mjs). Skriver også ut vekten:
// filene i seksjon3/ (rå og gzip) og markupen i index.html. Leser bare filer; ingen nettleser, ingen nett.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const REPO = path.resolve(import.meta.dirname, '../../..');
const UT = path.join(REPO, '.render-ut/seksjon3'), S3 = path.resolve(import.meta.dirname, '../seksjon3');
const finnes = f => fs.existsSync(path.join(UT, f));
const kb = n => (n / 1024).toFixed(1).replace('.', ',');

// Vekten
const rader = [];
const tekstfil = (navn, buf, naar) => rader.push({ navn, raa: buf.length, gzip: zlib.gzipSync(buf, { level: 9 }).length, naar });
tekstfil('seksjon3/seksjon3.css', fs.readFileSync(path.join(S3, 'seksjon3.css')), 'med siden');
tekstfil('seksjon3/seksjon3.js', fs.readFileSync(path.join(S3, 'seksjon3.js')), 'med siden');
tekstfil('seksjon3/booking-data.js', fs.readFileSync(path.join(S3, 'booking-data.js')), 'med siden');
const side = fs.readFileSync(path.resolve(import.meta.dirname, '../index.html'), 'utf8'), a = side.indexOf('<!-- ===== SEKSJON 3'), b = side.indexOf('</section>', a);
if (a < 0 || b < 0) { console.error('Fant ikke seksjon 3 i index.html'); process.exit(1); }
tekstfil('markupen i index.html', Buffer.from(side.slice(a, b + 10)), 'med siden');
tekstfil('seksjon3/dashklon.js (klonen)', fs.readFileSync(path.join(S3, 'dashklon.js')), 'når seksjonen nærmer seg');
const bilder = fs.readdirSync(path.join(S3, 'booking')).filter(f => f.endsWith('.webp'));
const bildeSum = bilder.reduce((s, f) => s + fs.statSync(path.join(S3, 'booking', f)).size, 0);
rader.push({ navn: `seksjon3/booking/ (${bilder.length} WebP)`, raa: bildeSum, gzip: bildeSum, naar: 'når seksjonen nærmer seg' });
const sum = (felt, f = () => true) => rader.filter(f).reduce((s, r) => s + r[felt], 0);
const straks = r => r.naar === 'med siden';
console.log('VEKT (rå / gzip):'); for (const r of rader) console.log('  ' + r.navn.padEnd(34), (kb(r.raa) + ' KB').padStart(10), (kb(r.gzip) + ' KB').padStart(10), ' ', r.naar);
console.log('  ' + 'med siden'.padEnd(34), (kb(sum('raa', straks)) + ' KB').padStart(10), (kb(sum('gzip', straks)) + ' KB').padStart(10));
console.log('  ' + 'når seksjonen nærmer seg'.padEnd(34), (kb(sum('raa', r => !straks(r))) + ' KB').padStart(10), (kb(sum('gzip', r => !straks(r))) + ' KB').padStart(10));
console.log('  ' + 'til sammen'.padEnd(34), (kb(sum('raa')) + ' KB').padStart(10), (kb(sum('gzip')) + ' KB').padStart(10));

// Kontaktarket
const maal = finnes('seksjon3-sjekk.json') ? JSON.parse(fs.readFileSync(path.join(UT, 'seksjon3-sjekk.json'), 'utf8')) : null;
const hoyde = w => maal && maal.chromium && maal.chromium[w] ? maal.chromium[w].seksjonH + ' px' : '?';
const bilde = (fil, tekst, bredde) => finnes(fil) ? `<figure><img src="${fil}" alt="" style="width:${bredde}px"><figcaption>${tekst}</figcaption></figure>` : `<figure><p class="mangler">Mangler: ${fil}</p><figcaption>${tekst}</figcaption></figure>`;
const html = `<!DOCTYPE html><html lang="no"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Seksjon 3 «Produktet» — kontaktark (TESTDATA)</title>
<style>body{margin:0;padding:28px;background:#18181b;color:#e8e8ea;font:15px/1.5 system-ui,sans-serif}h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:36px 0 12px;color:#fff}
p{margin:0 0 8px;color:#a3a3aa;max-width:90ch}.rad{display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start}figure{margin:0}img{display:block;max-width:100%;height:auto;border:1px solid #2c2c31;border-radius:6px}
figcaption{margin-top:6px;font-size:13px;color:#a3a3aa}.mangler{padding:40px;border:1px dashed #555;color:#f88}table{border-collapse:collapse;font-size:13.5px}td,th{padding:4px 14px 4px 0;text-align:left;border-bottom:1px solid #2c2c31}td.t,th.t{text-align:right}</style></head><body>
<h1>Seksjon 3 «Produktet» — kontaktark</h1>
<p>TESTDATA: Grand Barber, kunden Marcus, Skinfade mandag 28. september 2026 kl. 11:00. Bildene viser sluttilstanden i hver animasjon (det som står stille ved redusert bevegelse). Høyde på seksjonen: 320 px: ${hoyde(320)} · 375 px: ${hoyde(375)} · 1280 px: ${hoyde(1280)}.</p>
<h2>375 × 812 — sluttilstanden for hvert lysbilde</h2>
<div class="rad">${bilde('TESTDATA-s3-375-lysbilde1.png', '1 · Booking: «Timen er bekreftet» (kanten av lysbilde 2 til høyre)', 375)}${bilde('TESTDATA-s3-375-lysbilde2.png', '2 · Oversikt: kl. 18:30, mandagsstolpen på toppen, 33 kunder og 11 999 kr', 375)}${bilde('TESTDATA-s3-375-lysbilde3.png', '3 · Påminnelse: rebooking-SMS-en til Jonas (påminnelsen til Marcus kommer først)', 375)}</div>
<h2>1280 × 800 — alle tre side om side</h2>
<div class="rad">${bilde('TESTDATA-s3-1280.png', 'Sluttilstanden i alle tre', 1280)}</div>
<h2>Bevegelsen, bilde for bilde (ett bilde per sekund, 375 px)</h2>
<div class="rad">${[1, 2, 3].map(n => bilde(`TESTDATA-film-lysbilde${n}.png`, `Lysbilde ${n}`, 1400)).join('')}</div>
<h2>Klonen mot det ekte dashbordet (390 × 772, samme testdata)</h2>
<div class="rad">${bilde('TESTDATA-ekte-dashbord-kalender.png', 'Ekte dashbord: kalenderen kl. 08:15', 300)}${bilde('TESTDATA-klon-kalender.png', 'Klonen', 300)}${bilde('TESTDATA-ekte-dashbord-oversikt.png', 'Ekte dashbord: Oversikt kl. 18:30', 300)}${bilde('TESTDATA-klon-oversikt.png', 'Klonen', 300)}${bilde('TESTDATA-klon-oversikt-avvik.png', 'Avvik merket rødt (gløden på dagens stolpe beveger seg)', 300)}</div>
<h2>Vekt</h2>
<table><tr><th>Fil</th><th class="t">Rå</th><th class="t">Gzip</th><th>Lastes</th></tr>${rader.map(r => `<tr><td>${r.navn}</td><td class="t">${kb(r.raa)} KB</td><td class="t">${kb(r.gzip)} KB</td><td>${r.naar}</td></tr>`).join('')}
<tr><th>Til sammen</th><th class="t">${kb(sum('raa'))} KB</th><th class="t">${kb(sum('gzip'))} KB</th><th></th></tr></table>
</body></html>`;
fs.mkdirSync(UT, { recursive: true }); fs.writeFileSync(path.join(UT, 'index.html'), html);
console.log('høyde på seksjonen: 320:', hoyde(320), '· 375:', hoyde(375), '· 1280:', hoyde(1280));
console.log('kontaktark →', path.join(UT, 'index.html'));

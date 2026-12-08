// seksjon5-bilde.mjs — bildet i forsidens avslutning (#slutt, «Lag bookingsiden din i dag.»): to WebP-størrelser (1000 og 640 px
// brede) av originalen i kilde/barber-original.jpg.
//   node tools/forside/seksjon5-bilde.mjs            skriver barber-1000.webp og barber-640.webp i site/no/forside/avslutning/
//   node tools/forside/seksjon5-bilde.mjs <mappe>    skriver de to til <mappe> i stedet (for å sammenligne med det som ligger i site/)
// Originalen er byte for byte bildet som lå inline (base64) i den gamle forsidens avslutning (.final-cta .cta-bg i site/no/index.html,
// siste gang i 96cfb47). Den gamle forsiden er borte, så originalen ligger nå her. Opphavet er ikke dokumentert (PLAN.md, Utsatt);
// skriptet skriver ut det fila selv forteller (JFIF/EXIF/XMP/ICC/kommentarer og lesbar tekst i hodet).
// (Flyttet hit fra _utkast/hero-varianter/sjekk/ 08.12.2026; der leste det bildet fra den gamle forsiden.)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const REPO = path.resolve(import.meta.dirname, '../..');
const require = createRequire(path.join(REPO, 'package.json'));
const sharp = require('sharp');
const UT = path.resolve(process.argv[2] || path.join(REPO, 'site/no/forside/avslutning')); fs.mkdirSync(UT, { recursive: true });
const buf = fs.readFileSync(path.join(import.meta.dirname, 'kilde/barber-original.jpg'));
if (buf[0] !== 0xff || buf[1] !== 0xd8) { console.error('Ikke en JPEG (signatur ' + buf.subarray(0, 2).toString('hex') + ')'); process.exit(1); }
const m = await sharp(buf).metadata();
console.log('original:', m.width + '×' + m.height, m.format, (buf.length / 1024).toFixed(1) + ' KB', '· tetthet', m.density, '· fargerom', m.space, '· progressiv', m.isProgressive);
console.log('metadata i fila: EXIF', m.exif ? m.exif.length + ' byte' : 'nei', '· ICC', m.icc ? m.icc.length + ' byte' : 'nei', '· XMP', m.xmp ? m.xmp.length + ' byte' : 'nei', '· IPTC', m.iptc ? m.iptc.length + ' byte' : 'nei');
// JPEG-segmentene før bildedataene (APPn og COM): hva slags hode fila har.
const seg = []; let i = 2;
while (i + 4 < buf.length && buf[i] === 0xff && buf[i + 1] !== 0xda) { const mark = buf[i + 1], len = buf.readUInt16BE(i + 2);
  const navn = mark >= 0xe0 && mark <= 0xef ? 'APP' + (mark - 0xe0) : mark === 0xfe ? 'COM' : mark.toString(16);
  if (navn.startsWith('APP') || navn === 'COM') seg.push(navn + ' (' + len + ' byte): ' + buf.subarray(i + 4, i + 4 + Math.min(len - 2, 60)).toString('latin1').replace(/[^\x20-\x7e]+/g, ' ').trim());
  i += 2 + len; }
console.log('segmenter:', seg.length ? seg.join(' | ') : 'ingen APP/COM');
const tekst = (buf.subarray(0, i).toString('latin1').match(/[\x20-\x7e]{6,}/g) || []).filter(s => /[A-Za-z]{4}/.test(s));
console.log('lesbar tekst i hodet:', tekst.length ? tekst.join(' | ') : 'ingen');
for (const w of [1000, 640]) {
  const fil = path.join(UT, 'barber-' + w + '.webp');
  await sharp(buf).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78, effort: 6 }).toFile(fil);
  const ut = fs.readFileSync(fil), mm = await sharp(ut).metadata();
  if (ut.subarray(0, 4).toString('latin1') !== 'RIFF' || ut.subarray(8, 12).toString('latin1') !== 'WEBP') { console.error('Ugyldig WebP:', fil); process.exit(1); }
  console.log(path.basename(fil) + ':', mm.width + '×' + mm.height, (ut.length / 1024).toFixed(1) + ' KB');
}
console.log('skrevet til', UT);

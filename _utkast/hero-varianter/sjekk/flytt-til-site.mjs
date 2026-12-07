// flytt-til-site.mjs — ENGANGSSKRIPT (08.12.2026): kopierer forsidens filer fra utkastet til site/no/forside/, med vanlige filnavn
// (uten «TESTDATA»). Kopierer bare; ingenting i utkastet endres eller slettes. Innholdet i de kopierte .js-filene (stier, filnavn)
// rettes for hånd etterpå — se docs/forside.md. index.html kopieres ikke her.
//   node _utkast/hero-varianter/sjekk/flytt-til-site.mjs
// Bare det siden som går live bruker, er med: de tre hero-skjermene (bookingsiden med Skinfade valgt, kalenderen og Oversikt
// med Marcus inne), åtte bookingbilder til seksjon 3, dashbordklonen, avslutningsbildet i to størrelser og mobilbakgrunnen.
import fs from 'node:fs';
import path from 'node:path';
const REPO = path.resolve(import.meta.dirname, '../../..'), FRA = path.join(REPO, '_utkast/hero-varianter'), TIL = path.join(REPO, 'site/no/forside');
const KART = [
  ['telefon/ramme/iphone.css', 'telefon/ramme/iphone.css'], ['telefon/telefon.css', 'telefon/telefon.css'], ['telefon/telefon.js', 'telefon/telefon.js'],
  ['telefon/skjermer/historie/TESTDATA-booking-valgt.webp', 'telefon/skjermer/booking.webp'],
  ['telefon/skjermer/historie/TESTDATA-kalender-etter.webp', 'telefon/skjermer/kalender.webp'],
  ['telefon/skjermer/historie/TESTDATA-oversikt-etter.webp', 'telefon/skjermer/oversikt.webp'],
  ['seksjon3/seksjon3.css', 'seksjon3/seksjon3.css'], ['seksjon3/seksjon3.js', 'seksjon3/seksjon3.js'], ['seksjon3/booking-data.js', 'seksjon3/booking-data.js'], ['seksjon3/dashklon.js', 'seksjon3/dashklon.js'],
  ...['1-forside', '2-valgt', '3-dato', '4-dag', '5-tid', '6-skjema', '7-utfylt', '8-kvittering'].map(n => [`seksjon3/booking/TESTDATA-booking-${n}.webp`, `seksjon3/booking/booking-${n}.webp`]),
  ['avslutning/avslutning.css', 'avslutning/avslutning.css'], ['avslutning/avslutning.js', 'avslutning/avslutning.js'], ['avslutning/barber-1000.webp', 'avslutning/barber-1000.webp'], ['avslutning/barber-640.webp', 'avslutning/barber-640.webp'],
  ['bakgrunn/hero-r3-5-paneler-mobil-1170x2532.svg', 'bakgrunn/paneler-mobil.svg'],      // motivlaget under 700 px
  ['bakgrunn/hero-r3-5-paneler-desktop-2560x1440.svg', 'bakgrunn/paneler-desktop.svg'],  // motivlaget 700–767 px
];
let sum = 0;
for (const [fra, til] of KART) {
  const kilde = path.join(FRA, fra), maal = path.join(TIL, til); if (!fs.existsSync(kilde)) { console.error('MANGLER', fra); process.exit(1); }
  if (fs.existsSync(maal)) { console.log('finnes fra før, hoppes over:', til); continue; }   // overskriver aldri (filene kan være rettet for hånd)
  fs.mkdirSync(path.dirname(maal), { recursive: true }); fs.copyFileSync(kilde, maal);
  const b = fs.readFileSync(maal); sum += b.length;
  if (til.endsWith('.webp') && !(b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP')) { console.error('Ugyldig WebP:', til); process.exit(1); }
  console.log((b.length / 1024).toFixed(1).padStart(7) + ' KB  ' + til);
}
console.log('kopiert', (sum / 1024).toFixed(0), 'KB til', TIL);

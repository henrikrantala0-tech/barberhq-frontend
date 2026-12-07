// tools/render/forside-klon.mjs — forsiden viser produktet to steder i seksjon 3, og begge er laget AV produktet. Vakta feiler
// når produktet har endret seg uten at forsiden har fulgt etter (ny 08.12.2026).
//   1. Dashbordklonen i lysbilde 2 (site/no/forside/seksjon3/dashklon.js) bygges på nytt av site/no/dashboard.html og skal bli
//      tegn for tegn lik fila som ligger der (tools/forside/dashklon.mjs --sjekk).
//   2. Bookingbildene i lysbilde 1 (site/no/forside/seksjon3/booking/) tas på nytt av den ekte v2-bookingsiden — rendret lokalt
//      med backendens egne fyll-funksjoner, som tools/render/fixtures/v2-fasit.mjs — og skal være like bildene som ligger der,
//      piksel for piksel, sammen med målene og tekstene i booking-data.js (tools/forside/booking-bilder.mjs --sjekk).
// Ingenting skrives. Rød = kjør generatoren uten --sjekk, se over lysbildet på forsiden, og commit de nye filene.
// Erstatter den gamle forside-klon.mjs (tekstene i dashbordklonene på den gamle forsiden) og booking-tilstander.mjs (bookingklonen
// i den gamle produktvisningen mot den ekte siden) — begge ligger i tools/render/utgatt/.
// Ikke dekket: de tre skjermbildene i heroen (site/no/forside/telefon/skjermer/). De er laget med
// _utkast/hero-varianter/sjekk/hero-historie-skjermer.mjs og må tas på nytt for hånd når bookingsiden eller dashbordet endres.
//   node tools/render/forside-klon.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';

const REPO = path.resolve(import.meta.dirname, '../..');
const kjor = fil => new Promise(ok => { const p = spawn(process.execPath, [path.join(REPO, 'tools/forside', fil), '--sjekk'], { cwd: REPO, stdio: ['ignore', 'pipe', 'pipe'] }); let ut = '';
  p.stdout.on('data', d => ut += d); p.stderr.on('data', d => ut += d); p.on('close', kode => ok({ fil, kode, ut })); });
let rode = 0;
for (const fil of ['dashklon.mjs', 'booking-bilder.mjs']) { const r = await kjor(fil);
  console.log((r.kode === 0 ? '✓ ' : '✗ ') + fil + ' --sjekk'); console.log(r.ut.trim().split('\n').slice(-12).map(l => '    ' + l).join('\n')); if (r.kode !== 0) rode++; }
console.log(rode ? `\nFORSIDE-KLON: ${rode} avvik — forsiden viser ikke lenger det produktet viser.` : '\nFORSIDE-KLON: dashbordklonen og bookingbildene er like produktet ✓');
process.exit(rode ? 1 : 0);

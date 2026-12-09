// tools/render/v1-vakt.mjs — v1 av «Din side» er fjernet (08.12.2026; backend bekreftet 31 av 31 barbere på sidemal v2).
// Statisk vakt (ingen nettleser): feiler hvis v1-flaten, v1-greina eller de døde v1-filene kommer tilbake i site/.
//   • filer som ikke skal finnes: site/no/palett.js, site/no/preview-tjenester.html
//   • mønstre i site/no/*.html|js|css: v1-greina (sm-v1, .v1-kun, erV2()), v1-markupen (#pvScreen, #sideAccs, #accProfil,
//     #accBilder, #accDesign, #paletteGrid, #layoutGrid, #bilderMount, #slotPopup, #fokusBar, #dinsideLive, #saveProfil,
//     #saveDesign), sjekklista (#sjekkPill, renderSjekkliste, hentSjekklisteData) og v1-lastingen (loadDesign, loadBilder,
//     refreshSlots, oppdaterPreview, GET /api/dashboard/preview?…).
//   node tools/render/v1-vakt.mjs
import fs from 'node:fs'; import path from 'node:path';
const SITE = path.resolve(import.meta.dirname, '../../site');
const BORTE = ['no/palett.js', 'no/preview-tjenester.html'];
const MONSTRE = [
  [/\bsm-v1\b/, 'body.sm-v1 (v1-greina)'], [/\bv1-kun\b/, '.v1-kun'], [/\berV2\s*\(/, 'erV2()'],
  [/id=["'](pvScreen|sideAccs|accProfil|accBilder|accDesign|paletteGrid|layoutGrid|bilderMount|slotPopup|fokusBar|dinsideLive|saveProfil|saveDesign|sjekkPill)["']/, 'v1-markup'],
  [/\b(renderSjekkliste|hentSjekklisteData|oppdaterSjekkliste|loadDesign|loadBilder|refreshSlots|oppdaterPreview|renderDinsideCta)\s*\(/, 'v1-funksjon'],
  [/\/api\/dashboard\/preview\?/, 'GET /api/dashboard/preview?… (v1-forhåndsvisningen)'],
];
const feil = [];
for (const f of BORTE) if (fs.existsSync(path.join(SITE, f))) feil.push(`site/${f} finnes igjen`);
const filer = fs.readdirSync(path.join(SITE, 'no')).filter(f => /\.(html|js|css)$/.test(f));
for (const f of filer) {
  const linjer = fs.readFileSync(path.join(SITE, 'no', f), 'utf8').split('\n');
  linjer.forEach((l, i) => { for (const [re, hva] of MONSTRE) if (re.test(l)) feil.push(`site/no/${f}:${i + 1} ${hva}: ${l.trim().slice(0, 120)}`); });
}
console.log(`${filer.length} filer i site/no sjekket`);
if (feil.length) { console.log('FEIL — v1 er tilbake:\n  ' + feil.join('\n  ')); process.exit(1); }
console.log('ok — ingen v1-rester');

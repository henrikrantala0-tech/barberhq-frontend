// Legger bakgrunnen «Hjørne» (F4) inline i index.html: node _utkast/hero-varianter/sjekk/legg-inn-bakgrunn.mjs
// SVG-fila i bakgrunn/ kopieres inn UENDRET mellom markørene HJORNE-DESKTOP-START/SLUTT, rett i laget .hjorne.
// Inline fordi panelene (panel-1 … panel-4) skal kunne animeres senere. Kjør på nytt når fila i bakgrunn/ byttes.
// Bare desktopfila: «Hjørne» vises fra 1000 px. Under 768 px brukes linjebakgrunnen «Paneler» (motivlaget); 768–999 px har ingen bakgrunn.
import fs from 'node:fs';
import path from 'node:path';
const ROT = path.resolve(import.meta.dirname, '..');
const FIL = 'bakgrunn/hero-r9-hjorne-F4-desktop-2560x1440.svg';
const A = '<!-- HJORNE-DESKTOP-START -->', B = '<!-- HJORNE-DESKTOP-SLUTT -->';
const sti = path.join(ROT, 'index.html');
let html = fs.readFileSync(sti, 'utf8');
const stopp = m => { console.error('AVBRYTER: ' + m); process.exit(1); };
const svg = fs.readFileSync(path.join(ROT, FIL), 'utf8').trim();
if (!svg.startsWith('<svg') || !svg.endsWith('</svg>')) stopp(FIL + ' er ikke en ren <svg>');
for (const id of ['panel-1', 'panel-2', 'panel-3', 'panel-4']) if (svg.split(`id="${id}"`).length !== 2) stopp(`${FIL}: ventet nøyaktig én id="${id}"`);
if (/<script/i.test(svg)) stopp(FIL + ' inneholder <script>');
if (html.split(A).length !== 2 || html.split(B).length !== 2) stopp('fant ikke nøyaktig ett par markører i index.html');
const i = html.indexOf(A) + A.length, j = html.indexOf(B);
if (j < i) stopp('markørene står i feil rekkefølge');
html = html.slice(0, i) + '\n' + svg + '\n' + html.slice(j);
fs.writeFileSync(sti, html);
console.log('lagt inn:', FIL, svg.length, 'tegn →', sti);

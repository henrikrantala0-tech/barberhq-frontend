// Setter sammen site/no/funksjoner.html av side.html (malen) og meny, footer og menyskript fra dagens side (main), uendret.
//   node sett-sammen.mjs
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const REPO = path.resolve(import.meta.dirname, '../../..');
const gml = execSync('git show main:site/no/funksjoner.html', { cwd: REPO, encoding: 'utf8', maxBuffer: 64e6 }).replace(/\r\n/g, '\n');
const mal = fs.readFileSync(path.join(import.meta.dirname, '../side.html'), 'utf8').replace(/\r\n/g, '\n');
const mellom = (fra, til, med = true) => { const i = gml.indexOf(fra); if (i < 0) throw new Error('fant ikke ' + fra.slice(0, 50)); const j = gml.indexOf(til, i); if (j < 0) throw new Error('fant ikke slutt ' + til.slice(0, 50)); return gml.slice(i, med ? j + til.length : j); };
const NAVCSS = [mellom('.nav{position:sticky', '\n.btn{', false), mellom('.foot{border-top', '\n@media', false),
  '@media(max-width:760px){\n  .nav-links{display:none}.nav-burger{display:flex}\n  .nav-wrap{padding:0 16px}.nav .logo img{height:19px}\n  .foot-top{gap:28px;padding-bottom:28px}\n  .foot-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:26px 24px;padding-top:32px}\n  .foot-wrap{padding:44px 24px 28px}\n}'].join('\n')
  .replace(/,\.btn-fill:focus-visible/g, '').replace(/\n\.btn-[^\n]*/g, '');
const NAVJS = gml.slice(gml.lastIndexOf('<script>\n/* «Mitt dashbord»'), gml.indexOf('</body>')).trim();
const burger = `<script>
var nav=document.getElementById('nav'), burger=document.getElementById('nav-burger');
function menyApen(paa){ nav.classList.toggle('open',paa); burger.setAttribute('aria-expanded',String(nav.classList.contains('open'))); }
burger.setAttribute('aria-expanded','false'); burger.setAttribute('aria-controls','nav-panel');
burger.addEventListener('click',function(){ menyApen(); });
document.querySelectorAll('#nav-panel a').forEach(function(a){ a.addEventListener('click',function(){ menyApen(false); }); });
document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&nav.classList.contains('open')){ menyApen(false); burger.focus(); } });
function navLinje(){ nav.classList.toggle('scrolled',window.scrollY>10); } navLinje();
window.addEventListener('scroll',navLinje,{passive:true});
</script>
`;
const deler = { BESKRIVELSE: 'Se hva BarberHQ gjør for deg: egen bookingside, kalender, nøkkeltall og SMS-påminnelser, og verktøyene som får kundene tilbake.',
  NAVCSS, NAV: mellom('<nav class="nav" id="nav">', '\n</nav>'), FOOTER: mellom('<footer class="foot">', '</footer>'), NAVJS: burger + NAVJS };
const ut = mal.replace(/\{\{(\w+)\}\}/g, (_, n) => { if (!(n in deler)) throw new Error('ukjent ' + n); return deler[n]; });
fs.writeFileSync(path.join(REPO, 'site/no/funksjoner.html'), ut); console.log('skrev', ut.length, 'tegn');

// Hero B, bare som utkast: sidene ligger flatt som en vei innover i bildet, og overskriften står nederst. Resten av filmen er den samme.
const bytt = (t, par) => par.reduce((t, [a, b]) => { if (t.split(a).length !== 2) throw new Error('hero B: ikke nøyaktig ett treff på ' + a.slice(0, 70)); return t.replace(a, () => b); }, t);
const js = bytt(fs.readFileSync(path.join(REPO, 'site/no/funksjoner-film/film.js'), 'utf8').replace(/\r\n/g, '\n'), [
  ["{ hero: 'topp', side: 'topp'", "{ hero: 'bunn', side: 'topp'"], ["{ hero: 'midt', side: 'midt'", "{ hero: 'bunn', side: 'midt'"],
  ["var hy = B ? H * .60 : under('hero') + ph * .47,", "var hy = B ? H * .50 : NAV + (H - NAV) * .34,"],
  ["[[0, 0, 0], [-pw * .64, -34, -260], [pw * .72, 44, -300]] : [[0, 0, 0], [-W * .47, 50, -190], [W * .50, 74, -230]];", "[[pw * .06, 10, 60], [pw * 1.04, -150, -40], [pw * 2.0, -300, -160]] : [[W * .04, 0, 90], [W * .78, -170, -20], [-W * .76, 170, 40]];"],
  ["var hs = [{ rx: B ? 8 : 30, ry: B ? -22 : 0, rz: B ? 3 : -9 }, { rx: B ? 8 : 30, ry: B ? -22 : 0, rz: B ? 3 : -9 }, { rx: B ? 8 : 30, ry: B ? -22 : 0, rz: B ? 3 : -9 }];", "var hs = [0, 0, 0].map(function () { return { rx: 50, ry: 0, rz: -26 }; });"] ]);
fs.writeFileSync(path.join(REPO, '_utkast/ny-funksjoner/film-b.js'), js);
// Kopiene som åpnes fra disk har ikke menyens sesjonssjekk: den ringer API-et i prod uansett hvor siden åpnes
const disk = bytt(ut, [[NAVJS, '']]), hode = ['<meta charset="UTF-8">', '<meta charset="UTF-8"><base href="../../site/no/"><meta name="robots" content="noindex">'];
fs.writeFileSync(path.join(REPO, '_utkast/ny-funksjoner/vis.html'), bytt(disk, [hode]));
fs.writeFileSync(path.join(REPO, '_utkast/ny-funksjoner/hero-b.html'), bytt(disk, [['<meta charset="UTF-8">', '<meta charset="UTF-8"><base href="../../site/no/"><meta name="robots" content="noindex">'], ['funksjoner-film/film.js"', '../../_utkast/ny-funksjoner/film-b.js"'],
  ['<h1><span class="l"><span>Fra ny booking</span></span> <span class="l"><span>til fast kunde.</span></span></h1>', '<h1><span class="l"><span>Alt mellom</span></span> <span class="l"><span>klippene.</span></span></h1>'], ['<p>Følg én time gjennom BarberHQ.</p>', '<p>Booking, kalender, tall og SMS. Følg én time gjennom BarberHQ.</p>']])); console.log('skrev hero B');

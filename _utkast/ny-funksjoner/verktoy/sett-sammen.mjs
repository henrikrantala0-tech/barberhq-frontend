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

// Kopien som åpnes fra disk har ikke menyens sesjonssjekk: den ringer API-et i prod uansett hvor siden åpnes
const bytt = (t, par) => par.reduce((t, [a, b]) => { if (t.split(a).length !== 2) throw new Error('ikke nøyaktig ett treff på ' + a.slice(0, 70)); return t.replace(a, () => b); }, t);
const disk = bytt(ut, [[NAVJS, ''], ['<meta charset="UTF-8">', '<meta charset="UTF-8"><base href="../../site/no/"><meta name="robots" content="noindex">']]);
fs.writeFileSync(path.join(REPO, '_utkast/ny-funksjoner/vis.html'), disk); console.log('skrev vis.html');
// Kort B, bare som utkast: samme side med en annen avslutning (kort-b.html har stilene og kortene)
const b = path.join(REPO, '_utkast/ny-funksjoner/kort-b.html');
if (fs.existsSync(b)) { const t = fs.readFileSync(b, 'utf8').replace(/\r\n/g, '\n'), i = disk.indexOf('<!--KORT-->'), j = disk.indexOf('<!--/KORT-->'), [stil, kort] = t.split('<!--KORT-->');
  fs.writeFileSync(path.join(REPO, '_utkast/ny-funksjoner/vis-b.html'), bytt(disk.slice(0, i) + '<!--KORT-->' + kort + disk.slice(j), [['</head>', stil + '</head>']])); console.log('skrev vis-b.html'); }

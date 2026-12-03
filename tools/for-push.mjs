// tools/for-push.mjs — vaktene som MÅ være grønne før push (Henrik 03.12.2026). Rødt = ingen push.
//
//   node tools/for-push.mjs                 # vaktene for det som pushes (origin/main..HEAD)
//   node tools/for-push.mjs --med a,b       # + disse vaktene (navn i tools/render/, uten .mjs)
//   node tools/for-push.mjs --vis           # bare list hvilke vakter som ville kjørt, og hvorfor
//
// Hvorfor: 03.12.2026 gikk e08d3a6 (Din side-baren) ut uten at bunn-nav.mjs ble kjørt — den ble rød (96 px tom luft over
// bunnmenyen på publisert Din side) og lå i prod til neste økt. Vaktene som går PÅ TVERS av fanene kjøres derfor alltid, og
// i tillegg vaktene for det som er endret.
//
// Kjøres mot NØYAKTIG det som pushes: et midlertidig git-arbeidstre av HEAD ved siden av repoet (../barberhq-frontend-for-push,
// samme nivå, så fixturenes relative sti til barberhq-backend stemmer), med node_modules som junction. Ucommittede filer
// (f.eks. prototyper) er derfor ikke med. Arbeidstreet fjernes etterpå.
//
// Valg av vakter:
//   ALLTID      css-syntaks, bunn-nav, lukk-x, nav-prikk, mobil-gjennomgang (+ check-nav når en markedsside er endret)
//   FILER       site/no/dinside-v2.* → Din side-vaktene · funksjoner.html / index.html → sine · en endret vakt kjører seg selv ·
//               en endret fixture → alle vaktene som importerer den
//   DASHBORD    endrede linjer i site/no/dashboard.html leses: ord som story/hqDel, plakat, apiFetch, Konto/abonnement/sms,
//               Oversikt, kalender, Vekst, Tjenester/arbeidstid, Din side → vaktene for den fanen
// KJENT_ROD: vakter som var røde FØR (står i PLAN.md ## Utsatt) tas ikke med automatisk — de ville sperret hver push uten at
// endringen har skyld. Rettes de, flyttes de inn i tabellen.
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';

const REPO = path.resolve(import.meta.dirname, '..');
const git = (c, cwd = REPO) => execSync('git ' + c, { cwd, encoding: 'utf8', maxBuffer: 64e6 });
const arg = process.argv.slice(2);
const MED = (arg.find((a, i) => arg[i - 1] === '--med') || '').split(',').filter(Boolean);
const BARE_VIS = arg.includes('--vis');

const ALLTID = ['css-syntaks', 'bunn-nav', 'lukk-x', 'nav-prikk', 'mobil-gjennomgang'];
const KJENT_ROD = ['konto-innstillinger', 'konto-vekst', 'billing-omlasting'];
const DIN_SIDE = ['dinside-v2', 'dinside-v2-autolagring', 'dinside-topp', 'dinside-storrelse', 'bildeopplasting'];
const FILREGLER = [
  [/^site\/no\/dinside-v2\.(js|css)$/, DIN_SIDE],
  [/^site\/no\/funksjoner\.html$/, ['funksjoner-v2', 'funksjoner-ks']],
  [/^site\/no\/index\.html$/, ['forside-klon', 'produktvisning']],
  [/^site\/no\/ikoner\.svg$/, ['ikon-piler']],
];
const DASHBORDREGLER = [
  [/story|hqDel|ledige-timer/i, ['story-stress', 'lag-story', 'story-fullt']],
  [/plakat|hqDel/i, ['plakat-editor']],
  [/apiFetch|tidsavbrudd/i, ['tidsavbrudd', 'komma-og-feilstater']],
  [/konto|abonnement|billing|sms-?pakke|kontoTilstand/i, ['konto-mobil', 'konto-prismodell', 'sms-pakker']],
  [/oversikt|ovs-|idag|kom-boks|siste-?book|forsteBooking/i, ['oversikt-redesign', 'siste-bookinger', 'kom-dagskille', 'idag-topp', 'forste-booking', 'oversikt-kort']],
  [/kalender|calOverlay|cal-|dagstrip|komIkke|kom-ikke/i, ['kalender-ytelse', 'kalender-dagstripe', 'kalender-tz-dst', 'kom-ikke']],
  [/vekst|stolpe|winback|verving|lojalitet|loyal/i, ['vekst-liste', 'stolper-felles', 'skjold', 'lojalitetsprogram']],
  [/enkeltdager|edArk|arbeidstid|tjenest|services/i, ['enkeltdager', 'tjenester-liste']],
  [/dinside|din side|#design\b/i, DIN_SIDE],
  [/\bheader\b|topband|shopnavn/i, ['header-lenke']],   // \b: «headers» i apiFetch skal ikke telle
];

// ── Hva pushes? ──
const base = 'origin/main';
const commits = git(`log --oneline ${base}..HEAD`).trim();
const filer = git(`diff --name-only ${base}..HEAD`).split('\n').filter(Boolean);
const valgt = new Map();   // vakt → grunn
const legg = (v, grunn) => { if (KJENT_ROD.includes(v) && !MED.includes(v)) return; if (!valgt.has(v)) valgt.set(v, grunn); };
ALLTID.forEach(v => legg(v, 'alltid (på tvers av fanene)'));
if (filer.some(f => /^site\/no\/(?!dashboard)[^/]+\.html$/.test(f))) legg('check-nav', 'markedsside endret');
for (const f of filer) {
  for (const [re, vakter] of FILREGLER) if (re.test(f)) vakter.forEach(v => legg(v, f));
  const m = f.match(/^tools\/render\/([^/]+)\.mjs$/); if (m && m[1] !== 'prod-verifisering') legg(m[1], 'vakta er endret');
  const fx = f.match(/^tools\/render\/fixtures\/([^/]+)\.mjs$/);
  if (fx) for (const v of fs.readdirSync(path.join(REPO, 'tools/render')).filter(x => x.endsWith('.mjs'))) {
    const s = fs.readFileSync(path.join(REPO, 'tools/render', v), 'utf8');
    if (s.includes(`./fixtures/${fx[1]}.mjs`) && v !== 'prod-verifisering.mjs') legg(v.replace(/\.mjs$/, ''), `bruker fixtures/${fx[1]}.mjs`);
  }
}
if (filer.includes('site/no/dashboard.html')) {
  const endret = git(`diff -U0 ${base}..HEAD -- site/no/dashboard.html`).split('\n').filter(l => /^[+-](?![+-])/.test(l)).join('\n');
  for (const [re, vakter] of DASHBORDREGLER) if (re.test(endret)) vakter.forEach(v => legg(v, `dashboard.html: ${re.source.split('|')[0]}`));
}
MED.forEach(v => legg(v, '--med'));
for (const v of valgt.keys()) if (v !== 'check-nav' && !fs.existsSync(path.join(REPO, 'tools/render', v + '.mjs'))) { console.log(`FEIL: vakta ${v} finnes ikke`); process.exit(1); }

console.log(`Push: ${commits ? commits.split('\n').length + ' commit(s)' : 'ingen commits'} · ${filer.length} filer endret mot ${base}`);
console.log(commits.split('\n').map(l => '  ' + l).join('\n'));
console.log(`\nVakter (${valgt.size}):`); for (const [v, g] of valgt) console.log(`  ${v.padEnd(26)} ${g}`);
if (BARE_VIS) process.exit(0);
if (!commits) { console.log('\nIngenting å pushe.'); process.exit(0); }

// ── Arbeidstre av HEAD ──
const WT = path.resolve(REPO, '../barberhq-frontend-for-push');
const rydd = () => {   // stille: før start finnes det som regel ikke noe arbeidstre å fjerne
  try { if (fs.existsSync(path.join(WT, 'node_modules'))) fs.rmSync(path.join(WT, 'node_modules')); } catch (_) {}
  if (fs.existsSync(WT)) try { execSync(`git worktree remove --force "${WT}"`, { cwd: REPO, stdio: 'ignore' }); } catch (_) {}
};
rydd();
git(`worktree add --detach "${WT}" HEAD`);
fs.symlinkSync(path.join(REPO, 'node_modules'), path.join(WT, 'node_modules'), 'junction');

const kjor = v => new Promise(res => {
  const fil = v === 'check-nav' ? 'tools/check-nav.mjs' : `tools/render/${v}.mjs`, t0 = Date.now();
  const p = spawn(process.execPath, [fil], { cwd: WT, stdio: ['ignore', 'pipe', 'pipe'] }); let ut = '';
  p.stdout.on('data', d => ut += d); p.stderr.on('data', d => ut += d);
  const vakt = setTimeout(() => { ut += '\n[tidsavbrudd 10 min]'; p.kill(); }, 10 * 60 * 1000);
  p.on('close', kode => { clearTimeout(vakt); res({ v, kode, ms: Date.now() - t0, ut }); });
});
const T0 = Date.now(), res = [];
console.log('');
try {
  for (const v of valgt.keys()) { const r = await kjor(v); res.push(r); console.log(`  ${r.kode === 0 ? 'grønn' : 'RØD  '}  ${v.padEnd(26)} ${(r.ms / 1000).toFixed(1).padStart(6)} s`); }
} finally { rydd(); }
const rode = res.filter(r => r.kode !== 0);
for (const r of rode) { console.log(`\n── ${r.v} (exit ${r.kode}) ──`); console.log(r.ut.split('\n').filter(l => /✗|FEIL|Error|tidsavbrudd/i.test(l)).slice(0, 12).join('\n') || r.ut.slice(-1500)); }
console.log(`\n${res.length} vakter på ${((Date.now() - T0) / 1000 / 60).toFixed(1)} min — ${rode.length ? rode.length + ' RØDE: IKKE PUSH' : 'alle grønne, klar for push'}`);
process.exit(rode.length ? 1 : 0);

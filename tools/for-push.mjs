// tools/for-push.mjs — vaktene som MÅ være grønne før push (Henrik 03.12.2026). Rødt = ingen push.
//
//   node tools/for-push.mjs                 # vaktene for det som pushes (origin/main..HEAD)
//   node tools/for-push.mjs --med a,b       # + disse vaktene (navn i tools/render/, uten .mjs)
//   node tools/for-push.mjs --vis           # bare list hvilke vakter som ville kjørt, og hvorfor
//   node tools/for-push.mjs --parallell 1   # én og én (standard 4 om gangen; tidsmålende vakter går alltid alene)
//   node tools/for-push.mjs --docker 1      # maks Docker-vakter samtidig (standard 2)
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
//   ALLTID      css-syntaks, v1-vakt, bunn-nav, lukk-x, nav-prikk, mobil-gjennomgang, uinnlogget (+ check-nav når en markedsside er endret)
//   FILER       site/no/dinside-v2.* → Din side-vaktene · funksjoner.html / index.html + forside/ → sine · en endret vakt kjører seg selv ·
//               en endret fixture → alle vaktene som importerer den
//   DASHBORD    endrede linjer i site/no/dashboard.html leses: ord som story/hqDel, plakat, apiFetch, Konto/abonnement/sms,
//               Oversikt, kalender, Vekst, Tjenester/arbeidstid, Din side → vaktene for den fanen
// WEBKIT (16.12.2026): vakter som importerer webkit fra playwright kjøres HELE i Playwrights Linux-image (samme versjon som
//   node_modules/playwright), fordi Smart App Control på Windows blokkerer filer i WebKit-bygget og dommen skifter fra dag til dag
//   (CodeIntegrity 3033/3077: jxl_cms.dll 26.11, Playwright.exe 02.12, libGLESv2.dll 07.12, WebKitGPUProcess.exe 13.12, WebKit2.dll
//   16.12). node_modules for Linux ligger i Docker-volumet bhq-fe-nm (npm ci bare når package-lock.json er endret), backend monteres
//   skrivebeskyttet ved siden av (fixturenes relative sti), og containeren går på Europe/Oslo. Kjører ikke Docker Desktop, blir
//   disse vaktene RØDE med beskjed — de hoppes aldri over.
// KJENT_ROD: vakter som var røde FØR tas ikke med automatisk (de ville sperret hver push uten at endringen har skyld). Skal
// være tom: en slik vakt rettes til å teste det som finnes nå, eller slettes hvis det den testet er borte.
import { execSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';

const REPO = path.resolve(import.meta.dirname, '..');
const git = (c, cwd = REPO) => execSync('git ' + c, { cwd, encoding: 'utf8', maxBuffer: 64e6 });
const arg = process.argv.slice(2);
const MED = (arg.find((a, i) => arg[i - 1] === '--med') || '').split(',').filter(Boolean);
const BARE_VIS = arg.includes('--vis');

const ALLTID = ['css-syntaks', 'v1-vakt', 'bunn-nav', 'lukk-x', 'nav-prikk', 'mobil-gjennomgang', 'uinnlogget'];   // uinnlogget (16.12.2026): ingen skrivekall før sesjonen er bekreftet · v1-vakt: statisk, v1 er fjernet 08.12.2026
// Tom siden 03.12.2026: konto-innstillinger, konto-vekst og billing-omlasting er rettet til å teste det som finnes nå.
const KJENT_ROD = [];
const DIN_SIDE = ['dinside-v2', 'dinside-v2-autolagring', 'dinside-topp', 'dinside-storrelse', 'bildeopplasting'];
const FILREGLER = [
  [/^site\/no\/dinside-v2\.(js|css)$/, [...DIN_SIDE, 'popup-plassering']],
  [/^tools\/render\/fixtures\/dashbord-full\.mjs$/, ['popup-plassering']],
  [/^site\/no\/(funksjoner\.html|funksjoner-film\/)/, ['funksjoner-film', 'funksjoner-anker']],   // «Følg én time», ny 24.12.2026
  // Forsiden (ny 08.12.2026): siden selv og filene i site/no/forside/. forside-klon holder dashbordklonen og bookingbildene i
  // seksjon 3 like produktet, så den går også når dashbordet, generatorene eller bookingfixturen endres.
  [/^site\/no\/(index\.html|forside\/)/, ['forside', 'forside-seksjon3', 'forside-hjorne', 'forside-avslutning', 'forside-klon', 'funksjoner-anker']],
  [/^(site\/no\/dashboard\.html|tools\/forside\/)/, ['forside-klon']],
  [/^tools\/render\/fixtures\/v2-fasit\.mjs$/, ['forside-klon']],
  [/^site\/no\/ikoner\.svg$/, ['ikon-piler']],
  [/^site\/no\/bildesjekk\.js$/, ['bildeopplasting', 'plakat-editor', 'onboarding-grenser', ...DIN_SIDE]],   // felles bildesjekk (03.12.2026)
  [/^site\/no\/kom-i-gang\.html$/, ['onboarding-grenser', 'overflow-kom-i-gang', 'bildeopplasting', 'onboarding-409-support']],
  [/^site\/no\/support\.html$/, ['onboarding-409-support']],
  [/^site\/no\/logg-inn\.html$/, ['logg-inn-epost']],
  [/^site\/no\/sw\.js$/, ['varsler', 'varsler-uten-sw', 'sms-lenke']],   // service workeren for varsler (web-push, 18.12.2026)
  [/^netlify\.toml$/, ['sprak-301']],   // ruting/proxy: sv/da/en → no/, /no/ og /:slug (lokal netlify dev + mock-backend)
];
const DASHBORDREGLER = [
  // Arbeidstid forbi midnatt (15.12.2026): dagskillet, arbeidsdag/natt på bookingene og alt som tegnes av dem.
  [/DAGSKILLE|dagskille|bkDag|bkNatt|nattTil|natt-merke|forbiMidnatt|tidGyldig|arbeidsIdag|bknStartDato|cal-midnatt|tid-feil|dagTimer|byggSegIndeks/, ['midnatt']],
  [/varsel|Varsel|push|sw\.js|hsKort|oppdaterHjemskjermKort/, ['varsler', 'varsler-uten-sw']],   // web-push (18.12.2026): kortet, Konto → Varsler, trykk på varsel; uten service worker (21.12.2026)
  [/story|hqDel|ledige-timer|sv-dag|svTrykk/i, ['story-stress', 'lag-story', 'story-fullt', 'story-velg-dager', 'info-story', 'pris-endret']],   // story-velg-dager krever backend med «Velg dager» (origin/main etter backend-push)
  [/plakat|hqDel/i, ['plakat-editor']],
  [/[aA]apner|aapneDashbord|_sesjonOk|_tilInnlogging/, ['aapning', 'uinnlogget', 'stolper-dybde']],   // lasteikonet når dashbordet åpnes (24.12.2026)
  [/apiFetch|tidsavbrudd/i, ['tidsavbrudd', 'komma-og-feilstater', 'bunnmeny-faner']],
  [/TIL_MAAL|lesTil|rullTil|aapneTil|holdPaa|smsKjopNiva|aapneFraVarsel/, ['sms-lenke']],   // ?til=sms i SMS-varselet og e-posten → «Kjøp SMS» (26.12.2026)
  [/konto|abonnement|billing|sms-?pakke|kontoTilstand/i, ['konto-mobil', 'konto-prismodell', 'sms-pakker', 'konto-innstillinger', 'konto-vekst']],
  [/billing|loadBilling|settBilling|skjold/i, ['billing-omlasting']],
  // ovsSiste/sisteListe/_bookingerLastet: «Siste bookinger» og når den vises (3c11d26 traff ingen av de andre ordene)
  [/oversikt|ovs-|idag|kom-boks|siste-?book|forsteBooking|ovsSiste|sisteListe|_bookingerLastet/i,['oversikt-redesign', 'siste-bookinger', 'kom-dagskille', 'idag-topp', 'forste-booking', 'oversikt-kort', 'ferske-data']],
  [/tallFlate|tallVenter|statsDaily|statsMonth|tegnMaaned|visVekstFeil/, ['tall-feil']],   // feil vises som feil, aldri 0 kr (24.12.2026)
  [/kalender|calOverlay|cal-|dagstrip|komIkke|kom-ikke/i, ['kalender-ytelse', 'kalender-dagstripe', 'kalender-tz-dst', 'kom-ikke', 'kalender-dagstrip', 'kalender-nastrek', 'ferske-data']],
  [/renderBarChart|chartBars|cbar|#trend|mlbl|stolpe/i, ['diagram-etiketter', 'grafstil', 'stolper-dybde']],   // x-akse-etikettene, grafstilene og entréen i Oversikt- og Vekst-grafene
  [/grafstil|gs-|glans/i, ['grafstil', 'konto-mobil']],   // Konto → Utseende → Grafstil og stolpenes stil/glød (04.12.2026)
  [/vekst|stolpe|winback|verving|lojalitet|loyal/i, ['vekst-liste', 'grafstil', 'skjold', 'lojalitetsprogram', 'vekst-403-feilstate', 'funksjoner-film', 'rebooking-klare']],
  [/renderReferrals|rpill|vervRef|[vV]ervLagret|VervInnst|VERV_TEKST|VERV_VIDERE|vervMsg/, ['verving-status']],   // utløpt, tak nådd og «Klar» (24.12.2026), og at rabatten aldri gjettes (25.12.2026)
  [/sideLenke|LENKE_FEIL|LenkeFeil|vervLenke|pngSvar|loadProfilInnhold|BARBER_SLUG|BARBER_NAME/, ['lenke-ukjent', 'header-lenke', 'header-navn', 'forste-booking', 'aapning']],   // lenka gjettes aldri (25.12.2026)
  [/hentSvar|calMangler|CalMangler|dagTimer|hentAvvik|bookingHorisont|edHorisont|BOOKING_HORIZON|googleStatus|GoogleStatus|gcal|hentBilder|hentDesign|hentRegler|hentAlt|manglerTekst/, ['hentefeil-visning', 'booking-regler', 'enkeltdager']],   // en feilet henting vises som ukjent, aldri som en fast verdi (25.12.2026)
  [/rebook|rb-|hentetInn/i, ['rebooking', 'rebooking-klare', 'vekst-liste', 'konto-vekst']],   // tidslinjen med to meldinger, «N kunder kom tilbake», Gratis-lenka (25.12.2026)
  [/enkeltdager|edArk|arbeidstid|tjenest|services/i, ['enkeltdager', 'tjenester-liste']],
  [/saveHours|hoursList|htBekreft|_ulagret|timerLagret|loadArbeidstider/, ['arbeidstider-lagring', 'tjenester-pause-refetch', 'fanebytte-ulagret', 'ny-versjon']],   // lagring av faste tider (24.12.2026)
  [/dinside|din side|#design\b/i, DIN_SIDE],
  [/\bheader\b|topband|shopnavn/i, ['header-lenke']],   // \b: «headers» i apiFetch skal ikke telle
  [/anmeld|anmBackdrop|anm-/i, ['anmeldelser']],   // Vekst-raden og arket med anmeldelser (08.12.2026)
  [/avlys|FJERN_IKON|renderDetalj|bkDetalj/i, ['avlys-timen', 'kom-ikke', 'dialoger']],   // «Fjern timen» og resten av bookingdetaljene (17.12.2026)
  [/fdd|forDuDrar|for-du-drar|meldBorteBrukt/i, ['for-du-drar']],   // «Før du drar» på Oversikt (17.12.2026)
  // Ark og dialoger: fokus inn/tilbake (DialogFokus), 44 px-treff, ingen ring ved trykk (09.12.2026)
  [/DialogFokus|role="(alert)?dialog"|data-dialog-rot|Backdrop|pause-modal|Overlay|Modal|::after|tastatur/i, ['dialoger', 'fokusring']],
  [/bk-detail|crop-/, ['smaa-skjermer']],   // bookingdetaljene på små skjermer, beskjæringen i lys modus (24.12.2026)
  [/bunn-nav|bn-|\.tab\b|tab-lbl|nav-ico|ic-(oversikt|vekst|tjenester|dinside|konto)|__syncBunnNav/, ['bunnmeny', 'bunnmeny-faner']],   // svevende bunnmeny (valg A, 21.12.2026)
  [/lastPanel|apneFane|PANEL_FRISK|_panelHentet|_iFlyt|hentetTid/, ['bunnmeny-faner', 'ferske-data', 'siste-bookinger']],   // kallbudsjettet: ingen ny henting innen 30 s, delte kall, 429 (21.12.2026)
  [/fdd|forDuDrar|avlys|bkDetalj|story\/info|infoKort|sv-dag|svTrykk|borte/i, ['kanttilfeller']],   // kanttilfeller: lange navn, 0/1/30 kunder, mange tjenester, Borte over nyttår (20.12.2026)
  [/smsTilbud|sms-tilbud|smsLav|sms-lav|sms_saldo|oppdaterSmsTilbud/, ['sms-saldo-oversikt']],   // SMS-saldoen på Oversikt (21.12.2026)
  // Popup-er: meldinger, banner og ark står innenfor skjermen, over iPhone-kanten og bunnmenyen (20.12.2026)
  [/toast|Toast|bkn-ok|bkLagtTil|nyVersjon|ny-versjon|safe-area|bunn-nav|position:fixed|pause-modal|bk-detail|cal-scroll|story-layout|Backdrop|Overlay|dv2Status/, ['popup-plassering']],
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
  // En vakt som er SLETTET i det som pushes (f.eks. erstattet av en ny), skal ikke kjøres — diff --name-only lister også slettede filer.
  const m = f.match(/^tools\/render\/([^/]+)\.mjs$/); if (m && m[1] !== 'prod-verifisering' && fs.existsSync(path.join(REPO, f))) legg(m[1], 'vakta er endret');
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
if (!commits && !BARE_VIS) { console.log('\nIngenting å pushe.'); process.exit(0); }

// ── WebKit-vaktene: Docker ──
const WEBKIT = new Set([...valgt.keys()].filter(v => v !== 'check-nav' &&
  /import\s*\{[^}]*\bwebkit\b[^}]*\}\s*from\s*'playwright'/.test(fs.readFileSync(path.join(REPO, 'tools/render', v + '.mjs'), 'utf8'))));
const PW = JSON.parse(fs.readFileSync(path.join(REPO, 'node_modules/playwright/package.json'), 'utf8')).version;
const BILDE = `mcr.microsoft.com/playwright:v${PW}-jammy`, BACKEND = path.resolve(REPO, '../barberhq-backend');
const DOCKER = { ok: true, feil: '' };
const WT = path.resolve(REPO, '../barberhq-frontend-for-push');
const dockerArg = navn => ['run', '--rm', '--init', '--ipc=host', ...(navn ? ['--name', navn] : []),
  '-e', 'TZ=Europe/Oslo', '-e', 'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1',
  // safe.directory for det monterte backend-repoet (eies av en annen bruker i containeren; story-fixturen leser malen med git show).
  // Som miljøvariabler: «git config --global» i /work feiler, for arbeidstreets .git-fil peker på en Windows-sti.
  '-e', 'GIT_CONFIG_COUNT=1', '-e', 'GIT_CONFIG_KEY_0=safe.directory', '-e', 'GIT_CONFIG_VALUE_0=*',
  // Arbeidstreet på /bhq/work og node_modules-volumet ÉTT nivå over (/bhq/node_modules): arbeidstreets node_modules er en
  // Windows-junction, og et volum montert oppå den havnet et annet sted (playwright ble ikke funnet). Node leter oppover og
  // finner /bhq/node_modules. Backend på /bhq/barberhq-backend = fixturenes relative sti (../../../../barberhq-backend).
  '-v', `${WT}:/bhq/work`, '-v', 'bhq-fe-nm:/bhq/node_modules', '-v', `${BACKEND}:/bhq/barberhq-backend:ro`, '-w', '/bhq/work', BILDE];
if (WEBKIT.size) console.log(`\nI Docker (${BILDE}): ${[...WEBKIT].join(', ')}`);
if (BARE_VIS) process.exit(0);

// ── Arbeidstre av HEAD ──
const rydd = () => {   // stille: før start finnes det som regel ikke noe arbeidstre å fjerne
  try { if (fs.existsSync(path.join(WT, 'node_modules'))) fs.rmSync(path.join(WT, 'node_modules')); } catch (_) {}
  if (fs.existsSync(WT)) try { execSync(`git worktree remove --force "${WT}"`, { cwd: REPO, stdio: 'ignore' }); } catch (_) {}
};
rydd();
git(`worktree add --detach "${WT}" HEAD`);
fs.symlinkSync(path.join(REPO, 'node_modules'), path.join(WT, 'node_modules'), 'junction');
if (WEBKIT.size) {
  try { execSync('docker info --format "{{.ServerVersion}}"', { stdio: 'pipe' }); }
  catch (_) { DOCKER.ok = false; DOCKER.feil = 'Docker Desktop kjører ikke. Start den og kjør for-push på nytt.'; }
  if (DOCKER.ok && !fs.existsSync(path.join(BACKEND, '.git'))) { DOCKER.ok = false; DOCKER.feil = `fant ikke backend-repoet på ${BACKEND}.`; }
  if (DOCKER.ok) {   // node_modules for Linux i volumet: npm ci bare når package-lock.json er endret siden sist
    const r = spawnSync('docker', [...dockerArg(null), 'bash', '-c',
      'cmp -s package-lock.json ../node_modules/.bhq-lock || { cp package.json package-lock.json .. && cd .. && npm ci --no-audit --no-fund && cp package-lock.json node_modules/.bhq-lock; }'],
      { encoding: 'utf8', timeout: 10 * 60 * 1000 });
    if (r.status !== 0) { DOCKER.ok = false; DOCKER.feil = 'npm ci i containeren feilet: ' + String(r.stderr || r.error || '').slice(-400); }
  }
}

const kjor = v => new Promise(res => {
  const fil = v === 'check-nav' ? 'tools/check-nav.mjs' : `tools/render/${v}.mjs`, t0 = Date.now();
  if (WEBKIT.has(v) && !DOCKER.ok) return res({ v, kode: 1, ms: 0, ut: `FEIL: ${v} bruker WebKit og kjøres i Docker, men ${DOCKER.feil}` });
  const navn = `bhq-forpush-${v}-${process.pid}`;
  const p = WEBKIT.has(v)
    ? spawn('docker', [...dockerArg(navn), 'node', fil], { stdio: ['ignore', 'pipe', 'pipe'] })
    : spawn(process.execPath, [fil], { cwd: WT, stdio: ['ignore', 'pipe', 'pipe'] });
  let ut = '';
  p.stdout.on('data', d => ut += d); p.stderr.on('data', d => ut += d);
  const vakt = setTimeout(() => {
    ut += '\n[tidsavbrudd 10 min]';
    if (WEBKIT.has(v)) try { execSync(`docker kill ${navn}`, { stdio: 'ignore' }); } catch (_) {}
    p.kill();
  }, 10 * 60 * 1000);
  p.on('close', kode => { clearTimeout(vakt); res({ v, kode, ms: Date.now() - t0, ut }); });
});
// Parallelt: PARALLELL vakter om gangen (de lengste først, så køen pakkes tett). Vaktene starter hver sin server på port 0 og
// skriver til hver sin .render-ut/<navn> (kartlagt 03.12.2026), så de kan gå samtidig. ALENE går én og én til slutt:
// vakter som MÅLER TID (CPU fra de andre ville gitt feil tall) og vakter med fast port.
// forside og forside-seksjon3 gikk alene en kort stund (18.12.2026): de ventet en fast tid etter trykk/scroll og ble røde når
// maskinen var opptatt. Nå venter de på utfallet (fixtures/forside-felles.mjs: vent/stille/tegnet) og går sammen med de andre.
const ALENE = ['kalender-ytelse', 'forside-hjorne', 'siste-bookinger', 'stolper-dybde', 'dinside-v2-oppsett'];   // forside-hjorne måler bildetider
const ANSLAG = { 'dinside-v2': 220, 'plakat-editor': 190, 'ikon-piler': 105, 'story-stress': 90, 'mobil-gjennomgang': 75, 'dinside-v2-autolagring': 65, 'bunn-nav': 47,
  'dinside-topp': 41, 'lag-story': 41, 'bildeopplasting': 40, 'lukk-x': 34, 'tjenester-liste': 35, 'story-fullt': 33 };   // sekunder, én og én (03.12.2026)
const PARALLELL = Math.max(1, +((arg.find((a, i) => arg[i - 1] === '--parallell')) || 4));
const DOCKER_MAKS = Math.max(1, +((arg.find((a, i) => arg[i - 1] === '--docker')) || 2));   // WebKit-vakter i Docker samtidig (minne)
const T0 = Date.now(), res = [];
const skriv = r => console.log(`  ${r.kode === 0 ? 'grønn' : 'RØD  '}  ${r.v.padEnd(26)} ${(r.ms / 1000).toFixed(1).padStart(6)} s`);
console.log(`\n${PARALLELL} om gangen${[...valgt.keys()].some(v => ALENE.includes(v)) ? ', tidsmålende vakter alene til slutt' : ''}:`);
try {
  const ko = [...valgt.keys()].filter(v => !ALENE.includes(v)).sort((a, b) => (ANSLAG[b] || 60) - (ANSLAG[a] || 60));
  // Maks DOCKER_MAKS WebKit-vakter (Docker-containere) samtidig (20.12.2026): fire på en gang tok maskinen tom for minne.
  // En ledig plass tar neste vakt som kan starte nå; er alle som gjenstår Docker-vakter og taket er nådd, venter den.
  let iDocker = 0; const ledig = []; const vekk = () => { const f = ledig.shift(); if (f) f(); };
  const neste = async () => { for (;;) { if (!ko.length) return null;
    const i = ko.findIndex(v => !WEBKIT.has(v) || iDocker < DOCKER_MAKS); if (i >= 0) return ko.splice(i, 1)[0];
    await new Promise(r => ledig.push(r)); } };
  await Promise.all(Array.from({ length: Math.min(PARALLELL, ko.length) }, async () => { for (let v; (v = await neste());) {
    const d = WEBKIT.has(v); if (d) iDocker++;
    const r = await kjor(v); if (d) { iDocker--; vekk(); } res.push(r); skriv(r); }
    vekk(); }));
  for (const v of [...valgt.keys()].filter(v => ALENE.includes(v))) { const r = await kjor(v); res.push(r); skriv(r); }
} finally { rydd(); }
const rode = res.filter(r => r.kode !== 0);
// Hele utskriften fra hver røde vakt lagres i .render-ut/for-push/<vakt>.log (arbeidstreet er borte nå). «RØD»/«RØDT» er med i
// filteret: forsidevaktene skriver det, og uten det viste for-push bare slutten av utskriften — uten selve feilen (18.12.2026).
const LOGG = path.join(REPO, '.render-ut', 'for-push'); fs.mkdirSync(LOGG, { recursive: true });
for (const r of rode) { fs.writeFileSync(path.join(LOGG, r.v + '.log'), r.ut);
  console.log(`\n── ${r.v} (exit ${r.kode}) — hele utskriften: .render-ut/for-push/${r.v}.log ──`);
  console.log(r.ut.split('\n').filter(l => /✗|FEIL|Error|tidsavbrudd|RØD/i.test(l)).slice(0, 12).join('\n') || r.ut.slice(-1500)); }
console.log(`\n${res.length} vakter på ${((Date.now() - T0) / 1000 / 60).toFixed(1)} min — ${rode.length ? rode.length + ' RØDE: IKKE PUSH' : 'alle grønne, klar for push'}`);
process.exit(rode.length ? 1 : 0);

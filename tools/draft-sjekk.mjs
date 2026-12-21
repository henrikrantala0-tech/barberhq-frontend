// tools/draft-sjekk.mjs — en Netlify-draft med TESTDATA skal ALDRI nå BarberHQ (21.12.2026).
//   node tools/draft-sjekk.mjs <draft-mappe>        (kjøres FØR `netlify deploy --no-build --dir <draft-mappe>`; rødt = ingen opplasting)
//   node tools/draft-sjekk.mjs --prod               (site/ i repoet: prod-koden går alltid mot det ekte API-et, ingen testdata-modus)
// Bakgrunn: draften for Vinn tilbake (21.12.2026) stolte på at service workeren svarte på API-kallene. Kopien pekte fortsatt på
// api.trybarberhq.com, så da service workeren ikke svarte på iPhonen, gikk Oversikt-kallene til prod (403/401 i prod-loggen kl. 11:20).
// Draft-mappe:
//   1. statisk: «api.trybarberhq.com» finnes ingen steder i kopien (verten skal være byttet til en som ikke finnes);
//   2. i nettleseren (Chromium), to ganger — med service worker, og med service worker SPERRET (som når iOS har stoppet den):
//      åpner dashbordet, alle fanene via bunnmenyen, Vinn tilbake («Send melding» + Angre), kalenderen og Konto; INGEN forespørsel
//      når *.trybarberhq.com eller den falske API-verten, ingen sidefeil.
// --prod: API_BASE i dashbordet er «https://api.trybarberhq.com» og settes ingen andre steder; ingen draft-stubb (sw-stub, OPPTAK,
//   draftSvar, draft-bhq.invalid) i site/; sw.js har ingen fetch-handler (svarer aldri på API-kall).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
import { sjekk, ferdig } from './render/fixtures/sjekk.mjs';

const TEKST = /\.(html|js|mjs|css|json|txt|svg|webmanifest)$/i;
const filer = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? filer(path.join(d, e.name)) : TEKST.test(e.name) ? [path.join(d, e.name)] : []);
const arg = process.argv[2];
if (!arg) { console.error('bruk: node tools/draft-sjekk.mjs <draft-mappe> | --prod'); process.exit(2); }

if (arg === '--prod') {
  const SITE = path.resolve(import.meta.dirname, '../site');
  const dash = fs.readFileSync(path.join(SITE, 'no/dashboard.html'), 'utf8');
  sjekk(/API_BASE:"https:\/\/api\.trybarberhq\.com"/.test(dash), 'prod: dashbordets API_BASE er https://api.trybarberhq.com');
  const settes = filer(SITE).flatMap(f => (fs.readFileSync(f, 'utf8').match(/API_BASE\s*=(?!=)[^\n;]*/g) || []).map(m => path.relative(SITE, f) + ': ' + m))
    .filter(m => !/API_BASE\s*=\s*'https:\/\/api\.trybarberhq\.com'/.test(m));
  sjekk(!settes.length, 'prod: API_BASE settes ingen steder til noe annet', settes.join(' | '));
  const stubb = filer(SITE).filter(f => /sw-stub|self\.OPPTAK|draftSvar|draft-bhq\.invalid|draft-data\.js|draft-api\.js/.test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(SITE, f));
  sjekk(!stubb.length, 'prod: ingen draft-stubb eller testdata-modus i site/', stubb.join(', '));
  const sw = fs.readFileSync(path.join(SITE, 'no/sw.js'), 'utf8');
  sjekk(!/addEventListener\(\s*['"]fetch['"]/.test(sw) && !/onfetch/.test(sw), 'prod: sw.js har ingen fetch-handler (svarer aldri på API-kall)');
  ferdig();
} else {
  const ROT = path.resolve(arg);
  if (!fs.existsSync(path.join(ROT, 'no/dashboard.html'))) { console.error('fant ikke no/dashboard.html i ' + ROT); process.exit(2); }
  const rest = filer(ROT).filter(f => fs.readFileSync(f, 'utf8').includes('api.trybarberhq.com')).map(f => path.relative(ROT, f));
  sjekk(!rest.length, 'statisk: «api.trybarberhq.com» finnes ingen steder i kopien', rest.join(', '));

  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
    const f = path.join(ROT, u); if (!f.startsWith(ROT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end('404'); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const BASE = 'http://localhost:' + srv.address().port;
  const b = await chromium.launch();
  for (const [navn, sw, start] of [['med service worker', 'allow', '/start.html'], ['service worker SPERRET', 'block', '/no/dashboard.html']]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, serviceWorkers: sw });
    const ute = [], feil = [];
    // Mot BarberHQ = feil. Mot den falske verten (.invalid) = sikkerhetsnettet tok det (kan ikke nå noe) — telles, feiler ikke.
    const nett = [];
    await ctx.route(u => { const h = new URL(u).hostname; return /(^|\.)trybarberhq\.com$/.test(h) || h.endsWith('.invalid'); }, r => { const h = new URL(r.request().url()).hostname;
      (h.endsWith('.invalid') ? nett : ute).push(r.request().method() + ' ' + r.request().url()); return r.abort(); });
    const p = await ctx.newPage(); p.on('pageerror', e => feil.push(e.message + ' @ ' + String(e.stack || '').split(/\n/).slice(1, 3).join(' ')));
    await p.goto(BASE + start); await p.waitForURL(/dashboard\.html/, { timeout: 20000 }); await p.waitForSelector('.bunn-nav .tab', { timeout: 20000 }); await p.waitForTimeout(2500);
    for (const f of ['vekst', 'tjenester', 'design', 'abonnement', 'oversikt']) { await p.tap(`.bunn-nav .tab[data-panel="${f}"]`); await p.waitForTimeout(1500); }
    await p.evaluate(() => switchPanel('vekst')); await p.waitForTimeout(800);
    await p.evaluate(() => { const h = document.querySelector('#accWinback .acc-head'); if (h && h.getAttribute('aria-expanded') !== 'true') h.click(); });
    const harWb = await p.waitForSelector('#wbList .wb-sms', { timeout: 8000 }).then(() => true, () => false);
    if (harWb) { await p.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('.wb-sms,.wb-phone')) e.preventDefault(); }));
      await p.click('#wbList .wb-sms'); await p.waitForTimeout(1200); if (await p.isVisible('#wbAngre')) { await p.click('#wbAngre'); await p.waitForTimeout(1200); } }
    await p.evaluate(() => { switchPanel('oversikt'); if (typeof openKalender === 'function') openKalender(); }); await p.waitForTimeout(2000);
    await p.evaluate(() => switchPanel('abonnement')); await p.waitForTimeout(2000);
    const fane = await p.evaluate(() => aktivtPanel());
    sjekk(fane === 'abonnement', `${navn}: dashbordet virker med testdataene (alle fanene, Vinn tilbake ${harWb ? 'med' : 'UTEN'} lista)`, fane);
    sjekk(!ute.length, `${navn}: INGEN forespørsel mot BarberHQ (${nett.length} stoppet av den falske verten — fonter/bilder uten service worker)`, ute.slice(0, 8).join(' | '));
    // Med service worker sperret kaster Playwrights EGET skript i sandkassede rammer (forhåndsvisningen) — ikke vår kode (dashbordets
    // varsler-kode tåler uten service worker siden 21.12.2026, vakt: varsler-uten-sw). Akkurat den meldingen tåles her, alt annet feiler.
    const ekte = sw === 'block' ? feil.filter(f => !/^Failed to read the 'serviceWorker' property from 'Navigator'/.test(f)) : feil;
    sjekk(!ekte.length, `${navn}: ingen sidefeil`, ekte.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close(); srv.close();
  ferdig();
}

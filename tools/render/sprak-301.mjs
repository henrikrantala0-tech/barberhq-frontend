// tools/render/sprak-301.mjs — sv/, da/ og en/ er slettet (03.12.2026) og 301-es til samme side i no/ (netlify.toml, seksjon 2b).
//
//   node tools/render/sprak-301.mjs        → .render-ut/sprak-301/TESTDATA-*.png
//
// Kjører Netlifys EGEN redirect-motor lokalt (`netlify dev --offline`), aldri prod og aldri en draft: en kopi av netlify.toml
// i en temp-mappe der https://api.trybarberhq.com er byttet ut med en lokal mock-backend, så /:slug-proxyen (barbersidene) og
// /api/* treffer mocken — ingen request når api.trybarberhq.com. --dir peker rett på repoets site/ (ingen kopi).
// Sjekker: /sv /da /en (uten og med skråstrek) → 301 /no/; undersider → 301 /no/<samme>; en/privacy(.html) → personvern;
// at målet faktisk finnes (200); at /no/ og en barberside (/:slug → mock) fortsatt virker; at /sv, /da og /en ikke når
// backend som slug; ingen noindex på no/. Playwright følger to av omdirigeringene i en ekte nettleser (375 px).
// Krever Netlify CLI (`npm i -g netlify-cli`); mangler den, er vakta rød.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import net from 'node:net';
import { spawn, execSync } from 'node:child_process';
import { chromium } from 'playwright';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const REPO = path.resolve(import.meta.dirname, '../..'), OUT = path.join(REPO, '.render-ut/sprak-301');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });

// ── Mock-backend: alt som ellers ville gått til api.trybarberhq.com ──
const backendKall = [];
const mock = http.createServer((q, r) => {
  backendKall.push(q.url);
  if (q.url.startsWith('/api/')) { r.writeHead(200, { 'Content-Type': 'application/json' }); r.end('{}'); return; }
  r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  r.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TESTDATA barber</title>
<body style="margin:0;background:#0a0a0a;color:#fff;font:600 22px system-ui;padding:40px 20px">TESTDATA-barberside fra mock-backend<br><small style="color:#9a9a9a">${q.url}</small></body>`);
});
await new Promise(r => mock.listen(0, '127.0.0.1', r));
const MOCK = `http://127.0.0.1:${mock.address().port}`;
const ledigPort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

// ── Temp-mappe: netlify.toml med mock i stedet for prod ──
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bhq-sprak301-'));
const toml = fs.readFileSync(path.join(REPO, 'netlify.toml'), 'utf8');
const tomlMock = toml.replaceAll('https://api.trybarberhq.com', MOCK);
fs.writeFileSync(path.join(TMP, 'netlify.toml'), tomlMock);
const PORT = await ledigPort(), STATISK = await ledigPort();   // egen statisk port: standard 3999 kolliderer når for-push kjører vakter samtidig

let dev = null, feilet = null;
const rydd = () => {
  if (dev && dev.pid) { try { execSync(process.platform === 'win32' ? `taskkill /pid ${dev.pid} /T /F` : `kill -9 -${dev.pid}`, { stdio: 'ignore' }); } catch (_) {} }
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (_) {}
  mock.close();
};
try {
  dev = spawn('netlify', ['dev', '--offline', '--dir', path.join(REPO, 'site'), '--port', String(PORT), '--no-open', '--skip-gitignore', '--framework', '#static', '--target-port', String(STATISK)],
    { cwd: TMP, shell: process.platform === 'win32', detached: process.platform !== 'win32', env: { ...process.env, BROWSER: 'none', NETLIFY_SITE_ID: '' } });
  let logg = ''; dev.stdout.on('data', d => { logg += d; }); dev.stderr.on('data', d => { logg += d; });
  const BASE = `http://localhost:${PORT}`;
  const t0 = Date.now(); let oppe = false;
  while (Date.now() - t0 < 90000) { try { const r = await fetch(BASE + '/no/index.html', { redirect: 'manual' }); if (r.status) { oppe = true; break; } } catch (_) {} await new Promise(r => setTimeout(r, 500)); }
  if (!oppe) throw new Error('netlify dev startet ikke innen 90 s:\n' + logg.slice(-1500));
  console.log(`netlify dev oppe på ${BASE} (${((Date.now() - t0) / 1000).toFixed(1)} s), backend = mock ${MOCK}\n`);

  sjekk(!/api\.trybarberhq\.com/.test(tomlMock) && tomlMock.includes(MOCK), 'netlify.toml-kopien proxyer til mocken, ikke til api.trybarberhq.com');
  const hent = async (sti, redirect = 'manual') => { const r = await fetch(BASE + sti, { redirect }); const loc = r.headers.get('location');
    return { status: r.status, til: loc ? new URL(loc, BASE).pathname : null, robots: r.headers.get('x-robots-tag') || '', tekst: redirect === 'follow' ? await r.text() : '', url: r.url }; };

  // ⚠ netlify dev (CLI 27.10, målt 03.12.2026) regner ikke en KATALOG med index.html som eksisterende fil når en ikke-tvunget
  //   regel treffer: /no/ (og /abc/) gir 403 i dev pga. de uendrede reglene «/no → /no/» og «/:slug». I prod serveres /no/
  //   (index.html skygger reglene) — det er forsiden i dag. Katalog-mål sjekkes derfor som fila Netlify serverer: /no/index.html.
  const somFil = sti => sti.endsWith('/') ? sti + 'index.html' : sti;
  // 301 → riktig side i no/, og målet finnes (200)
  const REGLER = [
    ['/sv', '/no/'], ['/da', '/no/'], ['/en', '/no/'],
    ['/sv/', '/no/'], ['/da/', '/no/'], ['/en/', '/no/'],
    ['/sv/priser.html', '/no/priser.html'], ['/da/kom-i-gang.html', '/no/kom-i-gang.html'], ['/en/funksjoner.html', '/no/funksjoner.html'],
    ['/sv/index.html', '/no/index.html'], ['/da/support.html', '/no/support.html'], ['/en/logg-inn.html', '/no/logg-inn.html'],
    ['/en/privacy.html', '/no/personvern.html'], ['/en/privacy', '/no/personvern'],
  ];
  for (const [fra, til] of REGLER) {
    const r = await hent(fra), m = await hent(somFil(til), 'follow');
    sjekk(r.status === 301 && r.til === til && m.status === 200, `${fra.padEnd(20)} → 301 ${til} (${somFil(til)} svarer ${m.status})`, `fikk ${r.status} → ${r.til}`);
  }
  // Ingen av språkene når backend som slug
  sjekk(!backendKall.some(u => /^\/(sv|da|en)(\/|$|\?)/.test(u)), '/sv, /da og /en når aldri backend (/:slug)', backendKall.join(' '));

  // no/ virker fortsatt og er indekserbar: forsiden svarer, og verken /no eller /no/ sendes videre (301 et annet sted / backend)
  const no = await hent('/no/index.html', 'follow'), noKat = await hent('/no/'), noUten = await hent('/no');
  sjekk(no.status === 200 && /BarberHQ/.test(no.tekst) && !/noindex/i.test(no.robots), '/no/index.html (forsiden) → 200, ingen noindex', `${no.status} robots=«${no.robots}»`);
  sjekk(!backendKall.some(u => /^\/no\/?($|\?)/.test(u)) && (noKat.status !== 301 || noKat.til === '/no/') && (noUten.status !== 301 || noUten.til === '/no/'),
    '/no og /no/ når aldri backend og sendes ikke til en annen side', `/no/ ${noKat.status}→${noKat.til} · /no ${noUten.status}→${noUten.til} · backend ${backendKall.join(' ')}`);
  const pris = await hent('/no/priser.html', 'follow');
  sjekk(pris.status === 200 && !/noindex/i.test(pris.robots), '/no/priser.html → 200, ingen noindex', `${pris.status} robots=«${pris.robots}»`);

  // En barberside: /:slug proxyes til backend (her mocken), status 200, URL-en står
  const forKall = backendKall.length, b = await hent('/testdata-barber', 'follow');
  sjekk(b.status === 200 && /TESTDATA-barberside fra mock-backend/.test(b.tekst) && new URL(b.url).pathname === '/testdata-barber' && backendKall.slice(forKall).includes('/testdata-barber'),
    '/testdata-barber → proxy til backend (mock), 200, URL-en uendret', `${b.status} ${b.url} kall=${backendKall.slice(forKall).join(' ')}`);

  // Ekte nettleser, 375 px: følger omdirigeringen og laster no/-siden
  // Markedssidene kaller selv api.trybarberhq.com/api/dashboard/session («Mitt dashbord»-knappen, kryss-origin). Den stoppes her
  // (abort = sendes aldri); vakta krever at INGEN svar kommer fra trybarberhq.com.
  const browser = await chromium.launch(); const stoppet = [], prodSvar = [];
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route(u => /(^|\.)trybarberhq\.com$/.test(new URL(u).hostname), route => { stoppet.push(route.request().url()); return route.abort(); });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('response', r => { if (/(^|\.)trybarberhq\.com$/.test(new URL(r.url()).hostname)) prodSvar.push(r.url()); });
  await page.goto(BASE + '/sv/priser.html', { waitUntil: 'load' });
  sjekk(new URL(page.url()).pathname === '/no/priser.html' && /pris/i.test(await page.title()), `nettleser: /sv/priser.html havner på /no/priser.html («${await page.title()}»)`, page.url());
  await page.screenshot({ path: path.join(OUT, 'TESTDATA-sv-priser-til-no-375.png') });
  await page.goto(BASE + '/en/privacy.html', { waitUntil: 'load' });
  sjekk(new URL(page.url()).pathname === '/no/personvern.html' && /personvern/i.test(await page.title()), `nettleser: /en/privacy.html havner på /no/personvern.html («${await page.title()}»)`, page.url());
  await page.screenshot({ path: path.join(OUT, 'TESTDATA-en-privacy-til-personvern-375.png') });
  await page.goto(BASE + '/testdata-barber', { waitUntil: 'load' });
  sjekk(/TESTDATA-barberside/.test(await page.textContent('body')), 'nettleser: barbersiden (mock) vises på /testdata-barber');
  await page.screenshot({ path: path.join(OUT, 'TESTDATA-barberside-375.png') });
  sjekk(!errs.length, 'nettleser: ingen JS-feil', errs.join(' | '));
  sjekk(prodSvar.length === 0, `ingen svar fra trybarberhq.com i nettleseren (${stoppet.length} forsøk stoppet før sending)`, prodSvar.join(' | '));
  await browser.close();
} catch (e) { feilet = e; }
rydd();
if (feilet) { sjekk(false, 'vakta kjørte ferdig', String(feilet.stack || feilet).slice(0, 1500)); }
console.log(`\nSkjermbilder: ${OUT}`);
ferdig();   // minst én NEI -> exit 1 (fixtures/sjekk.mjs)

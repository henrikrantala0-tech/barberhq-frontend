// tools/render/fixtures/forside-felles.mjs — felles for vaktene som tester forsiden (site/no/index.html): egen server på ledig
// port (vaktene kan gå samtidig) og én rutetabell for alt siden laster.
//   · localhost: slippes gjennom. Svar med status ≥ 400 samles i teller.mangler (en fil siden peker på, finnes ikke).
//   · fonter og CDN (Google Fonts, jsdelivr): slippes gjennom.
//   · menyens innloggingssjekk, GET api.trybarberhq.com/api/dashboard/session: besvares HER (401, eller {loggedIn:true} med
//     innlogget:true) og telles i teller.sesjon. Ingenting når prod.
//   · alt annet: avbrytes og samles i teller.ute — vakta skal feile på det.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { cdnFraDisk } from './cdn-disk.mjs';

export const REPO = path.resolve(import.meta.dirname, '../../..');
export const SITE = path.join(REPO, 'site');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.json': 'application/json', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };

// port 0 = en ledig port (vaktene). Roten (/) svarer 301 → /no/, som netlify.toml gjør i prod.
export async function startServer(port = 0) {
  const server = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') { r.writeHead(301, { Location: '/no/' }); r.end(); return; }
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(SITE, u);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); });
  await new Promise(r => server.listen(port, r));
  const base = `http://localhost:${server.address().port}`;
  return { server, base, forside: base + '/no/index.html' };
}

export const nyTeller = () => ({ sesjon: 0, ute: [], mangler: [], feil: [] });

// Kobler rutetabellen og feillyttere på en side. merke = tekst som settes foran JS-feil (f.eks. «chromium 375»).
export async function kobleTil(page, teller, { innlogget = false, merke = '' } = {}) {
  page.on('pageerror', e => teller.feil.push((merke ? merke + ': ' : '') + e.message));
  page.on('response', r => { const u = new URL(r.url()); if (u.hostname === 'localhost' && r.status() >= 400) teller.mangler.push(r.status() + ' ' + u.pathname); });
  await page.route('**/*', r => { const q = r.request(), u = new URL(q.url());
    if (u.hostname === 'localhost') return r.continue();
    if (/(^|\.)fonts\.(googleapis|gstatic)\.com$|(^|\.)cdn\.jsdelivr\.net$/.test(u.hostname)) return cdnFraDisk(r);   // fra disk, ikke nettet hver gang (cdn-disk.mjs)
    if (u.hostname === 'api.trybarberhq.com' && u.pathname === '/api/dashboard/session' && q.method() === 'GET') { teller.sesjon++;
      // Kallet går med credentials: svaret må navngi sidens origin, ellers leser ikke siden det.
      const cors = { 'access-control-allow-origin': q.headers()['origin'] || '*', 'access-control-allow-credentials': 'true' };
      return innlogget ? r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ loggedIn: true, isDemo: false }) })
        : r.fulfill({ status: 401, contentType: 'application/json', headers: cors, body: '{}' }); }
    teller.ute.push(q.method() + ' ' + u.href); return r.abort(); });
}

// ── Vente på det som skal skje, ikke en fast tid (18.12.2026) ──
// Faste ventetider etter et trykk eller en scroll ble røde når maskinen var opptatt (fire vakter samtidig i Docker): forsiden
// gjorde det riktige, bare senere enn testen ventet. Disse venter på selve utfallet, med en romslig øvre grense.
// vent: fn kjøres i siden og gir en tilstand; ok(tilstand) sier om utfallet er nådd. Gir alltid siste tilstand tilbake — også når
// fristen går ut — så vakta feiler på sin egen sjekk med tilstanden å vise, ikke på et tidsavbrudd.
export async function vent(page, fn, ok, { ms = 20000, arg } = {}) {
  const slutt = Date.now() + ms;
  for (;;) { const s = await page.evaluate(fn, arg); if (ok(s) || Date.now() > slutt) return s; await new Promise(r => setTimeout(r, 50)); }
}
// To bilder: det som er satt, er tegnet (og IntersectionObserver har meldt fra).
export const tegnet = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
// Siden og (valgfritt) en rullbar boks står stille: scrollposisjonen er lik fem bilder på rad (glatt scroll og scroll-snap er ferdige).
export const stille = (page, sel = null) => page.evaluate(sel => new Promise(ok => { let sist = '', like = 0; const t0 = performance.now();
  (function f() { const e = sel && document.querySelector(sel), v = scrollX + ':' + scrollY + ':' + (e ? e.scrollLeft + ':' + e.scrollTop : '');
    like = v === sist ? like + 1 : 0; sist = v; if (like >= 5 || performance.now() - t0 > 15000) ok(); else requestAnimationFrame(f); })(); }), sel);
// Heroens inngang (samlet → vifte, bare PC med bevegelse) er ferdig. Under 1000 px og ved redusert bevegelse er det ingen inngang.
export const inngangFerdig = page => page.waitForFunction(() => { const t = document.getElementById('top'); return !t.classList.contains('samlet') && !t.classList.contains('vifter'); }, null, { timeout: 20000 });
// Alle bildene i utvalget er lastet (eller feilet — det fanges av 404-telleren).
export const bilderLastet = (page, sel = 'img', ms = 20000) => page.waitForFunction(sel => [...document.querySelectorAll(sel)].every(i => i.complete), sel, { timeout: ms }).catch(() => {});

// Kontrast (WCAG) mellom to farger [r,g,b].
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
export const kontrast = (a, c) => { const x = lum(a), y = lum(c); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2); };
export { lum };

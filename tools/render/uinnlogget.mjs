// tools/render/uinnlogget.mjs — dashbordet uten gyldig sesjon sender ALDRI et skrivekall (16.12.2026).
//
//   node tools/render/uinnlogget.mjs
//
// Funnet i prod 16.12.2026: uinnlogget gikk POST /api/dashboard/oversikt/sett ut samtidig med GET /profile, før 401 sendte til
// logg-inn (oversiktVist ble kalt ved oppstart uten å vente på sesjonen). Nå venter skrivende kall ved oppstart på at /profile har
// svart OK (_sesjonOk / _sesjonSjekket i dashboard.html).
// Sjekker: (1) alle /api/** svarer 401 → siden ender på /no/logg-inn.html, og INGEN POST/PUT/PATCH/DELETE er forsøkt (Chromium
// 375 + 1280); (2) innlogget (mock) → POST /oversikt/sett går fortsatt (de blå «nye siden sist»-prikkene); (3) /profile svarer 500
// → ingen skrivekall. Alt er mocket; ingen request når api.trybarberhq.com.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html`;
const br = await chromium.launch();
let feil = 0, ok = 0;
const sjekk = (c, t, d = '') => { if (c) { ok++; console.log('  ok    ' + t); } else { feil++; console.log('  FEIL  ' + t + (d ? '  ' + String(d).slice(0, 300) : '')); } };
const SKRIV = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function apne({ bredde, profilStatus }) {
  const ctx = await br.newContext({ viewport: { width: bredde, height: 800 } });
  const page = await ctx.newPage(), skriv = [], errs = [], prod = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('request', r => { const u = new URL(r.url()); if (SKRIV.has(r.method()) && (u.pathname.startsWith('/api/') || u.hostname === 'api.trybarberhq.com')) skriv.push(r.method() + ' ' + u.pathname); });
  await ctx.route(u => /trybarberhq\.com$/.test(new URL(u).hostname), r => { prod.push(r.request().url()); return r.abort(); });
  if (profilStatus === 200) await installerDinSideMock(page);
  else await page.route(u => { const x = new URL(u); return x.pathname.startsWith('/api/') || x.hostname === 'api.trybarberhq.com'; },
    r => r.fulfill({ status: profilStatus === 500 && !/\/profile$/.test(new URL(r.request().url()).pathname) ? 200 : profilStatus, contentType: 'application/json', body: profilStatus === 401 ? '{"error":"Ikke innlogget"}' : '{}' }));
  return { ctx, page, skriv, errs, prod };
}

for (const bredde of [375, 1280]) {
  const { ctx, page, skriv, errs, prod } = await apne({ bredde, profilStatus: 401 });
  await page.goto(URL0); await page.waitForURL(/logg-inn\.html/, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  sjekk(new URL(page.url()).pathname === '/no/logg-inn.html', `${bredde} uinnlogget: sendt til logg-inn`, page.url());
  sjekk(skriv.length === 0, `${bredde} uinnlogget: ingen skrivekall`, skriv.join(' | '));
  sjekk(prod.length === 0, `${bredde}: ingen kall mot trybarberhq.com`, prod.join(' | '));
  sjekk(errs.length === 0, `${bredde}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
{
  const { ctx, page, skriv, errs } = await apne({ bredde: 375, profilStatus: 200 });
  await page.goto(URL0, { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
  sjekk(skriv.includes('POST /api/dashboard/oversikt/sett'), 'innlogget: POST /oversikt/sett går fortsatt (prikkene)', skriv.join(' | '));
  sjekk(errs.length === 0, 'innlogget: ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{
  const { ctx, page, skriv, errs } = await apne({ bredde: 375, profilStatus: 500 });
  await page.goto(URL0, { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
  sjekk(skriv.length === 0, '/profile 500: ingen skrivekall', skriv.join(' | '));
  sjekk(errs.length === 0, '/profile 500: ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
await br.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

// tools/render/fixtures/cdn-disk.mjs — CDN-filer (GSAP, Lenis, Google Fonts) fra disk i vaktene, ikke fra nettet ved hver lasting.
// Grunn (19.12.2026): funksjoner-ks ble rød i for-push fordi page.goto(…, networkidle) ventet over 30 s — én forespørsel mot en CDN
// hang. Det var nettet, ikke siden. Nå hentes hver URL én gang (Node fetch, 20 s grense, tre forsøk), lagres i .render-ut/cdn/ og
// serveres derfra; vakter som går samtidig deler lageret (skrives via midlertidig fil + rename). Fonte-CSS fra googleapis varierer
// med nettleseren, så nøkkelen tar med motoren.
//   import { cdnFraDisk, erCdn } from './fixtures/cdn-disk.mjs';
//   if (erCdn(u.hostname)) return cdnFraDisk(route);
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const LAGER = path.resolve(import.meta.dirname, '../../../.render-ut/cdn'); fs.mkdirSync(LAGER, { recursive: true });
const underveis = new Map();
export const erCdn = host => /(^|\.)cdnjs\.cloudflare\.com$|(^|\.)cdn\.jsdelivr\.net$|(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(host);

async function hent(url, ua) {
  let siste;
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: { 'user-agent': ua }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(r.status + ' ' + url);
      return { type: r.headers.get('content-type') || 'application/octet-stream', body: Buffer.from(await r.arrayBuffer()) };
    } catch (e) { siste = e; }
  }
  throw siste;
}

export async function cdnFraDisk(route) {
  const q = route.request(), url = q.url(), ua = q.headers()['user-agent'] || '';
  const motor = /AppleWebKit/.test(ua) && !/Chrome/.test(ua) ? 'webkit' : /Firefox/.test(ua) ? 'firefox' : 'chromium';
  const nokkel = crypto.createHash('sha1').update((url.includes('fonts.googleapis.com') ? motor + ' ' : '') + url).digest('hex');
  const fil = path.join(LAGER, nokkel), meta = fil + '.type';
  try {
    if (!fs.existsSync(fil)) {
      if (!underveis.has(nokkel)) underveis.set(nokkel, hent(url, ua).then(d => {
        const tmp = fil + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, d.body); fs.writeFileSync(meta, d.type); fs.renameSync(tmp, fil); }));
      await underveis.get(nokkel);
    }
    const cors = { 'access-control-allow-origin': '*' };
    return route.fulfill({ status: 200, contentType: fs.existsSync(meta) ? fs.readFileSync(meta, 'utf8') : undefined, headers: cors, body: fs.readFileSync(fil) });
  } catch (e) { return route.abort(); }   // nettet svarte ikke på tre forsøk: siden får en feil, vakta melder den
}

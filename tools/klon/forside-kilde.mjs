// tools/klon/forside-kilde.mjs — henter KILDEN til forsidens bookingklon fra dagens backend og lagrer den i
// tools/klon/kilde/forside/. Kjør når v2-malen i backend er endret; bygg så med `node tools/klon/forside.mjs --skriv`.
//
//   node tools/klon/forside-kilde.mjs        (backend-sti: BHQ_BACKEND, ellers standard — se fixtures/v2-fasit.mjs)
//
// Den ekte v2-sida rendres LOKALT med backendens egne fyll-funksjoner (fillV2 / fillBookV2) for demobarberen og kjøres
// i Chromium på 320 px. All /api besvares av mockene i v2-fasit.mjs; alt som ikke er localhost blokkeres. Aldri prod.
// Fire tilstander, slik en kunde går: forsiden med Skinfade valgt, dato + tid valgt, opplysninger, kvittering.
// Lagret = hele dokumentet etter at flyt-JS-en har rendret tilstanden, uten <script> (kilden skal bare leses).
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';
import { startV2Server, gaaTil, BACKEND } from '../render/fixtures/v2-fasit.mjs';

const UT = path.join(import.meta.dirname, 'kilde', 'forside');
fs.mkdirSync(UT, { recursive: true });
const W = 320, H = 693;
const srv = await startV2Server();
const browser = await chromium.launch();
const ute = [];
for (const tilstand of ['forside-valgt', 'tid', 'skjema', 'kvittering']) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  const feil = []; page.on('pageerror', e => feil.push(e.message));
  page.on('request', q => { if (!q.url().startsWith(srv.base)) ute.push(q.url()); });
  await gaaTil(page, srv.base, tilstand);
  if (feil.length) { console.error(`AVBRUTT ${tilstand}: ${feil.join('; ')}`); process.exit(1); }
  const html = await page.evaluate(() => { const d = document.documentElement.cloneNode(true); d.querySelectorAll('script').forEach(s => s.remove());
    return '<!DOCTYPE html>' + d.outerHTML; });
  fs.writeFileSync(path.join(UT, tilstand + '.html'), html);
  await page.screenshot({ path: path.join(UT, tilstand + '.png') });
  await page.close();
}
await browser.close(); srv.close();
let sha = '?'; try { sha = execSync('git -C "' + BACKEND + '" rev-parse --short HEAD').toString().trim(); } catch (_) {}
fs.writeFileSync(path.join(UT, 'KILDE.txt'), `Hentet ${new Date().toISOString().slice(0, 10)} fra backend ${sha} (lokal render, fillV2/fillBookV2, mocket /api).\n`);
console.log(`kilde skrevet til ${UT} (backend ${sha}); forespørsler utenfor den lokale serveren (blokkert): ${ute.length}`);

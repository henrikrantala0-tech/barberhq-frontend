// tools/render/pris-endret.mjs — «Prisene er endret» i Tjenester & tider (16.12.2026, gren info-story).
//
//   node tools/render/pris-endret.mjs        → .render-ut/pris-endret/*.png + ARK-tjenester.png
//
// Sjekker: lagret ny PRIS på en hovedtjeneste eller et tillegg → linja under hovedtjenestene («Prisene er endret» / «Si fra til
// kundene med en story.» / «Lag story»); IKKE ved nytt navn, ny varighet, ny tjeneste, feilet lagring eller upublisert side;
// «Lag story» åpner Lag story på Info → Priser med «Nye priser» på og fjerner linja; ut av fanen og tilbake → borte.
// Chromium 320/375 × mørk/lys + WebKit 375 (for-push kjører den i Docker). Alt mocket; ingen request når api.trybarberhq.com.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium, webkit } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { installerInfoMock } from './fixtures/info-story.mjs';
import { v2 } from './fixtures/billing.mjs';
import { lagArk } from './fixtures/ark.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/pris-endret');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html`;
const br = await chromium.launch(); let wk = null;
let feil = 0, ok = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d ? '  ' + String(d).slice(0, 300) : '')); } };
const TJ = { hoved: [{ name: 'Skinfade', description: '', price: 450, min: 30 }, { name: 'Klipp', description: '', price: 400, min: 30 }], tillegg: [{ name: 'Skjegg', description: '', price: 150, min: 15 }] };

async function apne({ bredde = 375, tema = 'dark', motor = 'chromium', billing = null, hoyde = 800 } = {}) {
  const nett = motor === 'webkit' ? (wk ||= await webkit.launch()) : br;
  const ctx = await nett.newContext({ viewport: { width: bredde, height: hoyde }, deviceScaleFactor: 2 });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage(), errs = [], puts = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('request', r => { if (r.method() === 'PUT' && /\/api\/dashboard\/services$/.test(r.url())) puts.push(r.postDataJSON()); });
  await installerDinSideMock(page, { tjenester: JSON.parse(JSON.stringify(TJ)), ...(billing ? { billing } : {}) });
  await installerInfoMock(page);
  await page.goto(URL0, { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
  await page.evaluate(() => switchPanel('tjenester')); await page.waitForSelector('#hovedList .tj-rad');
  return { ctx, page, errs, puts };
}
// Rediger rad i i lista l ('hovedList'|'tilleggList') og lagre med nye verdier
async function rediger(page, liste, i, { navn, pris, min } = {}) {
  await page.click(`#${liste} .tj-rad[data-i="${i}"] [data-tj="rediger"]`); await page.waitForSelector('#tjArk:not([hidden])');
  if (navn != null) await page.fill('#tjArkNavn', navn);
  if (pris != null) await page.fill('#tjArkPris', String(pris));
  if (min != null) await page.fill('#tjArkMin', String(min));
  await page.click('#tjArkLagre'); await page.waitForTimeout(400);
}
async function nyTjeneste(page) {
  await page.click('#addHoved'); await page.waitForSelector('#tjArk:not([hidden])');
  await page.fill('#tjArkNavn', 'Skjeggtrim'); await page.fill('#tjArkPris', '250'); await page.fill('#tjArkMin', '20');
  await page.click('#tjArkLagre'); await page.waitForTimeout(400);
}
const linje = page => page.evaluate(() => { const e = document.getElementById('endring-priser'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ').trim() : null; });
const bilder = [];

// ── 1. Publisert side, 375 mørk ──
{
  const { ctx, page, errs, puts } = await apne();
  sjekk(await linje(page) === null, 'før endring: ingen linje');
  await rediger(page, 'hovedList', 0, { navn: 'Skinfade deluxe' });
  sjekk(puts.length === 1 && await linje(page) === null, 'nytt navn: ingen linje');
  await rediger(page, 'hovedList', 0, { min: 45 });
  sjekk(puts.length === 2 && await linje(page) === null, 'ny varighet: ingen linje');
  await nyTjeneste(page);
  sjekk(puts.length === 3 && await linje(page) === null, 'ny tjeneste (med pris): ingen linje');
  await rediger(page, 'hovedList', 1, { pris: 420 });
  sjekk(puts.length === 4 && await linje(page) === 'Prisene er endret Si fra til kundene med en story. Lag story', 'ny pris på en hovedtjeneste: linja med tekst og «Lag story»', await linje(page));
  const plass = await page.evaluate(() => { const e = document.getElementById('endring-priser'); return e.previousElementSibling.id + ' → ' + (e.nextElementSibling && e.nextElementSibling.className); });
  sjekk(plass === 'addHoved → svc-divider', 'linja står under hovedtjenestene (før Tillegg)', plass);
  await page.screenshot({ path: `${OUT}/a-linje-375-mork.png` });
  // «Lag story» → Info → Priser, «Nye priser» på; linja borte
  await page.click('#endring-priser .endring-knapp');
  await page.waitForFunction(() => { try { return !!document.getElementById('storyFrame').contentDocument.querySelector('#innhold[data-kort]'); } catch (_) { return false; } }, null, { timeout: 20000 }).catch(() => {});
  const s = await page.evaluate(() => ({ vis: document.getElementById('storyOverlay').classList.contains('vis'), info: document.querySelector('.story-type [data-type="info"]')?.getAttribute('aria-checked'),
    fane: document.querySelector('.story-info-faner [aria-selected="true"]')?.dataset.kort, nye: document.getElementById('stNye')?.checked, src: decodeURIComponent(document.getElementById('storyFrame').getAttribute('src') || '') }));
  sjekk(s.vis && s.info === 'true' && s.fane === 'priser' && s.nye === true && s.src.includes('kort=priser&variant=nye'), '«Lag story»: Lag story på Info → Priser med «Nye priser» på', JSON.stringify(s));
  await page.click('#storyX');
  sjekk(await linje(page) === null, 'brukt: linja er borte');
  // Tillegg: ny pris → linja igjen; ut av fanen → borte
  await rediger(page, 'tilleggList', 0, { pris: 175 });
  sjekk(await linje(page) !== null, 'ny pris på et tillegg: linja');
  await page.evaluate(() => switchPanel('oversikt')); await page.waitForTimeout(200); await page.evaluate(() => switchPanel('tjenester')); await page.waitForTimeout(300);
  sjekk(await linje(page) === null, 'ut av fanen og tilbake: linja er borte');
  // Feilet lagring: ingen linje
  await page.route(u => /\/api\/dashboard\/services$/.test(u), r => r.request().method() === 'PUT' ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Kunne ikke lagre."}' }) : r.fallback());
  await rediger(page, 'hovedList', 0, { pris: 999 });
  sjekk(await linje(page) === null && await page.isVisible('#tjArk'), 'lagringen feiler: ingen linje (arket står med feilen)');
  sjekk(errs.length === 0, '1 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 2. Ikke publisert: ingen linje ──
{
  const { ctx, page, errs } = await apne({ billing: v2({ page_status: 'forhandsvist', publisert_at: null }) });
  await rediger(page, 'hovedList', 0, { pris: 500 });
  sjekk(await linje(page) === null, 'upublisert side: ingen linje ved ny pris');
  sjekk(errs.length === 0, '2 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 3. Bilder 320/375 × mørk/lys + WebKit 375 ──
for (const [bredde, tema, motor = 'chromium'] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light'], [375, 'dark', 'webkit']]) {
  const T = `${motor === 'webkit' ? 'WebKit ' : ''}${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`;
  const { ctx, page, errs } = await apne({ bredde, tema, motor, hoyde: 1100 });
  await rediger(page, 'hovedList', 0, { pris: 480 });
  sjekk(await linje(page) !== null, `${T}: linja etter ny pris`);
  const r = await page.evaluate(() => { const e = document.getElementById('endring-priser'), kn = e.querySelector('.endring-knapp'); kn.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = kn.getBoundingClientRect(), t = e.querySelector('.endring-tekst').getBoundingClientRect();
    // trykkflaten slik fingeren møter den: piksler loddrett gjennom midten der trykket treffer knappen (synlig 40 px + usynlig ::after)
    let flate = 0; for (let y = Math.floor(b.top) - 12; y < b.bottom + 12; y++) { const x = document.elementFromPoint(b.left + b.width / 2, y + .5); if (x && (x === kn || kn.contains(x))) flate++; }
    return { knappH: Math.round(b.height), flate, knappHoyre: Math.round(b.right), overlapp: t.right > b.left + 1, bredde: innerWidth, sw: document.documentElement.scrollWidth }; });
  sjekk(r.knappH >= 40 && r.flate >= 44 && r.knappHoyre <= r.bredde && !r.overlapp && r.sw <= r.bredde, `${T}: knappen 40 px med trykkflate på 44 px, innenfor skjermen, ingen overlapp`, JSON.stringify(r));
  await page.evaluate(() => document.getElementById('endring-priser').scrollIntoView({ block: 'center' })); await page.mouse.move(0, 0);
  const fil = `${OUT}/linje-${motor === 'webkit' ? 'webkit-' : ''}${bredde}-${tema === 'light' ? 'lys' : 'mork'}.png`;
  await page.screenshot({ path: fil }); bilder.push({ fil, tekst: `Etter ny pris (${T})` });
  sjekk(errs.length === 0, `${T}: ingen JS-feil`, errs.join(' | '));
  await ctx.close();
}
console.log('ark: ' + await lagArk(br, { tittel: 'Tjenester & tider — «Prisene er endret»', bilder, ut: `${OUT}/ARK-tjenester.png`, kolonner: 5 }));
await br.close(); if (wk) await wk.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

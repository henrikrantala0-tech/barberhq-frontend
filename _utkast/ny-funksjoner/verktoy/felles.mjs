// Felles for verktøyene til utkastet: lokal server for site/, nettleser med blokkerte kall ut, og kontaktark.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, webkit } from 'playwright'; import sharp from 'sharp';
import { cdnFraDisk, erCdn } from '../../../tools/render/fixtures/cdn-disk.mjs';
export const REPO = path.resolve(import.meta.dirname, '../../..');
export const UT = path.join(REPO, '.render-ut/ny-funksjoner'); fs.mkdirSync(UT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
export async function startServer(port = 0, rot = path.join(REPO, 'site')) {
  const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
    const f = u.startsWith('/_utkast/') || u.startsWith('/site/') || u.startsWith('/.render-ut/') ? path.join(REPO, u) : path.join(rot, u);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end('404'); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); });
  await new Promise(r => s.listen(port, r)); return { base: `http://localhost:${s.address().port}`, stopp: () => s.close() };
}
export async function apne({ motor = 'chromium', w = 375, h = 812, opt = {}, dpr = 1 } = {}) {
  const b = await (motor === 'webkit' ? webkit : chromium).launch(); const mobil = w < 700;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mobil, hasTouch: mobil, ...opt });
  const page = await ctx.newPage(); const logg = { feil: [], ute: [], mangler: [] };
  page.on('pageerror', e => logg.feil.push(e.message)); page.on('response', r => { if (r.status() === 404) logg.mangler.push(r.url()); });
  await page.route('**/*', r => { const u = new URL(r.request().url());
    if (u.hostname === 'localhost' && !u.pathname.startsWith('/api/')) return r.continue();
    if (u.protocol === 'data:' || u.protocol === 'blob:') return r.continue();
    if (erCdn(u.hostname)) return cdnFraDisk(r);
    if (/\/api\/dashboard\/session$/.test(u.pathname)) return r.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
    logg.ute.push(r.request().method() + ' ' + u.href); return r.abort(); });
  return { b, ctx, page, logg };
}
export async function ark(bilder, ut, { kol = 8, bredde = 200, luft = 8 } = {}) {
  const r = await Promise.all(bilder.map(b => sharp(b).resize(bredde).toBuffer({ resolveWithObject: true }))); const h = Math.max(...r.map(x => x.info.height));
  const rader = Math.ceil(r.length / kol);
  await sharp({ create: { width: kol * (bredde + luft) + luft, height: rader * (h + luft) + luft, channels: 3, background: '#5a5a5a' } })
    .composite(r.map((x, i) => ({ input: x.data, left: luft + (i % kol) * (bredde + luft), top: luft + Math.floor(i / kol) * (h + luft) }))).png().toFile(ut);
}

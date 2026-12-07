// tools/forside/sidevekt.mjs — hva en forside laster: antall forespørsler og byte (overført og dekodet), delt på type, og de
// viktigste ytelsestallene, målt med Chromium på en strupet mobil (Lighthouse er ikke installert i repoet; tallene er
// «tilsvarende», ikke en Lighthouse-score).
//   node tools/forside/sidevekt.mjs <html-fil> [<html-fil> …]      filene må ligge i (eller legges inn som) site/no/<navn>
//   node tools/forside/sidevekt.mjs site/no/index.html C:/sti/til/gammel-index.html
// En fil utenfor site/no/ serveres som om den lå i site/no/ (relative stier til bilder og video virker da som i prod).
// Måler: (1) første visning øverst på siden, uten scroll — det brukeren betaler for å se siden; (2) etter at hele siden er
// rullet gjennom (lat lasting). Mobil: 390 × 844, DPR 3, CPU 4× tregere, nett 1,6 Mbit/s ned / 750 kbit/s opp / 150 ms (omtrent
// Lighthouse sin «slow 4G»). Fonter og CDN hentes fra nettet; api.trybarberhq.com besvares lokalt (401).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const REPO = path.resolve(import.meta.dirname, '../..'), NO = path.join(REPO, 'site/no');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.json': 'application/json', '.ico': 'image/x-icon' };
const filer = process.argv.slice(2).map(f => path.resolve(f)); if (!filer.length) { console.error('Oppgi minst én html-fil.'); process.exit(1); }
const ekstra = new Map(filer.filter(f => path.dirname(f) !== NO).map((f, i) => ['/no/__maal' + i + '.html', f]));
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = ekstra.get(u) || path.join(REPO, 'site', u);
  fs.stat(f, (e, st) => { if (e || !st.isFile()) { r.writeHead(404); r.end('404'); return; }
    const type = MIME[path.extname(f)] || 'application/octet-stream', omr = q.headers.range && /bytes=(\d+)-(\d*)/.exec(q.headers.range);
    if (omr) { const a = +omr[1], b = omr[2] ? +omr[2] : st.size - 1; r.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1 }); fs.createReadStream(f, { start: a, end: b }).pipe(r); }
    else { r.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes' }); fs.createReadStream(f).pipe(r); } }); });
await new Promise(r => server.listen(0, r)); const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch(); const kb = n => (n / 1024).toFixed(0).padStart(6) + ' KB';
const ut = {};
for (const fil of filer) {
  const url = base + ([...ekstra].find(([, f]) => f === fil) || ['/no/' + path.basename(fil)])[0];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await page.route('**/api.trybarberhq.com/**', r => r.fulfill({ status: 401, contentType: 'application/json', body: '{}' }));
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const req = new Map(); cdp.on('Network.responseReceived', e => req.set(e.requestId, { url: e.response.url, type: e.type, mime: e.response.mimeType, overfort: 0 }));
  cdp.on('Network.loadingFinished', e => { const r = req.get(e.requestId); if (r) r.overfort = e.encodedDataLength; });
  cdp.on('Network.dataReceived', e => { const r = req.get(e.requestId); if (r && !r.ferdig) r.delvis = (r.delvis || 0) + e.encodedDataLength; });
  await page.addInitScript(() => { window.__lcp = 0; window.__cls = 0;
    new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  const t0 = Date.now(); await page.goto(url, { waitUntil: 'load', timeout: 180000 }); const last = Date.now() - t0;
  await page.waitForTimeout(6000);   // det siden henter av seg selv etter «load» (video, lat lasting øverst)
  const sum = () => { const g = {}; let tot = 0, n = 0; for (const r of req.values()) { const b = r.overfort || r.delvis || 0, t = /font/.test(r.mime) || r.type === 'Font' ? 'fonter' : r.type === 'Image' ? 'bilder' : r.type === 'Media' ? 'video' : r.type === 'Script' ? 'skript' : r.type === 'Stylesheet' ? 'stil' : r.type === 'Document' ? 'html' : 'annet'; g[t] = (g[t] || 0) + b; tot += b; n++; } return { n, tot, g }; };
  const forst = sum(), m = await page.evaluate(() => { const nav = performance.getEntriesByType('navigation')[0], fcp = performance.getEntriesByName('first-contentful-paint')[0];
    return { fcp: fcp ? Math.round(fcp.startTime) : null, lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(3), dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd), dom: document.querySelectorAll('*').length, hoyde: document.documentElement.scrollHeight,
      tbt: Math.round(performance.getEntriesByType('longtask').reduce((a, e) => a + Math.max(0, e.duration - 50), 0)) }; });
  const hoyde = m.hoyde; for (let y = 0; y < hoyde; y += 400) { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(250); } await page.waitForTimeout(5000);
  const alt = sum(), htmlKb = fs.statSync(fil).size;
  ut[fil] = { forst, alt, m, htmlKb, last };
  console.log(`\n${path.relative(REPO, fil)}  (html-fila ${kb(htmlKb).trim()}, ${m.dom} elementer, siden er ${hoyde} px høy på 390 px)`);
  console.log(`  første visning: ${forst.n} forespørsler, ${kb(forst.tot).trim()} overført  ·  ` + Object.entries(forst.g).sort((a, b) => b[1] - a[1]).map(([t, b]) => t + ' ' + kb(b).trim()).join(' · '));
  console.log(`  hele siden rullet gjennom: ${alt.n} forespørsler, ${kb(alt.tot).trim()} overført  ·  ` + Object.entries(alt.g).sort((a, b) => b[1] - a[1]).map(([t, b]) => t + ' ' + kb(b).trim()).join(' · '));
  console.log(`  strupet mobil: første innhold (FCP) ${m.fcp} ms · største innhold (LCP) ${m.lcp} ms · DOMContentLoaded ${m.dcl} ms · load ${m.load} ms · layoutforskyvning (CLS) ${m.cls}`);
  await ctx.close();
}
await browser.close(); server.close();
fs.mkdirSync(path.join(REPO, '.render-ut/forside'), { recursive: true }); fs.writeFileSync(path.join(REPO, '.render-ut/forside/sidevekt.json'), JSON.stringify(ut, null, 1));

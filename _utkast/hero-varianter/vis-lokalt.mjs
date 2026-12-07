// Lokal forhåndsvisning av hero-utkastet: node _utkast/hero-varianter/vis-lokalt.mjs [--wifi]
//   uten --wifi: bare denne PC-en (http://127.0.0.1:4810/)
//   med  --wifi: også fra mobilen på samme wifi (http://<PC-ens IP>:4810/)
// Serverer KUN utkastmappa, site/ og .render-ut/ (skjermbildene) — resten av repoet gir 404. Bare lesing, ingen API.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const ROT = path.resolve(import.meta.dirname, '../..');
const TILLATT = ['/_utkast/hero-varianter/', '/site/', '/.render-ut/'];
const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg', '.woff2':'font/woff2' };
const VERT = process.argv.includes('--wifi') ? '0.0.0.0' : '127.0.0.1';
http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/') { r.writeHead(302, { Location: '/_utkast/hero-varianter/' }); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.normalize(path.join(ROT, p));
  if (!f.startsWith(ROT) || !TILLATT.some(t => p.startsWith(t)) || p.includes('..')) { r.writeHead(404); return r.end('404'); }
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); });
}).listen(4810, VERT, () => console.log(`klar: http://${VERT === '0.0.0.0' ? '<PC-ens IP>' : '127.0.0.1'}:4810/_utkast/hero-varianter/`));

// Draft av Funksjoner-siden til telefonen. Den skal aldri nå prod.
//   node draft.mjs bygg <tom mappe UTENFOR repoet>   lager kopien og sjekker den lokalt. Rødt = ingen opplasting.
//   node draft.mjs sjekk <https://…netlify.app>      samme sjekk mot den opplastede draften
// Last opp fra mappa selv:  netlify deploy --no-build --dir . --site <id>   (aldri --prod)
// Mappa må ligge utenfor repoet: Netlify CLI leser netlify.toml fra git-rota, og reglene der sender /api/* videre til prod.
// Kopien har bare Funksjoner-siden. Alle andre lenker gir «ikke med i utkastet», så ingen havner i den ekte onboardingen.
import fs from 'node:fs'; import path from 'node:path'; import { chromium, webkit } from 'playwright'; import { startServer, REPO, UT } from './felles.mjs';
const [hva, mål] = process.argv.slice(2), NO = path.join(REPO, 'site/no'); let rødt = 0;
const sjekk = (navn, ok, d = '') => { if (!ok) rødt++; console.log((ok ? '  ok   ' : '  RØD  ') + navn + (ok || !d ? '' : ' — ' + JSON.stringify(d))); };
const filer = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? filer(path.join(d, e.name)) : [path.join(d, e.name)]);

function bygg(ut) {
  if (!path.relative(REPO, ut).startsWith('..') && !path.isAbsolute(path.relative(REPO, ut))) throw new Error('mappa må ligge utenfor repoet');
  for (let d = ut; d !== path.dirname(d); d = path.dirname(d)) if (['.git', 'netlify.toml'].some(f => fs.existsSync(path.join(d, f)))) throw new Error('fant .git eller netlify.toml i ' + d);
  if (fs.existsSync(ut) && fs.readdirSync(ut).length) throw new Error('mappa er ikke tom: ' + ut);
  fs.mkdirSync(path.join(ut, 'no'), { recursive: true });
  for (const d of ['funksjoner-film', 'icons', 'logo']) fs.cpSync(path.join(NO, d), path.join(ut, 'no', d), { recursive: true });
  let t = fs.readFileSync(path.join(NO, 'funksjoner.html'), 'utf8').replace(/\r\n/g, '\n');
  const i = t.lastIndexOf('<script>\n/* «Mitt dashbord»'), j = t.indexOf('</script>', i); if (i < 0) throw new Error('fant ikke innloggingssjekken');
  t = t.slice(0, i) + t.slice(j + 9);
  t = t.replace(/[ \t]*<link rel="canonical"[^>]*>\n/, '').replace(/[ \t]*<meta (?:property="og:|name="twitter:)[^>]*>\n/g, '').replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n<meta name="robots" content="noindex">');   // canonical ville gitt prod-lenken når siden deles fra Safari
  fs.writeFileSync(path.join(ut, 'no/funksjoner.html'), t);
  const side = (tittel, inn, hode = '') => `<!DOCTYPE html><html lang="no"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">${hode}<title>${tittel}</title><style>body{margin:0;min-height:100svh;display:grid;place-content:center;gap:14px;padding:24px;background:#0a0a0a;color:#fff;font:17px/1.5 Inter,system-ui,sans-serif;text-align:center}a{color:#7fabff}</style><body>${inn}</body></html>`;
  fs.writeFileSync(path.join(ut, 'index.html'), side('Utkast', '<a href="/no/funksjoner.html">Åpne Funksjoner-siden</a>', '<meta http-equiv="refresh" content="0;url=/no/funksjoner.html">'));
  fs.writeFileSync(path.join(ut, '404.html'), side('Ikke med i utkastet', '<b>Denne siden er ikke med i utkastet.</b><a href="/no/funksjoner.html">Tilbake til Funksjoner</a>'));
  fs.writeFileSync(path.join(ut, '_headers'), "/*\n  X-Robots-Tag: noindex\n  Content-Security-Policy: default-src 'self' 'unsafe-inline' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'none'; form-action 'none'; frame-src 'none'\n");
  const alle = filer(ut), tekst = alle.filter(f => /\.(html|js|css|json|webmanifest|svg)$|_headers$/.test(f)).map(f => [path.relative(ut, f), fs.readFileSync(f, 'utf8')]);
  const treff = re => tekst.filter(([, t]) => re.test(t)).map(([f]) => f);
  sjekk('ingen adresse til API-et eller backend', !treff(/api\.trybarberhq|railway\.app/i).length, treff(/api\.trybarberhq|railway\.app/i));
  sjekk('ingen kode som kan ringe ut', !treff(/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|serviceWorker/).length, treff(/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|serviceWorker/));
  sjekk('ingen lenke til prod', !treff(/(?:href|src|action|content)="https?:\/\/(?:[\w-]+\.)*trybarberhq/i).length, treff(/(?:href|src|action|content)="https?:\/\/(?:[\w-]+\.)*trybarberhq/i));
  sjekk('ingen ruting, funksjoner eller andre sider', !alle.some(f => /_redirects$|netlify\.toml$|\.netlify|functions/.test(path.relative(ut, f))) && alle.filter(f => f.endsWith('.html')).length === 3, alle.filter(f => f.endsWith('.html')).map(f => path.relative(ut, f)));
  for (const f of ['film.js', 'film.css']) sjekk(f + ' er lik den på grenen', fs.readFileSync(path.join(ut, 'no/funksjoner-film', f)).equals(fs.readFileSync(path.join(NO, 'funksjoner-film', f))));
  console.log(`  ${alle.length} filer, ${Math.round(alle.reduce((a, f) => a + fs.statSync(f).size, 0) / 1024)} kB`);
}

async function nettleser(base, live) {
  const ok = h => h === new URL(base).hostname || h === 'fonts.googleapis.com' || h === 'fonts.gstatic.com';
  await Promise.all([[chromium, 'chromium', 375, 812], [webkit, 'webkit', 393, 852]].map(async ([motor, navn, w, h]) => {
    const b = await motor.launch(), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'nb-NO' }), page = await ctx.newPage(), ute = [], feil = [], borte = [], egne = [];
    await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (!/^https?:$/.test(u.protocol)) return r.continue(); if (!ok(u.hostname)) { ute.push(u.href); return r.abort(); } if (/^\/(api|book|a|r|verv|images|lojalitet|avmeld)\//.test(u.pathname)) { egne.push(u.pathname); return r.abort(); } return r.continue(); });
    page.on('pageerror', e => feil.push(e.message)); page.on('response', r => { if (r.status() >= 400) borte.push(r.status() + ' ' + r.url()); });
    const svar = await page.goto(base + '/no/funksjoner.html'); await page.waitForFunction(() => window.bhqFilm, null, { timeout: 15000 }); await page.evaluate(() => document.fonts.ready);
    if (live) sjekk(navn + ': sperren mot kall ut er på (connect-src none), og siden er noindex', /connect-src 'none'/.test(svar.headers()['content-security-policy'] || '') && /noindex/.test(svar.headers()['x-robots-tag'] || ''), svar.headers()['content-security-policy']);
    const H = await page.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y <= H; y += h * .45) { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(120); }
    await page.evaluate(() => scrollTo(0, bhqFilm.y(2.8))); await page.waitForFunction(() => bhqFilm.framme()); await page.tap('.segs [data-p="uke"]'); await page.waitForFunction(() => document.querySelector('#tKunder').textContent.trim() === '46', null, { timeout: 5000 }).catch(() => {});
    sjekk(navn + ': filmen går, og «Siste uke» kan trykkes på', await page.evaluate(() => document.documentElement.classList.contains('film-klar') && document.querySelector('#tKunder').textContent.trim() === '46'));
    const mangler = () => ({ inter: document.fonts.check('700 20px Inter'), bilder: [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src), bredde: [document.documentElement.scrollWidth, innerWidth] });
    await page.waitForFunction(() => document.fonts.check('700 20px Inter') && [...document.images].every(i => i.complete && i.naturalWidth), null, { timeout: 10000 }).catch(() => {}); const m = await page.evaluate(mangler);
    sjekk(navn + ': Inter er lastet, alle bilder vises, ingen sideveis scroll', m.inter && !m.bilder.length && m.bredde[0] <= m.bredde[1], m);
    if (live) await page.screenshot({ path: path.join(UT, `draft-${navn}.png`) });
    sjekk(navn + ': ingen 404 eller sidefeil', !borte.length && !feil.length, [borte, feil]);
    const lenker = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.href.split('#')[0]))].filter(h => h.startsWith(location.origin) && !/\/funksjoner(\.html)?$/.test(h)));
    const res = await Promise.all(lenker.map(async l => { const r = await ctx.request.get(l, { maxRedirects: 0 }); return [new URL(l).pathname, r.status(), /ikke med i utkastet/.test(await r.text())]; }));
    sjekk(`${navn}: de ${lenker.length} andre lenkene gir «ikke med i utkastet»`, lenker.length > 5 && res.every(r => r[1] === 404 && (r[2] || !live)), res);
    if (live) { const r = await ctx.request.get(base + '/en', { maxRedirects: 0 }); sjekk(navn + ': reglene i netlify.toml er ikke med (/en gir 404, ikke 301), så /api/* går ingen steder', r.status() === 404, r.status()); }
    sjekk(navn + ': ingen kall ut, bare siden selv og fontene', !ute.length && !egne.length, [...ute, ...egne]); await b.close();
  }));
}

if (hva === 'bygg') { const ut = path.resolve(mål); bygg(ut); const s = await startServer(0, ut); await nettleser(s.base, false); s.stopp(); }
else if (hva === 'sjekk' && /^https:\/\/[\w-]+\.netlify\.app$/.test(mål || '')) await nettleser(mål, true);
else { console.error('bruk: node draft.mjs bygg <mappe> | sjekk <https://….netlify.app>'); process.exit(2); }
console.log(rødt ? rødt + ' RØDE: ikke last opp' : 'alt grønt'); process.exit(rødt ? 1 : 0);

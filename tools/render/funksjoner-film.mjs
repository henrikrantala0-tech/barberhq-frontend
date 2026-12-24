// tools/render/funksjoner-film.mjs — filmen på funksjoner.html («Følg én time», ny 24.12.2026).
//
// Siden er ett lerret som står fast mens scrollen styrer alt (site/no/funksjoner-film/film.js). Kravene her er at den VIRKER;
// hvordan den ser ut, er fritt å endre. Exit 1 ved avvik. Chromium og WebKit, 320 × 568, 375 × 812, 768 × 1024 og 1280 × 800:
//   1. Samme scrollposisjon gir samme bilde, uansett vei dit: sakte ned, rett hopp, tilbake nedenfra og reload midt i scenen.
//   2. Ingen vannrett overflyt noe sted, ingen JS-feil, ingen manglende filer, ingen kall ut bortsett fra menyens sesjonssjekk.
//   3. Hver scene har overskriften sin synlig, innenfor skjermen og ikke under menyen. Aldri to overskrifter oppå hverandre.
//   4. «Kom i gang gratis» kan trykkes på slutten og går til kom-i-gang.html. Får knappen fokus fra tastaturet, går siden dit.
//   5. Redusert bevegelse, uten JS, svært lav skjerm og når film.js ikke lastes: vanlige seksjoner, all tekst synlig.
//   6. Å snu telefonen midt i filmen holder deg i samme scene.
//   7. Hele siden er under halvparten så lang som den gamle på 375 px (11 343 px).
// Statisk: tekstene i filmen er produktets egne (SMS-malene i backend, varselet, delingsteksten i dashbordet), tallene i stolpene
// stemmer med hverandre, og siden sier ikke det den ikke skal.
// Ankeret #fa-kunder-tilbake: funksjoner-anker.mjs.   node tools/render/funksjoner-film.mjs [--motor chromium|webkit]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, webkit } from 'playwright'; import sharp from 'sharp';
import { cdnFraDisk, erCdn } from './fixtures/cdn-disk.mjs';

const REPO = path.resolve(import.meta.dirname, '../..'), SITE = path.join(REPO, 'site'), OUT = path.join(REPO, '.render-ut/funksjoner-film'); fs.mkdirSync(OUT, { recursive: true });
const les = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const html = les(path.join(SITE, 'no/funksjoner.html')), js = les(path.join(SITE, 'no/funksjoner-film/film.js')), css = les(path.join(SITE, 'no/funksjoner-film/film.css'));
const sjekker = [], sjekk = (navn, ok, d = '') => sjekker.push({ navn, ok: !!ok, d: typeof d === 'string' ? d : JSON.stringify(d) });
const SLUTT = +js.match(/SLUTT = ([\d.]+)/)[1], GAMMEL = 11343;
const HVILE = [['hero', 0], ['side', .55], ['varsel', 1.36], ['kal', 2.0], ['tall', 2.88], ['story', 3.28], ['sms', 3.70], ['reb', 4.20], ['vinn', 4.60], ['verv', 5.15], ['lojal', 5.67], ['plan', SLUTT]];

// ── Statisk ──
{ const synlig = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  sjekk('ingen «gratisversjon», «booker selv», tankestreker eller andre ord siden ikke skal ha', !/gratisversjon|booker selv|selvbooking| [–—] /i.test(synlig.replace(/Funksjoner – BarberHQ/g, '')), (synlig.match(/.{20}(gratisversjon|booker selv|selvbooking| [–—] ).{20}/i) || [''])[0]);
  sjekk('bare Inter, ingen bibliotek utenfra', !/family=(?!Inter)/.test(html) && !/<script[^>]+src="http/.test(html) && !/gsap|lenis/i.test(html + js));
  sjekk('ingen scroll-behavior:smooth', !/scroll-behavior\s*:\s*smooth/.test(html + css));
  const tall = [...js.match(/var DAGER = \[([\s\S]*?)\];/)[1].matchAll(/\['\S+', (\d+), (\d+)\]/g)].map(m => [+m[1], +m[2]]), dag = [...js.match(/var DAG = \[([\s\S]*?)\];/)[1].matchAll(/\[(\d+), (\d+), '([^']+)', '([^']+)'/g)];
  const pris = { Skinfade: 350, Saksklipp: 399, BarneKlipp: 300, 'Skinfade + Skjegg': 500 }, sum = i => tall.reduce((a, d) => a + d[i], 0), dagKr = dag.reduce((a, d) => a + pris[d[4]], 0);
  sjekk('stolpene: summen er tallene som står i teksten', html.includes(`id="tKunder">${sum(0)}<`) && html.includes(`id="tKr">${String(sum(1)).replace(/\B(?=(\d{3})+$)/g, ' ')}<`), { kunder: sum(0), kr: sum(1) });
  sjekk('stolpene: siste dag er dagen i kalenderen (antall og kroner)', tall.at(-1)[0] === dag.length && tall.at(-1)[1] === dagKr, { stolpe: tall.at(-1), kalender: [dag.length, dagKr] });
  sjekk('kalenderen: ingen timer oppå hverandre', dag.every((d, i) => !i || +d[1] >= +dag[i - 1][2]));
  const dash = les(path.join(SITE, 'no/dashboard.html')); sjekk('verving: teksten kunden deler er dashbordets', dash.includes("'Bruk denne lenken og få '+p+'% hos '+shop+': '+lenke") && html.includes('Bruk denne lenken og få 15% hos Grand Barber: '));
  // Backend: ved siden av repoet, eller ved siden av hovedrepoet når vakta kjører fra et arbeidstre
  const be = [path.resolve(REPO, '../barberhq-backend/barberhq-backend/src/lib')].find(p => fs.existsSync(p));
  if (!be) sjekk('backend-repoet finnes (tekstene sjekkes mot malene)', false, 'fant ikke ../barberhq-backend');
  else { sjekk('påminnelsen er SMS-malen i backend', les(path.join(be, 'smsMaler.js')).includes('Minner om timen din hos ${shop} ${naar} kl ${tid}.') && html.includes('Hei Jonas! Minner om timen din hos Grand Barber i morgen kl 15:00.') && js.includes('Minner om timen din hos Grand Barber i morgen kl 15:00.'));
    sjekk('rebookingen er SMS-malen i backend', les(path.join(be, 'smsRunner.js')).includes('Klar for ny time hos ${shop}? ${bookUrl}') && html.includes('Hei Jonas! Klar for ny time hos Grand Barber? ') && js.includes('Klar for ny time hos Grand Barber? '));
    sjekk('varselet er push-varselet i backend', les(path.join(be, 'pushVarsel.js')).includes("ny: 'Ny booking'") && html.includes('Jonas, fredag 15:00, Skinfade') && js.includes('Jonas, fredag 15:00, Skinfade')); } }

// ── I nettleseren ──
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(SITE, u), (e, b) => { if (e) { r.writeHead(404); return r.end('404'); } r.writeHead(200, { 'Content-Type': MIME[path.extname(u)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); });
await new Promise(r => server.listen(0, r)); const SIDE = `http://localhost:${server.address().port}/no/funksjoner.html`;
async function ny(b, w, h, opt = {}, utenFilm = false) {
  const mobil = w < 760, ctx = await b.newContext({ viewport: { width: w, height: h }, ...(mobil ? { isMobile: true, hasTouch: true } : {}), ...opt }), page = await ctx.newPage(), feil = [];
  page.on('pageerror', e => feil.push(e.message)); page.on('response', r => { if (r.status() === 404) feil.push('404 ' + r.url()); });
  await page.route('**/*', r => { const u = new URL(r.request().url()); if (utenFilm && u.pathname.endsWith('/film.js')) return r.abort();
    if (erCdn(u.hostname)) return cdnFraDisk(r); if (/\/api\/dashboard\/session$/.test(u.pathname)) return r.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
    if (u.hostname === 'localhost') return r.continue(); feil.push('ut: ' + r.request().method() + ' ' + u.href); return r.abort(); });
  return { ctx, page, feil };
}
const klar = async page => { await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(350); };
// Ferdig når filmen selv sier at utjevningen har nådd scrollposisjonen, og det er tegnet
const stille = page => page.evaluate(() => new Promise(ok => { let y = -1, n = 0; const f = () => { if (scrollY === y && window.bhqFilm.framme()) n++; else n = 0; y = scrollY; n > 5 ? ok() : requestAnimationFrame(f); }; f(); }));
const til = (page, t) => page.evaluate(([t, S]) => { const U = parseFloat(document.documentElement.style.getPropertyValue('--spor')) / S; scrollTo(0, document.getElementById('film').offsetTop + t * U); }, [t, SLUTT]);
// Hva som står på skjermen: stilen på hvert synlige element. Skal være helt lik. Bildene sammenlignes i tredels størrelse, for Chromium
// tegner tekstkanter en halv piksel ulikt på lag som har vært flyttet, også når alt står på nøyaktig samme sted.
const stil = page => page.evaluate(() => [...document.querySelectorAll('#lerret, #lerret *')].filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map(e => e.tagName + e.id + '.' + (e.getAttribute('class') || '') + ' ' + (e.getAttribute('style') || '')).join('\n'));
async function ulik(a, c) { const [x, y] = await Promise.all([a, c].map(async b => { const m = await sharp(b).metadata(); return sharp(b).resize(Math.round(m.width / 3)).removeAlpha().raw().toBuffer(); })); if (x.length !== y.length) return 1; let n = 0; for (let i = 0; i < x.length; i += 3) if (Math.abs(x[i] - y[i]) > 30 || Math.abs(x[i + 1] - y[i + 1]) > 30 || Math.abs(x[i + 2] - y[i + 2]) > 30) n++; return n / (x.length / 3); }
const scenen = (page, navn) => page.evaluate(navn => { const nav = document.getElementById('nav').getBoundingClientRect().bottom, alle = [...document.querySelectorAll('.sc')].map(s => { const l = [...s.querySelectorAll('.tx .l')], r = l.map(e => { const m = e.getBoundingClientRect(), i = e.firstElementChild.getBoundingClientRect(); return Math.max(0, Math.min(m.bottom, i.bottom) - Math.max(m.top, i.top)) / i.height; }), b = s.querySelector('.tx').getBoundingClientRect(); return { n: s.dataset.sc, syn: Math.min(...r), noe: Math.max(...r), topp: b.top, bunn: b.bottom, v: b.left, h: Math.max(...l.map(e => e.firstElementChild.getBoundingClientRect().right)) }; });
  const m = alle.find(a => a.n === navn); return { ...m, andre: alle.filter(a => a.n !== navn && a.noe > .02).map(a => a.n), nav, vh: innerHeight, vw: innerWidth, over: document.documentElement.scrollWidth - innerWidth }; }, navn);

const FLATER = [[320, 568], [375, 812], [768, 1024], [1280, 800]], valg = process.argv[process.argv.indexOf('--motor') + 1];
async function flate(b, w, h) {
  const M = `${b.browserType().name()} ${w}×${h}`, { ctx, page, feil } = await ny(b, w, h); await page.goto(SIDE); await klar(page);
  const hoyde = await page.evaluate(() => document.documentElement.scrollHeight); if (w === 375) sjekk(M + ': hele siden er under halvparten av den gamle', hoyde < GAMMEL / 2, `${hoyde} px`);
  const ned = {}, stiler = {}, scener = [], over = [];   // sakte ned, med stopp i hver scene
  let t0 = 0; for (const [n, t] of HVILE) { for (let k = 1; k <= 5; k++) { await til(page, t0 + (t - t0) * k / 5); await page.waitForTimeout(24); over.push(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)); } t0 = t; await stille(page); ned[n] = await page.screenshot(); stiler[n] = await stil(page); scener.push(await scenen(page, n)); }
  const daarlig = scener.filter(s => !(s.syn > .93 && s.topp >= s.nav - 1 && s.bunn <= s.vh + 1 && s.v >= 0 && s.h <= s.vw && !s.andre.length));
  sjekk(M + ': hver scene viser sin overskrift, hel og alene', !daarlig.length, daarlig.map(s => ({ n: s.n, syn: +s.syn.toFixed(2), topp: Math.round(s.topp), bunn: Math.round(s.bunn), h: Math.round(s.h), andre: s.andre })));
  // helt ned i footeren, og opp igjen: samme bilder nedenfra
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await stille(page); over.push(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  sjekk(M + ': ingen vannrett overflyt', over.every(o => o <= 0), { maks: Math.max(...over) });
  const opp = []; for (const [n, t] of [...HVILE].reverse()) { await til(page, t); await stille(page); opp.push([n, +(await ulik(ned[n], await page.screenshot()) * 100).toFixed(2), await stil(page) === stiler[n]]); }
  sjekk(M + ': samme bilde nedenfra som ovenfra', opp.every(o => o[1] < .5 && o[2]), opp.filter(o => o[1] >= .5 || !o[2]));
  // rask scroll: fra topp til bunn og tilbake på under et halvt sekund, og så rett inn i en scene
  for (const t of [SLUTT, 0, 4.2, 1.36, 5.67, 2.0]) { await til(page, t); await page.waitForTimeout(30); } await stille(page);
  sjekk(M + ': riktig bilde etter rask scroll', await ulik(ned.kal, await page.screenshot()) < .003 && await stil(page) === stiler.kal);
  // reload midt i en overgang og midt i en scene
  const mellom = 2.62; await til(page, mellom); await stille(page); const foer = await page.screenshot(), foerStil = await stil(page), y = await page.evaluate(() => scrollY); await page.reload(); await klar(page); await page.evaluate(y => { if (Math.abs(scrollY - y) > 2) scrollTo(0, y); }, y); await stille(page);
  const eStil = await stil(page), eBilde = await page.screenshot(), eUlik = await ulik(foer, eBilde); if (eUlik >= .003) { fs.writeFileSync(path.join(OUT, 'reload-for.png'), foer); fs.writeFileSync(path.join(OUT, 'reload-etter.png'), eBilde); }
  sjekk(M + ': reload midt i en overgang gir samme bilde', eUlik < .003 && eStil === foerStil, { ulik: eUlik, y: [y, await page.evaluate(() => scrollY)], for: foerStil.split('\n').filter(l => !eStil.includes(l)).slice(0, 2), etter: eStil.split('\n').filter(l => !foerStil.includes(l)).slice(0, 2) });
  // knappen
  await til(page, 1); await stille(page); await page.evaluate(() => document.getElementById('cta').focus()); await stille(page); const paa = await page.evaluate(() => { const r = document.getElementById('cta').getBoundingClientRect(); return { topp: r.top, bunn: r.bottom, vh: innerHeight, treff: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).id }; });
  sjekk(M + ': fokus på knappen tar deg til den, og den ligger øverst', paa.topp > 60 && paa.bunn <= paa.vh && paa.treff === 'cta', paa);
  await til(page, 1.36); await stille(page); sjekk(M + ': knappen ligger ikke usynlig i veien midt i filmen', await page.evaluate(() => { const r = document.getElementById('cta').getBoundingClientRect(), e = document.elementFromPoint(r.left + 20, r.top + 20); return !e || e.id !== 'cta'; }));
  await til(page, SLUTT); await stille(page); await Promise.all([page.waitForURL(/kom-i-gang\.html$/), page.click('#cta')]).catch(() => {}); sjekk(M + ': «Kom i gang gratis» går til kom-i-gang.html', /\/no\/kom-i-gang\.html$/.test(page.url()), page.url());
  const egne = feil.filter(f => !/ut: GET|kom-i-gang/.test(f) || /funksjoner/.test(f)); sjekk(M + ': ingen feil, manglende filer eller kall ut', !egne.length, egne.slice(0, 4).join(' | ')); await ctx.close();
}
async function utenFilm(b, merke, w, h, opt, uten) {
  const M = `${b.browserType().name()} ${merke}`, { ctx, page, feil } = await ny(b, w, h, opt, uten); await page.goto(SIDE); await page.waitForTimeout(900); const vent = ['h1', '.tx h2', '.tx p', '.plan li', '.liste li', '#cta']; const mangler = [];
  for (const v of vent) { const l = page.locator('#film ' + v), n = await l.count(); if (!n) mangler.push(v); for (let i = 0; i < n; i++) { const bx = await l.nth(i).boundingBox(); if (!bx || bx.height < 5 || bx.width < 5 || bx.x < 0 || bx.x + bx.width > w + 1 || !(await l.nth(i).isVisible())) mangler.push(v + ' ' + i); } }
  const synlig = opt.javaScriptEnabled === false ? '' : await page.evaluate(() => [...document.querySelectorAll('#film .tx *,#film .planer *')].filter(e => +getComputedStyle(e).opacity < 1 || getComputedStyle(e).visibility === 'hidden').length + '|' + document.documentElement.classList.contains('film-paa') + '|' + (document.documentElement.scrollWidth - innerWidth > 0));
  sjekk(M + ': vanlige seksjoner, all tekst synlig', !mangler.length && (synlig === '' || synlig === '0|false|false'), { mangler, synlig }); if (!uten) sjekk(M + ': ingen feil', !feil.length, feil.join(' | ')); await ctx.close();
}
async function snu(b) { const M = b.browserType().name() + ' snu telefonen', { ctx, page, feil } = await ny(b, 414, 896); await page.goto(SIDE); await klar(page); await til(page, 4.6); await stille(page);
  await page.setViewportSize({ width: 896, height: 414 }); await page.waitForTimeout(500); const ligg = await page.evaluate(() => document.documentElement.classList.contains('film-paa')); await page.setViewportSize({ width: 375, height: 812 }); await page.waitForTimeout(500); await til(page, 4.6); await stille(page); const s = await scenen(page, 'vinn');
  sjekk(M + ': seksjoner når den ligger, film igjen når den står', !ligg && s.syn > .93 && !s.andre.length, { ligg, s });
  await page.setViewportSize({ width: 375, height: 640 }); await page.waitForTimeout(500); await stille(page); const s2 = await scenen(page, 'vinn'); sjekk(M + ': ny høyde midt i filmen holder deg i samme scene', s2.syn > .93, s2); sjekk(M + ': ingen feil', !feil.length, feil.join(' | ')); await ctx.close(); }

await Promise.all([chromium, webkit].filter(m => !['chromium', 'webkit'].includes(valg) || m.name() === valg).map(async motor => {
  let b; try { b = await motor.launch(); } catch (e) { return sjekk(motor.name() + ' starter', false, String(e.message).split('\n')[0]); }
  const jobber = [...FLATER.map(([w, h]) => () => flate(b, w, h)), () => utenFilm(b, 'redusert bevegelse 375', 375, 812, { reducedMotion: 'reduce' }), () => utenFilm(b, 'redusert bevegelse 1280', 1280, 800, { reducedMotion: 'reduce' }), () => utenFilm(b, 'uten JS 320', 320, 568, { javaScriptEnabled: false }), () => utenFilm(b, 'liggende 700×375', 700, 375, {}), () => utenFilm(b, 'film.js lastes ikke', 375, 812, {}, true), () => snu(b)];
  const arbeider = async () => { while (jobber.length) { const j = jobber.shift(); try { await j(); } catch (e) { sjekk(motor.name() + ' krasjet', false, String(e.stack).slice(0, 400)); } } }; await Promise.all([arbeider(), arbeider()]); await b.close(); }));
server.close();
const rode = sjekker.filter(s => !s.ok); for (const s of sjekker) console.log((s.ok ? '  ok   ' : '  RØD  ') + s.navn + (s.ok ? '' : '  → ' + s.d));
console.log(rode.length ? `\n✗ ${rode.length} av ${sjekker.length} røde` : `\n✓ ${sjekker.length} av ${sjekker.length}`); process.exit(rode.length ? 1 : 0);

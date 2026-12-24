// tools/render/funksjoner-anker.mjs — ankeret funksjoner.html#fa-kunder-tilbake (lenket fra «Se alle funksjoner» på forsiden).
//
// Siden er en film som scrollen styrer (skrevet om 24.12.2026, se funksjoner-film.mjs). Ankeret er et ekte element som ligger på
// scenens plass i filmen, så nettleserens eget hopp treffer. Uten film ligger det øverst i seksjonen «Få kunder tilbake.».
// Vakter (exit 1 ved avvik), i Chromium og WebKit, på 1280 × 800 og 375 × 812:
//   1. Direkte lasting med hashen, ny lasting (reload), klikk på en ankerlenke på siden, og klikk på lenka på forsiden:
//      overskriften «Få kunder tilbake.» står hel og alene i bildet, og rebooking-SMS-en synes.
//   2. Etter at brukeren scroller videre, hopper siden ikke tilbake til ankeret. Uten hash starter siden på toppen.
//   3. Redusert bevegelse og uten JS: overskriften står øverst i bildet, ikke under menyen.
//   node tools/render/funksjoner-anker.mjs [--fra <side> <selektor>]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { cdnFraDisk, erCdn } from './fixtures/cdn-disk.mjs';

const REPO = path.resolve(import.meta.dirname, '../..'), OUT = path.join(REPO, '.render-ut/funksjoner-anker'); fs.mkdirSync(OUT, { recursive: true });
const i0 = process.argv.indexOf('--fra'), FRA = i0 > 0 ? process.argv.slice(i0 + 1, i0 + 3) : ['/site/no/index.html', 'a[href$="funksjoner.html#fa-kunder-tilbake"]'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.json': 'application/json', '.ico': 'image/x-icon' };
const server = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; fs.readFile(path.join(REPO, u), (e, b) => { if (e) { r.writeHead(404); return r.end('404'); } r.writeHead(200, { 'Content-Type': MIME[path.extname(u)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); });
await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}`, SIDE = BASE + '/site/no/funksjoner.html', HASH = '#fa-kunder-tilbake';
const sjekker = [], sjekk = (navn, ok, d = '') => sjekker.push({ navn, ok: !!ok, d: typeof d === 'string' ? d : JSON.stringify(d) }), feil = [], ute = [];
async function ny(b, mobil, opt = {}) {
  const ctx = await b.newContext({ viewport: mobil ? { width: 375, height: 812 } : { width: 1280, height: 800 }, ...(mobil ? { isMobile: true, hasTouch: true } : {}), ...opt }), page = await ctx.newPage(); page.on('pageerror', e => feil.push(b.browserType().name() + ': ' + e.message));
  await page.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'localhost') return r.continue(); if (erCdn(u.hostname)) return cdnFraDisk(r);
    if (/\/api\//.test(u.pathname) && r.request().method() === 'GET') return r.fulfill({ status: 401, contentType: 'application/json', body: '{}' }); ute.push(r.request().method() + ' ' + u.href); return r.abort(); }); return { ctx, page };
}
const framme = page => page.evaluate(() => new Promise(ok => { let y = -1, n = 0; const f = () => { if (scrollY === y && window.bhqFilm.framme()) n++; else n = 0; y = scrollY; n > 8 ? ok() : requestAnimationFrame(f); }; f(); }));
const klar = async page => { await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400); await framme(page); };
const tilstand = page => page.evaluate(() => {
  const syn = s => Math.min(...[...s.querySelectorAll('.tx .l')].map(e => { const m = e.getBoundingClientRect(), i = e.firstElementChild.getBoundingClientRect(); return Math.max(0, Math.min(m.bottom, i.bottom) - Math.max(m.top, i.top)) / i.height; }));
  const s = document.querySelector('.sc-reb'), tx = s.querySelector('.tx').getBoundingClientRect(), t = document.getElementById('timen').getBoundingClientRect(), sms = document.querySelector('.fl-sms2');
  return { y: Math.round(scrollY), tekst: s.querySelector('h2').textContent.replace(/\s+/g, ' ').trim(), syn: +syn(s).toFixed(2), andre: [...document.querySelectorAll('.sc')].filter(e => e !== s && syn(e) > .02).map(e => e.dataset.sc), topp: Math.round(tx.top), bunn: Math.round(tx.bottom), vh: innerHeight, sms: sms ? +getComputedStyle(sms).opacity : null, smsTopp: Math.round(t.top), smsBunn: Math.round(t.bottom) }; });
const landet = (M, t) => sjekk(M + ': «Få kunder tilbake.» står hel og alene, med SMS-en', t.tekst === 'Få kunder tilbake.' && t.syn > .93 && !t.andre.length && t.topp > 60 && t.bunn <= t.vh && t.sms === 1 && t.smsTopp > 60 && t.smsBunn < t.vh, t);

async function profil(b, mobil) {
  const motor = b.browserType().name(), M = `${motor} ${mobil ? 'mobil' : 'desktop'}`;
  { const { ctx, page } = await ny(b, mobil); await page.goto(SIDE); await klar(page); sjekk(M + ': uten hash starter siden på toppen', await page.evaluate(() => scrollY) === 0);
    await page.evaluate(h => { const a = document.createElement('a'); a.href = h; document.body.appendChild(a); a.click(); }, HASH); await page.waitForTimeout(200); await framme(page); landet(M + ', ankerlenke på siden', await tilstand(page)); await ctx.close(); }
  { const { ctx, page } = await ny(b, mobil); await page.goto(SIDE + HASH); await klar(page); const t = await tilstand(page); landet(M + ', direkte', t); if (motor === 'chromium') await page.screenshot({ path: path.join(OUT, `anker-${mobil ? 'mobil' : 'desktop'}.png`) });
    await page.reload(); await klar(page); landet(M + ', ny lasting', await tilstand(page));
    await page.evaluate(() => scrollBy(0, 700)); await page.waitForTimeout(1300); const e = await tilstand(page); sjekk(M + ': siden hopper ikke tilbake når brukeren scroller', e.y > t.y + 600, { foer: t.y, etter: e.y }); await ctx.close(); }
  { const { ctx, page } = await ny(b, mobil); await page.goto(BASE + FRA[0]); await page.waitForLoadState('load'); await page.waitForTimeout(600); const l = page.locator(FRA[1]).first();
    if (await l.count()) { await l.scrollIntoViewIfNeeded(); await page.waitForTimeout(900); await Promise.all([page.waitForURL(u => u.pathname.endsWith('/funksjoner.html') && u.hash === HASH), l.click()]); await klar(page); landet(M + ', klikk fra ' + FRA[0], await tilstand(page)); }
    else sjekk(M + ': lenka finnes på ' + FRA[0], false, FRA[1]); await ctx.close(); }
  for (const [merke, opt] of [['redusert bevegelse', { reducedMotion: 'reduce' }], ['uten JS', { javaScriptEnabled: false }]]) {
    const { ctx, page } = await ny(b, mobil, opt); await page.goto(SIDE + HASH); await page.waitForLoadState('load'); await page.waitForTimeout(900); const h = await page.locator('#fkH').boundingBox(), nav = await page.locator('#nav').boundingBox(), vh = page.viewportSize().height;
    sjekk(`${M}, ${merke}: overskriften står øverst, ikke under menyen`, h && nav && h.y >= nav.y + nav.height - 2 && h.y < vh * .4, { h, nav }); await ctx.close(); }
}
await Promise.all([chromium, webkit].map(async motor => { let b; try { b = await motor.launch(); } catch (e) { return sjekk(motor.name() + ' starter', false, String(e.message).split('\n')[0]); }
  for (const mobil of [false, true]) try { await profil(b, mobil); } catch (e) { sjekk(motor.name() + ' krasjet', false, String(e.stack).slice(0, 400)); } await b.close(); }));
server.close(); sjekk('ingen JS-feil', !feil.length, feil.join(' | ')); sjekk('ingen request ut av localhost (bortsett fra CDN)', !ute.length, ute.slice(0, 5).join(' | '));
const rode = sjekker.filter(s => !s.ok); for (const s of sjekker) console.log((s.ok ? '  ok   ' : '  RØD  ') + s.navn + (s.ok ? '' : '  → ' + s.d));
console.log(rode.length ? `\n✗ ${rode.length} av ${sjekker.length} røde` : `\n✓ ${sjekker.length} av ${sjekker.length}`); process.exit(rode.length ? 1 : 0);

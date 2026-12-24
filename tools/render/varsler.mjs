// tools/render/varsler.mjs — «Få varsel når noen booker» (web-push, Henrik 18.12.2026): kortet på Oversikt (én gang, «Slå på» /
// «Ikke nå»), Konto → Varsler (bryter og tekstene per enhet), iPhone i Safari (forklaringen med Del-ikonet i stedet for knappen),
// trykk på et varsel (kalenderen på dagen) og service workeren (site/no/sw.js, kjørt i Node med falske self/clients).
//
//   node tools/render/varsler.mjs        → .render-ut/varsler/*.png + ARK-varsler.png
//
// Push-API-et i nettleseren etterlignes (addInitScript): serviceWorker.register/getRegistration/ready, pushManager.subscribe/
// getSubscription, Notification.permission/requestPermission. Ekte push kan ikke testes i Playwright (ingen push-tjeneste).
// Mock: fixtures/dinside-v2.mjs (dashbordet) + /push/* i formen til backend-kontrakten (docs/kontrakt-web-push.md, grenen web-push:
// status { tilgjengelig, public_key, abonnert, enheter }, POST 201 / 409 ikke_tilgjengelig, DELETE, POST /test, GET/PUT /innstillinger
// { ved_booking, for_timen: null|30|60 }) + /aktivering.
// Ingen request når api.trybarberhq.com.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import vm from 'node:vm';
import { chromium } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { lagArk } from './fixtures/ark.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site'), OUT = path.resolve(import.meta.dirname, '../../.render-ut/varsler');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/no/dashboard.html`;
const br = await chromium.launch();
let feil = 0, ok = 0;
const sjekk = (c, t, d = '') => { if (c) ok++; else { feil++; console.log('  FEIL  ' + t + (d ? '  ' + String(d).slice(0, 300) : '')); } };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const INSTA_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0.0.0';
const NOKKEL = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';   // testnøkkel (offentlig, 65 byte)

// Push-API-et i nettleseren. o: { tillatelse:'default'|'granted'|'denied', svar:'granted'|'denied', abonnert, standalone, ingenPush }
function pushStub(o) {
  const lagre = k => { try { return JSON.parse(sessionStorage.getItem('__push_' + k)); } catch (_) { return null; } };
  const settLagre = (k, v) => { try { sessionStorage.setItem('__push_' + k, JSON.stringify(v)); } catch (_) {} };
  if (o.standalone) { Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); }
  if (o.ingenPush) { try { delete window.PushManager; } catch (_) {} Object.defineProperty(window, 'PushManager', { value: undefined, configurable: true }); try { delete window.PushManager; } catch (_) {} return; }
  window.__pushLogg = [];
  let tillatelse = lagre('tillatelse') || o.tillatelse || 'default';
  let sub = lagre('sub') || (o.abonnert ? { endpoint: 'https://push.example/abc', keys: { p256dh: 'p', auth: 'a' } } : null);
  const subObj = s => s && { endpoint: s.endpoint, toJSON: () => s, unsubscribe: async () => { sub = null; settLagre('sub', null); window.__pushLogg.push('unsubscribe'); return true; } };
  const pm = { getSubscription: async () => subObj(sub),
    subscribe: async (opt) => { window.__pushLogg.push('subscribe:' + (opt && opt.applicationServerKey ? opt.applicationServerKey.length : 0)); sub = { endpoint: 'https://push.example/ny', keys: { p256dh: 'p', auth: 'a' } }; settLagre('sub', sub); return subObj(sub); } };
  const reg = { scope: location.origin + '/no/', pushManager: pm };
  let registrert = !!sub;
  const sw = new EventTarget();
  sw.register = async (url, opt) => { window.__pushLogg.push('register:' + url + ':' + (opt && opt.scope)); registrert = true; return reg; };
  sw.getRegistration = async () => (registrert ? reg : undefined);
  Object.defineProperty(sw, 'ready', { get: () => Promise.resolve(reg) });
  Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true });
  window.PushManager = window.PushManager || function () {};
  const N = function () {}; Object.defineProperty(N, 'permission', { get: () => tillatelse });
  N.requestPermission = () => { window.__pushLogg.push('requestPermission'); tillatelse = o.svar || 'granted'; settLagre('tillatelse', tillatelse); return Promise.resolve(tillatelse); };
  window.Notification = N;
}

async function apne({ bredde = 375, tema = 'dark', ua = null, push = {}, iphone = false, url = URL0, lagring = null } = {}) {
  const ctx = await br.newContext({ viewport: { width: bredde, height: bredde >= 768 ? 900 : 1200 }, deviceScaleFactor: 2, ...(ua ? { userAgent: ua } : {}), ...(iphone ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  if (lagring) await ctx.addInitScript(l => { try { for (const [k, v] of Object.entries(l)) localStorage.setItem(k, v); } catch (_) {} }, lagring);
  await ctx.addInitScript(pushStub, push);
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  const m = await installerDinSideMock(page, { story: false });
  const kall = [];
  // Registrert ETTER Din side-mocken → vinner for disse stiene.
  // Backendens tilstand: påmeldte endpoints (abonnert = DENNE enheten, ut fra ?endpoint=). push.tilgjengelig === false → ikke rullet ut.
  const pameldt = new Set(push.pameldt || []);
  const innst = { ved_booking: true, for_timen: null, ...(push.innst || {}) };
  const tilgj = () => push.tilgjengelig !== false;
  await page.route(u => /^\/api\/dashboard\/(push\/|aktivering$|profile$)/.test(new URL(u).pathname), async route => {
    const rq = route.request(), u = new URL(rq.url()), p = u.pathname; let body = null; try { body = rq.postDataJSON(); } catch (_) {}
    if (p === '/api/dashboard/profile') { if (!push.slug || rq.method() !== 'GET') return route.fallback();   // kontoen økta tilhører nå (kan byttes underveis)
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ slug: push.slug, email: 'g@b.no', hasPassword: true, name: 'Test', shop: 'Testsjappa' }) }); }
    kall.push({ metode: rq.method(), p, body, q: u.search });
    const json = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/aktivering') return json({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/push/status') { const ep = u.searchParams.get('endpoint');
      const svar = { tilgjengelig: tilgj(), public_key: tilgj() ? NOKKEL : null, abonnert: !!ep && pameldt.has(ep), enheter: pameldt.size };   // slik det var da spørsmålet kom
      if (push.tregStatus) await new Promise(r => setTimeout(r, push.tregStatus));
      return json(svar); }
    if (p === '/api/dashboard/push/abonnement' && rq.method() === 'POST') {
      if (!tilgj()) return json({ error: 'Varsler er ikke tilgjengelig ennå.', kode: 'ikke_tilgjengelig' }, 409);
      if (push.abonnementFeil) return json({ error: 'feil' }, 500);
      if (!body || !body.subscription || !body.subscription.endpoint) return json({ error: 'subscription mangler.' }, 400);
      pameldt.add(body.subscription.endpoint); return json({ ok: true, enheter: pameldt.size }, 201); }
    if (p === '/api/dashboard/push/abonnement' && rq.method() === 'DELETE') {
      const n = pameldt.delete(body && body.endpoint) ? 1 : 0; return json({ ok: true, slettet: n }); }
    if (p === '/api/dashboard/push/innstillinger' && rq.method() === 'GET') return json({ tilgjengelig: tilgj(), ...innst });
    if (p === '/api/dashboard/push/innstillinger' && rq.method() === 'PUT') {
      if (!tilgj()) return json({ error: 'Varsler er ikke tilgjengelig ennå.', kode: 'ikke_tilgjengelig' }, 409);
      if (push.innstFeil) return json({ error: 'feil' }, 500);
      if (!body || !Object.keys(body).length) return json({ error: 'Tom body.' }, 400);
      if ('ved_booking' in body && typeof body.ved_booking !== 'boolean') return json({ error: 'ved_booking må være true eller false.' }, 400);
      if ('for_timen' in body && ![null, 30, 60].includes(body.for_timen)) return json({ error: 'for_timen må være null, 30 eller 60.' }, 400);
      Object.assign(innst, body); return json({ tilgjengelig: true, ...innst }); }
    if (p === '/api/dashboard/push/test') {
      if (push.testSvar) return json(push.testSvar.body, push.testSvar.status);
      return pameldt.has(body && body.endpoint) ? json({ ok: true, sendt: 1, feilet: 0, slettet: 0 }) : json({ error: 'Denne enheten er ikke påmeldt.', kode: 'ingen_enhet' }, 404); }
    return json({ error: 'ukjent' }, 404);
  });
  await page.goto(url, { waitUntil: 'networkidle' }); await page.waitForTimeout(500);
  return { ctx, page, errs, m, kall, innst, pameldt };
}
const synlig = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return !!(e && e.checkVisibility()); }, sel);
const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
// Kortet før påslag i Konto: den dempede linja som vises (forklaring/hvorfor ikke)
const kontoTekst = page => page.evaluate(() => [...document.querySelectorAll('#varselAv .vs-dempet')].filter(e => e.checkVisibility()).map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
// Etter påslag: { booking, foer, tider } — avkrysningene og hvilken tid som er valgt
const valg = page => page.evaluate(() => ({ booking: document.getElementById('varselValgBooking').getAttribute('aria-checked'), foer: document.getElementById('varselValgFoer').getAttribute('aria-checked'),
  tider: document.getElementById('varselTider').checkVisibility() ? [...document.querySelectorAll('#varselTider [role=radio]')].map(b => b.textContent + (b.getAttribute('aria-checked') === 'true' ? '*' : '')).join('|') : null,
  ingen: document.getElementById('varselIngen').checkVisibility() }));
const puts = kall => kall.filter(k => k.metode === 'PUT' && k.p === '/api/dashboard/push/innstillinger');
const tilKonto = async page => { await page.evaluate(() => switchPanel('abonnement')); await page.waitForTimeout(300); };
const bilder = [];
const bilde = async (page, navn, tekstUnder, sel) => { const fil = `${OUT}/${navn}.png`;
  if (sel) { const el = await page.$(sel); await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(150); }
  await page.mouse.move(0, 0); await page.screenshot({ path: fil }); bilder.push({ fil, tekst: tekstUnder }); };
const KORT_TEKST = 'Få varsel når noen booker Du får beskjed med en gang en kunde booker. Slå på Ikke nå';
const IOS_FORKLARING = 'Varsler virker når BarberHQ ligger på Hjem-skjermen. Trykk Del → Legg til på Hjem-skjerm, og åpne BarberHQ derfra.';

// ── 1. PC/Android-nettleser (varsler støttes): kortet, «Slå på», Konto-bryteren, ikke igjen etter ny lasting ──
{
  const { ctx, page, errs, m, kall } = await apne({ bredde: 375 });
  sjekk(await synlig(page, '#varselKort') && await tekst(page, '#varselKort') === KORT_TEKST, 'kortet vises på Oversikt: tittel, tekst, «Slå på» og «Ikke nå»', await tekst(page, '#varselKort'));
  sjekk(!(await synlig(page, '#hsKort')), 'hjemskjerm-kortet står ikke samtidig');
  await page.click('#varselKortPaa'); await page.waitForTimeout(500);
  const logg = await page.evaluate(() => window.__pushLogg);
  const post = kall.find(k => k.metode === 'POST' && k.p === '/api/dashboard/push/abonnement');
  sjekk(logg[0] === 'requestPermission' && logg.includes('register:/no/sw.js:/no/') && logg.some(x => x === 'subscribe:65'), '«Slå på»: tillatelse først (i trykket), så /no/sw.js med scope /no/, så abonnement med nøkkelen (65 byte)', logg.join(' '));
  sjekk(post && post.body && post.body.subscription && post.body.subscription.endpoint === 'https://push.example/ny' && post.body.enhet === 'PC', 'abonnementet sendes til backend (subscription + enhet)', JSON.stringify(post && post.body));
  sjekk(!(await synlig(page, '#varselKort')) && /Varsler er slått på/.test(await tekst(page, '.pk-toast, .toast') || ''), 'kortet forsvinner, «Varsler er slått på»', await tekst(page, '.toast'));
  await tilKonto(page);
  sjekk(await synlig(page, '#varselPaaBoks') && !(await synlig(page, '#varselAv')) && await tekst(page, '#varselPaaBoks .vs-topp') === 'Varsler er på På denne enheten', 'Konto → Varsler (PC, påmeldt): «Varsler er på», «På denne enheten»', await tekst(page, '#varselPaaBoks .vs-topp'));
  sjekk(JSON.stringify(await valg(page)) === '{"booking":"true","foer":"false","tider":null,"ingen":false}' && await tekst(page, '#varselSporsmal') === 'Hva vil du få varsel om?',
    'standard: «Nye bookinger og endringer» krysset av, «Før hver time» ikke, ingen tider', JSON.stringify(await valg(page)));
  // Påslaget («Slå på» i kortet) sendte selv ETT testvarsel til denne enheten; ingen testknapp
  const tester = () => kall.filter(k => k.p === '/api/dashboard/push/test');
  sjekk(tester().length === 1 && tester()[0].body && tester()[0].body.endpoint === 'https://push.example/ny', 'påslag fra kortet: ett testvarsel sendt automatisk til denne enheten', JSON.stringify(tester().map(k => k.body)));
  sjekk(!(await page.$('#varselTest')) && await tekst(page, '#varselPaaBoks .vs-bunn') === 'Skru av varsler'
    && await page.$eval('#varselSkruAv', b => { const r = b.getBoundingClientRect(), p = b.parentElement.getBoundingClientRect(); return Math.abs(r.left - p.left) < 1 && getComputedStyle(b).color !== getComputedStyle(document.querySelector('.vs-tittel')).color; }),
    'nederst bare «Skru av varsler», dempet og venstrestilt (ingen «Send testvarsel»)', await tekst(page, '#varselPaaBoks .vs-bunn'));
  // Ny lasting: status spørres med endpoint, og backend sier påmeldt → «Varsler er på»
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(500); await tilKonto(page);
  const st = kall.filter(k => k.p === '/api/dashboard/push/status').at(-1);
  sjekk(st && st.q.includes('endpoint=https%3A%2F%2Fpush.example%2Fny') && await synlig(page, '#varselPaaBoks'), 'ny lasting: status med ?endpoint=, «Varsler er på»', st && st.q);
  // «Skru av» → DELETE + unsubscribe → kortet fra før påslag igjen
  await page.click('#varselSkruAv'); await page.waitForTimeout(400);
  const del = kall.find(k => k.metode === 'DELETE' && k.p === '/api/dashboard/push/abonnement');
  sjekk(del && del.body && del.body.endpoint === 'https://push.example/ny' && (await page.evaluate(() => window.__pushLogg)).includes('unsubscribe')
    && await synlig(page, '#varselPaa') && !(await synlig(page, '#varselPaaBoks')) && !puts(kall).length, '«Skru av»: DELETE med endpoint, avmeldt, kortet fra før påslag igjen (innstillingene urørt)', JSON.stringify(del && del.body));
  sjekk(await tekst(page, '#varselAv') === 'Få varsel på denne enheten Når noen booker, og rett før timene dine. Skru på varsler', 'kortet før påslag (PC): tittel, dempet linje, «Skru på varsler»', await tekst(page, '#varselAv'));
  // «Skru på varsler» i Konto → på igjen
  await page.click('#varselPaa'); await page.waitForTimeout(600);
  sjekk(await synlig(page, '#varselPaaBoks') && !puts(kall).length, '«Skru på varsler» i Konto: «Varsler er på», ingenting skrevet til innstillingene');
  sjekk(tester().length === 2 && await tekst(page, '#varselPaaFeil') === '', '«Skru på varsler» i Konto: ett nytt testvarsel (to i alt), ingen feil', tester().length);
  // Ny lasting: kortet på Oversikt kommer ikke igjen
  await page.evaluate(() => switchPanel('oversikt')); await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(500);
  sjekk(!(await synlig(page, '#varselKort')), 'etter at varsler er slått på: kortet på Oversikt kommer ikke igjen');
  sjekk(m.prod === 0, 'ingen kall mot trybarberhq.com', m.stoppet.join(' '));
  sjekk(errs.length === 0, '1 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 1d. Avkrysningene: ved_booking og for_timen lagres med PUT (bare det som er endret); feil → tilbake + melding ──
{
  const { ctx, page, errs, kall, innst } = await apne({ ua: IPHONE_UA, iphone: true, push: { standalone: true, abonnert: true, tillatelse: 'granted', pameldt: ['https://push.example/abc'] } });
  await tilKonto(page);
  sjekk(await tekst(page, '#varselHvor') === 'På denne telefonen', 'iPhone (påmeldt): «På denne telefonen»', await tekst(page, '#varselHvor'));
  await page.click('#varselValgFoer'); await page.waitForTimeout(400);
  sjekk(JSON.stringify(puts(kall).at(-1).body) === '{"for_timen":30}' && JSON.stringify(await valg(page)) === '{"booking":"true","foer":"true","tider":"30 min før*|1 time før","ingen":false}',
    '«Før hver time» krysset av: PUT { for_timen:30 }, «30 min før» valgt', JSON.stringify(await valg(page)));
  await page.click('#varselTider [data-foer="60"]'); await page.waitForTimeout(400);
  sjekk(JSON.stringify(puts(kall).at(-1).body) === '{"for_timen":60}' && (await valg(page)).tider === '30 min før|1 time før*' && await page.evaluate(() => document.activeElement && document.activeElement.dataset.foer === '60'),
    '«1 time før»: PUT { for_timen:60 }, valgt, fokus følger');
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(400);
  sjekk(innst.for_timen === 30 && (await valg(page)).tider === '30 min før*|1 time før', 'piltast: tilbake til «30 min før»');
  await page.click('#varselValgBooking'); await page.waitForTimeout(400);
  sjekk(JSON.stringify(puts(kall).at(-1).body) === '{"ved_booking":false}' && innst.ved_booking === false && (await valg(page)).booking === 'false' && !(await valg(page)).ingen,
    '«Nye bookinger og endringer» av: PUT { ved_booking:false }; «Før hver time» alene er nok');
  await bilde(page, 'konto-bare-foer-iphone-375-mork', 'Konto → Varsler, bare før timen (iPhone 375 mørk)', '#kontoVarsler');
  await page.click('#varselValgFoer'); await page.waitForTimeout(400);
  sjekk(JSON.stringify(puts(kall).at(-1).body) === '{"for_timen":null}' && innst.for_timen === null && (await valg(page)).tider === null && (await valg(page)).ingen && await tekst(page, '#varselIngen') === 'Velg minst én for å få varsler.',
    'kryss fjernet: PUT { for_timen:null }, tidene borte; ingen valgt → «Velg minst én for å få varsler.»', JSON.stringify(await valg(page)));
  sjekk(errs.length === 0, '1d ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{
  const { ctx, page, errs, innst } = await apne({ push: { abonnert: true, tillatelse: 'granted', pameldt: ['https://push.example/abc'], innstFeil: true } });
  await tilKonto(page); await page.click('#varselValgFoer'); await page.waitForTimeout(400);
  sjekk(await tekst(page, '#varselInnstFeil') === 'Klarte ikke å lagre. Prøv igjen.' && (await valg(page)).foer === 'false' && innst.for_timen === null,
    'lagring feiler (500): krysset går tilbake, «Klarte ikke å lagre. Prøv igjen.»', await tekst(page, '#varselInnstFeil'));
  sjekk(errs.length === 0, '1d-feil ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 1e. Påslag (Henrik 18.12.2026): innstillingene tilbakestilles ikke — skjermen viser det som er lagret, frontend skriver ingenting.
//       Unntak: begge av → ved_booking settes på. Gjelder både «Skru på varsler» i Konto og «Slå på» i kortet på Oversikt. ──
{
  const { ctx, page, errs, kall } = await apne({ push: { innst: { ved_booking: false, for_timen: 60 } } });
  await tilKonto(page); await page.click('#varselPaa'); await page.waitForTimeout(700);
  sjekk(await synlig(page, '#varselPaaBoks') && !puts(kall).length && JSON.stringify(await valg(page)) === '{"booking":"false","foer":"true","tider":"30 min før|1 time før*","ingen":false}',
    'påslag med lagret «bare før timen, 1 time»: ingenting skrives, skjermen viser det lagrede', JSON.stringify([puts(kall).map(k => k.body), await valg(page)]));
  sjekk(errs.length === 0, '1e ingen JS-feil', errs.join(' | ')); await ctx.close();
}
for (const [hvor, klikk] of [['Konto', async page => { await tilKonto(page); await page.click('#varselPaa'); }], ['kortet på Oversikt', async page => { await page.click('#varselKortPaa'); }]]) {
  const { ctx, page, errs, kall, innst } = await apne({ push: { innst: { ved_booking: false, for_timen: null } } });
  await klikk(page); await page.waitForTimeout(700);
  if (hvor !== 'Konto') await tilKonto(page);
  sjekk(puts(kall).length === 1 && JSON.stringify(puts(kall)[0].body) === '{"ved_booking":true}' && innst.ved_booking === true && (await valg(page)).booking === 'true' && !(await valg(page)).ingen,
    `påslag fra ${hvor} med begge av lagret: PUT { ved_booking:true } (én gang), «Nye bookinger og endringer» krysset av`, JSON.stringify(puts(kall).map(k => k.body)));
  sjekk(errs.length === 0, `1e (${hvor}) ingen JS-feil`, errs.join(' | ')); await ctx.close();
}
// ── 1b. Ikke rullet ut (tilgjengelig: false): ingen kort, ingen «Varsler» i Konto ──
{
  const { ctx, page, errs, kall } = await apne({ push: { tilgjengelig: false } });
  sjekk(!(await synlig(page, '#varselKort')), 'ikke rullet ut: intet kort');
  await tilKonto(page);
  sjekk(!(await synlig(page, '#kontoVarsler')) && !kall.some(k => k.metode !== 'GET'), 'ikke rullet ut: ingen «Varsler» i Konto, ingenting sendt');
  sjekk(errs.length === 0, '1b ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 1c. Lokalt påmeldt, men backend kjenner ikke enheten (abonnert: false) → av; testvarsel 404 → «slå på igjen» ──
{
  const { ctx, page, errs } = await apne({ push: { abonnert: true, tillatelse: 'granted' } });
  await tilKonto(page);
  sjekk(await synlig(page, '#varselPaa') && !(await synlig(page, '#varselPaaBoks')), 'backend kjenner ikke enheten: kortet fra før påslag');
  await ctx.close();
}
{
  const { ctx, page, errs } = await apne({ push: { testSvar: { status: 200, body: { ok: false, sendt: 0, feilet: 0, slettet: 1 } } } });
  await tilKonto(page); await page.click('#varselPaa'); await page.waitForTimeout(800);
  sjekk(await tekst(page, '#varselFeil') === 'Denne enheten får ikke varsler likevel. Prøv å skru på varsler igjen.' && await synlig(page, '#varselPaa'),
    'automatisk testvarsel: push-tjenesten sa at abonnementet er borte (slettet: 1) → kortet fra før påslag med beskjed', await tekst(page, '#varselFeil'));
  sjekk(errs.length === 0, '1c ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{
  const { ctx, page, errs } = await apne({ push: { testSvar: { status: 500, body: { error: 'feil' } } } });
  await tilKonto(page); await page.click('#varselPaa'); await page.waitForTimeout(800);
  sjekk(await synlig(page, '#varselPaaBoks') && await tekst(page, '#varselPaaFeil') === 'Fikk ikke sendt et testvarsel. Varslene er skrudd på.',
    'automatisk testvarsel feiler (500): varslene står på, rolig beskjed', await tekst(page, '#varselPaaFeil'));
  sjekk(errs.length === 0, '1c-500 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 2. «Ikke nå»: borte for godt (også etter ny lasting); bryteren i Konto står igjen ──
{
  const { ctx, page, errs, kall } = await apne({ bredde: 320 });
  await page.click('#varselKortIkke'); await page.waitForTimeout(200);
  sjekk(!(await synlig(page, '#varselKort')) && !kall.some(k => k.metode !== 'GET'), '«Ikke nå»: kortet borte, ingenting sendt');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(500);
  sjekk(!(await synlig(page, '#varselKort')), '«Ikke nå»: vises ikke igjen etter ny lasting');
  await tilKonto(page);
  sjekk(await page.$eval('#varselPaa', b => b.checkVisibility() && !b.disabled), 'Konto: «Skru på varsler» står og kan trykkes');
  sjekk(errs.length === 0, '2 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 3. Telefonen sier nei: kortet borte, Konto forklarer ──
{
  const { ctx, page, errs, kall } = await apne({ push: { svar: 'denied' } });
  await page.click('#varselKortPaa'); await page.waitForTimeout(400);
  sjekk(!(await synlig(page, '#varselKort')) && !kall.some(k => k.metode === 'POST'), 'nektet: kortet borte, ingen abonnement sendt');
  await tilKonto(page);
  sjekk(await kontoTekst(page) === 'Varsler er slått av for BarberHQ i innstillingene i nettleseren.' && !(await synlig(page, '#varselPaa')), 'Konto (blokkert, PC): teksten, ingen knapp', await kontoTekst(page));
  sjekk(errs.length === 0, '3 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 4. Backend feiler: feilmelding i kortet, ikke «på» ──
{
  const { ctx, page, errs } = await apne({ push: { abonnementFeil: true } });
  await page.click('#varselKortPaa'); await page.waitForTimeout(500);
  sjekk(await synlig(page, '#varselKort') && await tekst(page, '#varselKortFeil') === 'Klarte ikke å slå på varsler. Prøv igjen.' && (await page.evaluate(() => window.__pushLogg)).includes('unsubscribe'),
    'abonnementet feiler i backend: kortet står med feilen, avmeldt igjen på enheten', await tekst(page, '#varselKortFeil'));
  sjekk(errs.length === 0, '4 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 5. iPhone i Safari (ikke fra Hjem-skjermen): hjemskjerm-kortet først; varselkortet med forklaringen, ingen knapp ──
{
  const { ctx, page, errs } = await apne({ ua: IPHONE_UA, iphone: true, push: { ingenPush: true } });
  sjekk(await synlig(page, '#hsKort') && !(await synlig(page, '#varselKort')), 'iPhone Safari: hjemskjerm-kortet står, varselkortet venter (aldri to kort)');
  await page.click('#hsKortX'); await page.waitForTimeout(200);
  sjekk(await synlig(page, '#varselKort') && await tekst(page, '#varselKort') === 'Få varsel når noen booker ' + IOS_FORKLARING + ' Ikke nå' && !(await synlig(page, '#varselKortPaa')),
    'hjemskjerm-kortet lukket: varselkortet med forklaringen og Del-ikonet, ingen «Slå på»', await tekst(page, '#varselKort'));
  sjekk(await page.$eval('#varselKort [data-vs="ios-safari"] svg[aria-label="Del"]', e => e.checkVisibility()), 'Del-ikonet står i forklaringen');
  await tilKonto(page);
  sjekk(await kontoTekst(page) === IOS_FORKLARING && !(await synlig(page, '#varselPaa')) && await tekst(page, '#varselAvTittel') === 'Få varsel på telefonen', 'Konto (iPhone Safari): «Få varsel på telefonen» + forklaringen i stedet for knappen', await kontoTekst(page));
  sjekk(errs.length === 0, '5 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 6. iPhone fra Hjem-skjermen (iOS 16.4+): knappen; eldre iOS: tekst; innebygd nettleser: tekst ──
{
  const { ctx, page, errs } = await apne({ ua: IPHONE_UA, iphone: true, push: { standalone: true } });
  sjekk(!(await synlig(page, '#hsKort')) && await synlig(page, '#varselKortPaa'), 'iPhone fra Hjem-skjermen: «Slå på» (ikke hjemskjerm-kortet)');
  await tilKonto(page);
  sjekk(await synlig(page, '#varselPaa') && await tekst(page, '#varselAv') === 'Få varsel på telefonen Når noen booker, og rett før timene dine. Skru på varsler', 'Konto (iPhone fra Hjem-skjermen): kortet før påslag', await tekst(page, '#varselAv'));
  sjekk(errs.length === 0, '6 ingen JS-feil', errs.join(' | ')); await ctx.close();
}
{
  const { ctx, page } = await apne({ ua: IPHONE_UA, iphone: true, push: { standalone: true, ingenPush: true } });
  await tilKonto(page);
  sjekk(await kontoTekst(page) === 'Telefonen må ha iOS 16.4 eller nyere for varsler.' && !(await synlig(page, '#varselKort')), 'eldre iOS fra Hjem-skjermen: teksten, intet kort', await kontoTekst(page));
  await ctx.close();
}
{
  const { ctx, page } = await apne({ ua: INSTA_UA, iphone: true, push: { ingenPush: true } });
  await tilKonto(page);
  sjekk(await kontoTekst(page) === 'Åpne dashbordet i Safari eller Chrome for å få varsler.' && !(await synlig(page, '#varselKort')), 'innebygd nettleser (Instagram): teksten, intet varselkort', await kontoTekst(page));
  await ctx.close();
}
// ── 7. Trykk på et varsel: kalenderen åpnes på dagen ──
const plus = n => { const d = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Oslo' }) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const aktivDag = page => page.evaluate(() => { if (typeof CAL === 'undefined' || !CAL.open) return null; const d = new Date(CAL.active); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
{
  const dato = plus(2);
  const { ctx, page, errs } = await apne({ url: URL0 + `?booking=b1&dato=${dato}`, push: { abonnert: true, tillatelse: 'granted' } });   // = backendens url
  await page.waitForTimeout(600);
  sjekk(await aktivDag(page) === dato && !/booking=|dato=/.test(page.url()), 'åpnet fra et varsel (backendens url): kalenderen på dagen, adressen ryddet', `${await aktivDag(page)} · ${page.url()}`);
  await page.evaluate(() => lukkKalender());
  const dato2 = plus(5);
  await page.evaluate(d => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'bhq-varsel', booking_id: 'b2', dato: d } })), dato2);
  await page.waitForTimeout(500);
  sjekk(await aktivDag(page) === dato2, 'dashbordet åpent (melding fra service workeren): kalenderen på dagen', await aktivDag(page));
  await page.evaluate(() => lukkKalender());
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'bhq-varsel', booking_id: null, dato: null } })));
  await page.waitForTimeout(300);
  sjekk(await aktivDag(page) === null, 'testvarselet (ingen dato): kalenderen åpnes ikke');
  // SMS-saldoen (backend docs/kontrakt-sms-saldo-varsel.md): ingen dato, url '#konto' → Konto-fanen, også med dashbordet åpent.
  await page.evaluate(() => switchPanel('oversikt'));
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'bhq-varsel', booking_id: null, dato: null, url: '/no/dashboard.html#konto' } })));
  await page.waitForTimeout(300);
  sjekk(await page.evaluate(() => aktivtPanel()) === 'abonnement' && await aktivDag(page) === null, 'varsel uten dato med url #konto (SMS-saldoen): Konto åpnes', await page.evaluate(() => aktivtPanel()));
  sjekk(errs.length === 0, '7 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 8. Service workeren (site/no/sw.js) i Node: viser backendens tekst som den er; trykk → åpent vindu eller ny åpning ──
{
  const kilde = fs.readFileSync(path.join(ROOT, 'no/sw.js'), 'utf8');
  const lag = vinduer => { const lyttere = {}, vist = [], apnet = [], meldt = [];
    const self = { addEventListener: (t, f) => { lyttere[t] = f; }, skipWaiting() {},
      registration: { showNotification: async (t, o) => { vist.push({ t, o }); } },
      clients: { claim: async () => {}, matchAll: async () => vinduer.map(u => ({ url: u, focus: async () => {}, postMessage: d => meldt.push(d) })), openWindow: async u => { apnet.push(u); } } };
    vm.runInNewContext(kilde, { self, URL, URLSearchParams, console });
    const kjor = async (t, ev) => { let p; lyttere[t]({ ...ev, waitUntil: x => { p = x; } }); await p; };
    return { kjor, vist, apnet, meldt };
  };
  const s1 = lag([]);
  await s1.kjor('push', { data: { json: () => ({ title: 'Avbestilt', body: 'Ola, i dag 15:00, Skinfade', hendelse: 'avbestilt', booking_id: 'b9', dato: '2026-12-19',
    url: '/no/dashboard.html?booking=b9&dato=2026-12-19', tag: 'booking-b9' }) } });
  sjekk(s1.vist[0] && s1.vist[0].t === 'Avbestilt' && s1.vist[0].o.body === 'Ola, i dag 15:00, Skinfade' && s1.vist[0].o.tag === 'booking-b9', 'push: tittel, tekst og tag fra backend brukes som de er', JSON.stringify(s1.vist[0]));
  await s1.kjor('notificationclick', { notification: { close() {}, data: s1.vist[0].o.data } });
  sjekk(s1.apnet[0] === '/no/dashboard.html?booking=b9&dato=2026-12-19', 'trykk uten åpent dashbord: backendens url (kalenderen på dagen)', s1.apnet[0]);
  sjekk(s1.vist[0].o.renotify === true, 'nytt varsel på samme time gir lyd igjen (renotify)', JSON.stringify(s1.vist[0].o));
  const s6 = lag([]); await s6.kjor('push', { data: { json: () => ({ title: 'Ny booking', body: 'Ola' }) } });
  sjekk(s6.vist[0].o.renotify === false && s6.vist[0].o.tag === undefined, 'uten tag: ikke renotify (ellers TypeError, og varselet uteblir)', JSON.stringify(s6.vist[0].o));
  const s3 = lag([]);
  await s3.kjor('push', { data: { json: () => ({ title: 'Varsler er på', body: 'Du får beskjed når en kunde booker, avbestiller eller flytter.', hendelse: 'test', booking_id: null, dato: null, url: '/no/dashboard.html#oversikt', tag: 'test' }) } });
  await s3.kjor('notificationclick', { notification: { close() {}, data: s3.vist[0].o.data } });
  sjekk(s3.vist[0].t === 'Varsler er på' && s3.apnet[0] === '/no/dashboard.html#oversikt', 'testvarselet: vises, trykk åpner dashbordet', JSON.stringify([s3.vist[0].t, s3.apnet[0]]));
  const s2 = lag(['https://trybarberhq.com/no/dashboard.html#oversikt']);
  await s2.kjor('notificationclick', { notification: { close() {}, data: { booking_id: 'b9', dato: '2026-12-19' } } });
  sjekk(s2.apnet.length === 0 && s2.meldt[0] && s2.meldt[0].type === 'bhq-varsel' && s2.meldt[0].dato === '2026-12-19', 'trykk med åpent dashbord: hentes fram og får beskjed', JSON.stringify(s2.meldt));
  const s4 = lag(['https://trybarberhq.com/no/dashboard.html#oversikt']);
  await s4.kjor('push', { data: { json: () => ({ title: 'Påminnelsene har stoppet', body: 'SMS-saldoen er tom. Kjøp en pakke for å sende igjen.', hendelse: 'sms_saldo_tom', booking_id: null, dato: null, url: '/no/dashboard.html#konto', tag: 'sms-saldo' }) } });
  await s4.kjor('notificationclick', { notification: { close() {}, data: s4.vist[0].o.data } });
  sjekk(s4.vist[0].o.tag === 'sms-saldo' && s4.apnet.length === 0 && s4.meldt[0] && s4.meldt[0].dato === null && s4.meldt[0].url === '/no/dashboard.html#konto', 'SMS-saldoen med åpent dashbord: hentes fram og får url (#konto)', JSON.stringify(s4.meldt));
  const s5 = lag([]);
  await s5.kjor('push', { data: { json: () => ({ title: 'SMS-saldoen er snart tom', body: '5 SMS igjen.', hendelse: 'sms_saldo_lav', booking_id: null, dato: null, url: '/no/dashboard.html#konto', tag: 'sms-saldo' }) } });
  await s5.kjor('notificationclick', { notification: { close() {}, data: s5.vist[0].o.data } });
  sjekk(s5.apnet[0] === '/no/dashboard.html#konto', 'SMS-saldoen uten åpent dashbord: åpner Konto (url)', s5.apnet[0]);
  sjekk(!/addEventListener\(\s*['"]fetch/.test(kilde) && !/caches\./.test(kilde), 'service workeren har ingen fetch-handler og bruker ingen cache');
}
// ── 8b. Gjenmelding (22.12.2026): tillatelsen er gitt, men backend kjenner ikke enheten → på igjen av seg selv, BARE for kontoen som
//       slo det på her (bhq-varsel-konto). Ukjent/annen konto, «Skru av» eller manglende tillatelse → aldri av seg selv. ──
const poster = kall => kall.filter(k => k.metode === 'POST' && k.p === '/api/dashboard/push/abonnement').length;
const KONTO = 'bhq-varsel-konto', husket = page => page.evaluate(k => localStorage.getItem(k), KONTO);
const APP = { ua: IPHONE_UA, iphone: true }, PAA = { standalone: true, abonnert: true, tillatelse: 'granted' };
for (const [navn, push] of [['abonnementet finnes på telefonen', PAA], ['abonnementet er borte også på telefonen', { standalone: true, tillatelse: 'granted' }]]) {
  const { ctx, page, errs, kall, pameldt } = await apne({ ...APP, push, lagring: { [KONTO]: 'grand-barber' } });
  sjekk(poster(kall) === 1 && pameldt.has('https://push.example/ny') && !(await synlig(page, '#varselKort')), `gjenmelding, ${navn}: meldt på igjen med nytt abonnement, intet kort`, poster(kall));
  sjekk(!(await page.evaluate(() => window.__pushLogg)).includes('requestPermission') && !kall.some(k => k.p === '/api/dashboard/push/test') && !puts(kall).length, `gjenmelding, ${navn}: ingen dialog, intet testvarsel, innstillingene urørt`);
  await tilKonto(page); sjekk(await synlig(page, '#varselPaaBoks') && !(await synlig(page, '#varselAv')), `gjenmelding, ${navn}: Konto sier «Varsler er på»`);
  sjekk(errs.length === 0, `gjenmelding, ${navn}: ingen JS-feil`, errs.join(' | ')); await ctx.close();
}
for (const [navn, push, lagring] of [['en annen konto slo det på', PAA, { [KONTO]: 'annen-barber' }], ['ukjent hvem som slo det på', PAA, null], ['tillatelsen er ikke gitt', { standalone: true }, { [KONTO]: 'grand-barber' }]]) {
  const { ctx, page, kall } = await apne({ ...APP, push, lagring }); await tilKonto(page);
  sjekk(poster(kall) === 0 && await synlig(page, '#varselPaa') && !(await page.evaluate(() => window.__pushLogg)).some(x => /subscribe/.test(x)), `ingen gjenmelding når ${navn}: barberen må trykke selv`, poster(kall));
  await ctx.close();
}
{ // Økta er byttet til en annen konto i en annen fane, og denne fanen kommer i forgrunnen: varslene følger ikke med
  const push = { ...PAA, slug: 'grand-barber', pameldt: ['https://push.example/abc'] };
  const { ctx, page, kall, pameldt } = await apne({ ...APP, push });
  sjekk(await husket(page) === 'grand-barber', 'påmeldt fra før uten husket konto: kontoen huskes', await husket(page));
  push.slug = 'annen-barber'; pameldt.clear();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(600);
  sjekk(poster(kall) === 0 && await husket(page) === 'grand-barber', 'annen konto innlogget i en annen fane: ingen gjenmelding, kontoen på enheten står', poster(kall));
  await tilKonto(page); await page.click('#varselPaa'); await page.waitForTimeout(600);
  sjekk(poster(kall) === 1 && await husket(page) === 'annen-barber', 'den andre kontoen slår på selv: da er det den som huskes', await husket(page));
  await page.click('#varselSkruAv'); await page.waitForTimeout(400);
  sjekk(await husket(page) === null, '«Skru av varsler»: kontoen glemmes');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(500);
  sjekk(poster(kall) === 1 && await synlig(page, '#varselPaa'), 'etter «Skru av varsler»: aldri på igjen av seg selv', poster(kall)); await ctx.close();
}
{ // Backend feiler ved gjenmelding: spørsmålet vises, og det prøves ikke i løkke
  const { ctx, page, errs, kall } = await apne({ ...APP, push: { ...PAA, abonnementFeil: true }, lagring: { [KONTO]: 'grand-barber' } });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(500); await tilKonto(page);
  sjekk(poster(kall) === 1 && await page.$eval('#varselPaa', b => b.checkVisibility() && !b.disabled) && !errs.length, 'gjenmelding feiler: ett forsøk per lasting, «Skru på varsler» kan trykkes', poster(kall)); await ctx.close();
}
{ // Et statussvar fra FØR påslaget kommer etterpå: det skal ikke slå varslene av på skjermen
  const push = { standalone: true }; const { ctx, page } = await apne({ ...APP, push }); await tilKonto(page);
  push.tregStatus = 1200; await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(100); push.tregStatus = 0;
  await page.click('#varselPaa'); await page.waitForTimeout(500); const rett = await synlig(page, '#varselPaaBoks'); await page.waitForTimeout(1300);
  sjekk(rett && await synlig(page, '#varselPaaBoks'), 'sent statussvar fra før påslaget: «Varsler er på» står', rett); await ctx.close();
}
// ── 9. Bilder: 320/375 × mørk/lys — Konto: før påslag, standard, bare før timen (30 min); kortet på Oversikt; iPhone i Safari ──
const PAMELDT = ['https://push.example/abc'];
for (const [bredde, tema] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light']]) {
  const T = `${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`, n = s => `${s}-${bredde}-${tema === 'light' ? 'lys' : 'mork'}`;
  const innenfor = async (page, hva) => { const r = await page.$$eval('#kontoVarsler .vs-boks:not([hidden]) *', e => e.filter(x => x.checkVisibility()).map(x => Math.round(x.getBoundingClientRect().right)));
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    sjekk(r.length && Math.max(...r) <= bredde && sw <= bredde, `${T}: ${hva} innenfor skjermen`, Math.max(...r) + ' / ' + sw); };
  // 1) Før påslag
  { const { ctx, page, errs } = await apne({ bredde, tema, ua: IPHONE_UA, iphone: true, push: { standalone: true } });
    await bilde(page, n('a-kort-oversikt'), `Kortet på Oversikt (${T})`, '#varselKort');
    await tilKonto(page); await bilde(page, n('b-konto-for-paaslag'), `Konto: før påslag (${T})`, '#kontoVarsler');
    await innenfor(page, 'før påslag');
    const kn = await page.$eval('#varselPaa', b => { const r = b.getBoundingClientRect(), p = b.parentElement.getBoundingClientRect(); return { b: Math.round(r.width), p: Math.round(p.width - 32), h: Math.round(r.height) }; });
    sjekk(kn.b === kn.p && kn.h >= 44, `${T}: «Skru på varsler» i full bredde, minst 44 px høy`, JSON.stringify(kn));
    sjekk(errs.length === 0, `${T} (før påslag): ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
  // 2) Standard (rett etter påslag) og 3) bare før timen med 30 min
  for (const [navn, innst, hva] of [['c-konto-standard', { ved_booking: true, for_timen: null }, 'standard'], ['d-konto-bare-foer-30', { ved_booking: false, for_timen: 30 }, 'bare før timen, 30 min']]) {
    const { ctx, page, errs } = await apne({ bredde, tema, ua: IPHONE_UA, iphone: true, push: { standalone: true, abonnert: true, tillatelse: 'granted', pameldt: PAMELDT, innst } });
    await tilKonto(page); await bilde(page, n(navn), `Konto: ${hva} (${T})`, '#kontoVarsler');
    await innenfor(page, hva);
    const hoyde = await page.$$eval('#varselValg .vs-valg, #varselTider .vs-tid, .vs-bunn .vs-lenke', e => e.filter(x => x.checkVisibility()).map(x => Math.round(x.getBoundingClientRect().height)));
    sjekk(hoyde.every(h => h >= 36), `${T} (${hva}): trykkflatene er store nok`, JSON.stringify(hoyde));
    if (innst.for_timen) sjekk(await page.$$eval('#varselTider .vs-tid', b => new Set(b.map(x => Math.round(x.getBoundingClientRect().top))).size === 1), `${T}: «30 min før» og «1 time før» på én linje`);
    sjekk(errs.length === 0, `${T} (${hva}): ingen JS-feil`, errs.join(' | ')); await ctx.close();
  }
  // iPhone i Safari: forklaringen (kortet og Konto)
  { const { ctx, page, errs } = await apne({ bredde, tema, ua: IPHONE_UA, iphone: true, push: { ingenPush: true }, lagring: { 'bhq-hjemskjerm-skjult': JSON.stringify({ t: Date.now(), n: 1 }) } });
    await bilde(page, n('e-kort-iphone-safari'), `iPhone i Safari: kortet (${T})`, '#varselKort');
    const ic = await page.$eval('#varselKort [data-vs="ios-safari"] svg', e => Math.round(e.getBoundingClientRect().width));
    sjekk(ic >= 14 && ic <= 18, `${T}: Del-ikonet i tekststørrelse`, ic);
    await tilKonto(page); await bilde(page, n('f-konto-iphone-safari'), `Konto, iPhone i Safari (${T})`, '#kontoVarsler');
    sjekk(errs.length === 0, `${T} (Safari): ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
  // iPhone i Safari, varsler er på en annen enhet: intet kort, Konto sier at de er på og ber ikke om noe (22.12.2026)
  { const { ctx, page, errs } = await apne({ bredde, tema, ua: IPHONE_UA, iphone: true, push: { ingenPush: true, pameldt: PAMELDT }, lagring: { 'bhq-hjemskjerm-skjult': JSON.stringify({ t: Date.now(), n: 1 }) } });
    sjekk(!(await synlig(page, '#varselKort')), `${T}: Safari med varsler på en annen enhet: intet kort på Oversikt`);
    await tilKonto(page); await bilde(page, n('g-konto-safari-annen-enhet'), `Konto, Safari, på en annen enhet (${T})`, '#kontoVarsler');
    sjekk(await tekst(page, '#varselAv') === 'Varsler er på På en annen enhet, eller i appen på Hjem-skjermen.' && !(await synlig(page, '#varselPaa')), `${T}: Konto sier at varsler er på en annen enhet`, await tekst(page, '#varselAv'));
    await innenfor(page, 'Safari, annen enhet'); sjekk(errs.length === 0, `${T} (Safari, annen enhet): ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
}
const ark = await lagArk(br, { tittel: 'Varsler — kortet på Oversikt og Konto → Varsler (320/375, mørk/lys)', bilder, ut: `${OUT}/ARK-varsler.png`, kolonner: 4,
  merknad: 'TESTDATA. Push-API-et i nettleseren er etterlignet; tekstene og knappene er dashbordets ekte.' });
console.log('ark: ' + ark);
await br.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

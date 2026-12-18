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
  await page.route(u => /^\/api\/dashboard\/(push\/|aktivering$)/.test(new URL(u).pathname), route => {
    const rq = route.request(), u = new URL(rq.url()), p = u.pathname; let body = null; try { body = rq.postDataJSON(); } catch (_) {}
    kall.push({ metode: rq.method(), p, body, q: u.search });
    const json = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/aktivering') return json({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/push/status') { const ep = u.searchParams.get('endpoint');
      return json({ tilgjengelig: tilgj(), public_key: tilgj() ? NOKKEL : null, abonnert: !!ep && pameldt.has(ep), enheter: pameldt.size }); }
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
  return { ctx, page, errs, m, kall, innst };
}
const synlig = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return !!(e && e.checkVisibility()); }, sel);
const tekst = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const kontoTekst = page => page.evaluate(() => [...document.querySelectorAll('#kontoVarsler .kt-under')].filter(e => e.checkVisibility()).map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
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
  sjekk(await synlig(page, '#kontoVarsler') && await page.$eval('#tog-varsel', i => i.checked && !i.disabled) && await tekst(page, '#varselEtikett') === 'Varsler på denne enheten', 'Konto → Varsler: «Varsler på denne enheten» (PC), bryteren står på', await tekst(page, '#varselEtikett'));
  sjekk(await synlig(page, '#varselHendelserRad') && await synlig(page, '#varselFoerRad') && await page.$eval('#tog-varselHendelser', i => i.checked)
    && await page.$$eval('#varselFoer [role=radio]', b => b.map(x => x.textContent + (x.getAttribute('aria-checked') === 'true' ? '*' : '')).join('|')) === 'Av*|30 min|1 time',
    'påmeldt: «Når noen booker, avbestiller eller flytter» (på) og «Før hver time» (Av*) vises');
  // «Send testvarsel»: POST /push/test med denne enhetens endpoint
  sjekk(await synlig(page, '#varselTest'), '«Send testvarsel» vises når enheten er påmeldt');
  await page.click('#varselTest'); await page.waitForTimeout(400);
  const test = kall.find(k => k.p === '/api/dashboard/push/test');
  sjekk(test && test.body && test.body.endpoint === 'https://push.example/ny' && /Testvarsel sendt/.test(await tekst(page, '.toast') || ''), '«Send testvarsel»: denne enheten, «Testvarsel sendt»', JSON.stringify(test && test.body));
  // Ny lasting: status spørres med endpoint, og backend sier påmeldt → bryteren står på
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(500); await tilKonto(page);
  const st = kall.filter(k => k.p === '/api/dashboard/push/status').at(-1);
  sjekk(st && st.q.includes('endpoint=https%3A%2F%2Fpush.example%2Fny') && await page.$eval('#tog-varsel', i => i.checked), 'ny lasting: status med ?endpoint=, bryteren står på', st && st.q);
  await bilde(page, 'konto-paa-375-mork', 'Konto → Varsler: på (375 mørk)', '#kontoVarsler');
  // Slå av i Konto → DELETE + unsubscribe
  await page.click('#varselBryterRad'); await page.waitForTimeout(400);
  sjekk(!(await synlig(page, '#varselTest')) && !(await synlig(page, '#varselHendelserRad')) && !(await synlig(page, '#varselFoerRad')), 'av: innstillingene og «Send testvarsel» er borte');
  const del = kall.find(k => k.metode === 'DELETE' && k.p === '/api/dashboard/push/abonnement');
  sjekk(del && del.body && del.body.endpoint === 'https://push.example/ny' && (await page.evaluate(() => window.__pushLogg)).includes('unsubscribe') && !(await page.$eval('#tog-varsel', i => i.checked)),
    'bryteren av: DELETE med endpoint, avmeldt på enheten', JSON.stringify(del && del.body));
  // Ny lasting: kortet kommer ikke igjen
  await page.evaluate(() => switchPanel('oversikt')); await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(500);
  sjekk(!(await synlig(page, '#varselKort')), 'etter at varsler er slått på (og av igjen): kortet kommer ikke igjen');
  sjekk(m.prod === 0, 'ingen kall mot trybarberhq.com', m.stoppet.join(' '));
  sjekk(errs.length === 0, '1 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 1d. Innstillingene: ved_booking og for_timen lagres med PUT (bare det som er endret); feil → tilbake + melding ──
{
  const { ctx, page, errs, kall, innst } = await apne({ ua: IPHONE_UA, iphone: true, push: { standalone: true, abonnert: true, tillatelse: 'granted', pameldt: ['https://push.example/abc'] } });
  await tilKonto(page);
  sjekk(await tekst(page, '#varselEtikett') === 'Varsler på denne telefonen' && await page.$eval('#tog-varsel', i => i.checked), 'iPhone (påmeldt): «Varsler på denne telefonen», bryteren på', await tekst(page, '#varselEtikett'));
  await page.click('#varselHendelserRad .sw'); await page.waitForTimeout(400);
  const p1 = kall.filter(k => k.metode === 'PUT' && k.p === '/api/dashboard/push/innstillinger').at(-1);
  sjekk(p1 && JSON.stringify(p1.body) === '{"ved_booking":false}' && innst.ved_booking === false && await page.$eval('#tog-varselHendelser', i => !i.checked), 'bryteren av: PUT { ved_booking:false }', JSON.stringify(p1 && p1.body));
  await page.click('#varselFoer [data-foer="30"]'); await page.waitForTimeout(400);
  const p2 = kall.filter(k => k.metode === 'PUT' && k.p === '/api/dashboard/push/innstillinger').at(-1);
  sjekk(p2 && JSON.stringify(p2.body) === '{"for_timen":30}' && await page.$eval('#varselFoer [data-foer="30"]', b => b.getAttribute('aria-checked') === 'true'), '«30 min»: PUT { for_timen:30 }, valgt', JSON.stringify(p2 && p2.body));
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400);
  sjekk(innst.for_timen === 60 && await page.$eval('#varselFoer [data-foer="60"]', b => b.getAttribute('aria-checked') === 'true' && document.activeElement === b), 'piltast: «1 time» (for_timen 60), fokus følger');
  await page.click('#varselFoer [data-foer="0"]'); await page.waitForTimeout(400);
  const p3 = kall.filter(k => k.metode === 'PUT' && k.p === '/api/dashboard/push/innstillinger').at(-1);
  sjekk(p3 && JSON.stringify(p3.body) === '{"for_timen":null}' && innst.for_timen === null, '«Av»: PUT { for_timen:null }', JSON.stringify(p3 && p3.body));
  await page.click('#varselHendelserRad .sw'); await page.waitForTimeout(400);
  await bilde(page, 'konto-paa-iphone-375-mork', 'Konto → Varsler, påmeldt (iPhone 375 mørk)', '#kontoVarsler');
  sjekk(errs.length === 0, '1d ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
{
  const { ctx, page, errs, innst } = await apne({ push: { abonnert: true, tillatelse: 'granted', pameldt: ['https://push.example/abc'], innstFeil: true } });
  await tilKonto(page); await page.click('#varselFoer [data-foer="60"]'); await page.waitForTimeout(400);
  sjekk(await tekst(page, '#varselInnstFeil') === 'Klarte ikke å lagre. Prøv igjen.' && await page.$eval('#varselFoer [data-foer="0"]', b => b.getAttribute('aria-checked') === 'true') && innst.for_timen === null,
    'lagring feiler (500): valget går tilbake til «Av», «Klarte ikke å lagre. Prøv igjen.»', await tekst(page, '#varselInnstFeil'));
  sjekk(errs.length === 0, '1d-feil ingen JS-feil', errs.join(' | '));
  await ctx.close();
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
  sjekk(await page.$eval('#tog-varsel', i => !i.checked) && !(await synlig(page, '#varselTest')), 'backend kjenner ikke enheten: bryteren står av');
  await ctx.close();
}
{
  const { ctx, page, errs } = await apne({ push: { abonnert: true, tillatelse: 'granted', pameldt: ['https://push.example/abc'], testSvar: { status: 200, body: { ok: false, sendt: 0, feilet: 0, slettet: 1 } } } });
  await tilKonto(page); await page.click('#varselTest'); await page.waitForTimeout(400);
  sjekk(await tekst(page, '#varselFeil') === 'Denne enheten får ikke varsler lenger. Slå på varsler igjen.' && await page.$eval('#tog-varsel', i => !i.checked),
    'testvarsel: push-tjenesten sa at abonnementet er borte (slettet: 1) → «Slå på varsler igjen», bryteren av', await tekst(page, '#varselFeil'));
  sjekk(errs.length === 0, '1c ingen JS-feil', errs.join(' | '));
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
  sjekk(await page.$eval('#tog-varsel', i => !i.checked && !i.disabled), 'Konto: bryteren står av og kan slås på');
  sjekk(errs.length === 0, '2 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 3. Telefonen sier nei: kortet borte, Konto forklarer ──
{
  const { ctx, page, errs, kall } = await apne({ push: { svar: 'denied' } });
  await page.click('#varselKortPaa'); await page.waitForTimeout(400);
  sjekk(!(await synlig(page, '#varselKort')) && !kall.some(k => k.metode === 'POST'), 'nektet: kortet borte, ingen abonnement sendt');
  await tilKonto(page);
  sjekk(await kontoTekst(page) === 'Varsler er slått av for BarberHQ i innstillingene i nettleseren.' && !(await synlig(page, '#varselBryterRad')), 'Konto (blokkert, PC): teksten, ingen bryter', await kontoTekst(page));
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
  sjekk(await kontoTekst(page) === IOS_FORKLARING && !(await synlig(page, '#varselBryterRad')), 'Konto (iPhone Safari): forklaringen i stedet for bryteren', await kontoTekst(page));
  sjekk(errs.length === 0, '5 ingen JS-feil', errs.join(' | '));
  await ctx.close();
}
// ── 6. iPhone fra Hjem-skjermen (iOS 16.4+): knappen; eldre iOS: tekst; innebygd nettleser: tekst ──
{
  const { ctx, page, errs } = await apne({ ua: IPHONE_UA, iphone: true, push: { standalone: true } });
  sjekk(!(await synlig(page, '#hsKort')) && await synlig(page, '#varselKortPaa'), 'iPhone fra Hjem-skjermen: «Slå på» (ikke hjemskjerm-kortet)');
  await tilKonto(page);
  sjekk(await page.$eval('#tog-varsel', i => i.checkVisibility() && !i.checked), 'Konto: bryteren');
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
  const s3 = lag([]);
  await s3.kjor('push', { data: { json: () => ({ title: 'Varsler er på', body: 'Du får beskjed når en kunde booker, avbestiller eller flytter.', hendelse: 'test', booking_id: null, dato: null, url: '/no/dashboard.html#oversikt', tag: 'test' }) } });
  await s3.kjor('notificationclick', { notification: { close() {}, data: s3.vist[0].o.data } });
  sjekk(s3.vist[0].t === 'Varsler er på' && s3.apnet[0] === '/no/dashboard.html#oversikt', 'testvarselet: vises, trykk åpner dashbordet', JSON.stringify([s3.vist[0].t, s3.apnet[0]]));
  const s2 = lag(['https://trybarberhq.com/no/dashboard.html#oversikt']);
  await s2.kjor('notificationclick', { notification: { close() {}, data: { booking_id: 'b9', dato: '2026-12-19' } } });
  sjekk(s2.apnet.length === 0 && s2.meldt[0] && s2.meldt[0].type === 'bhq-varsel' && s2.meldt[0].dato === '2026-12-19', 'trykk med åpent dashbord: hentes fram og får beskjed', JSON.stringify(s2.meldt));
  sjekk(!/addEventListener\(\s*['"]fetch/.test(kilde) && !/caches\./.test(kilde), 'service workeren har ingen fetch-handler og bruker ingen cache');
}
// ── 9. Bilder: 320/375 × mørk/lys — kortet (PC/Android/hjemskjerm-app), kortet på iPhone i Safari, Konto ──
for (const [bredde, tema] of [[320, 'dark'], [320, 'light'], [375, 'dark'], [375, 'light']]) {
  const T = `${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`, n = s => `${s}-${bredde}-${tema === 'light' ? 'lys' : 'mork'}`;
  { const { ctx, page, errs } = await apne({ bredde, tema, ua: IPHONE_UA, iphone: true, push: { standalone: true, abonnert: true, tillatelse: 'granted', pameldt: ['https://push.example/abc'], innst: { for_timen: 30 } } });
    await tilKonto(page); await bilde(page, n('c2-konto-paa'), `Konto → Varsler, på (${T})`, '#kontoVarsler');
    const r2 = await page.$$eval('#kontoVarsler .kt-rad:not([hidden]), #varselFoer', e => e.map(x => { const b = x.getBoundingClientRect(); return Math.round(b.right); }));
    sjekk(r2.every(x => x <= bredde) && await page.evaluate(() => document.documentElement.scrollWidth) <= bredde, `${T}: Varsler (på) innenfor skjermen`, JSON.stringify(r2));
    const ol = await page.$$eval('#kontoVarsler .kt-rad:not([hidden]) .kt-rad-topp', r => r.filter(x => x.checkVisibility()).map(x => { const t = x.querySelector('.kt-etikett').getBoundingClientRect(), w = x.querySelector('.sw'); return w ? Math.round(w.getBoundingClientRect().left - t.right) : 99; }));
    sjekk(ol.length >= 2 && ol.every(x => x >= 4), `${T}: etikettene overlapper ikke bryterne (luft i px)`, JSON.stringify(ol));
    sjekk(await page.$$eval('#varselFoer [role=radio]', b => new Set(b.map(x => Math.round(x.getBoundingClientRect().top))).size === 1), `${T}: Av · 30 min · 1 time på én linje`);
    sjekk(errs.length === 0, `${T} (på): ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
  { const { ctx, page, errs } = await apne({ bredde, tema, ua: IPHONE_UA, iphone: true, push: { standalone: true } });
    await bilde(page, n('a-kort'), `Kortet på Oversikt (${T})`, '#varselKort');
    const r = await page.$eval('#varselKort', e => { const b = e.getBoundingClientRect(); return { h: Math.round(b.right), sw: document.documentElement.scrollWidth }; });
    sjekk(r.h <= bredde && r.sw <= bredde, `${T}: kortet innenfor skjermen, ingen horisontal overflyt`, JSON.stringify(r));
    await tilKonto(page); await bilde(page, n('c-konto'), `Konto → Varsler (${T})`, '#kontoVarsler');
    sjekk(errs.length === 0, `${T}: ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
  { const { ctx, page, errs } = await apne({ bredde, tema, ua: IPHONE_UA, iphone: true, push: { ingenPush: true }, lagring: { 'bhq-hjemskjerm-skjult': JSON.stringify({ t: Date.now(), n: 1 }) } });
    await bilde(page, n('b-kort-iphone-safari'), `iPhone i Safari: forklaringen (${T})`, '#varselKort');
    const ic = await page.$eval('#varselKort [data-vs="ios-safari"] svg', e => { const b = e.getBoundingClientRect(); return Math.round(b.width); });
    sjekk(ic >= 14 && ic <= 18, `${T}: Del-ikonet i tekststørrelse`, ic);
    await tilKonto(page); await bilde(page, n('d-konto-iphone-safari'), `Konto, iPhone i Safari (${T})`, '#kontoVarsler');
    sjekk(errs.length === 0, `${T} (Safari): ingen JS-feil`, errs.join(' | ')); await ctx.close(); }
}
const ark = await lagArk(br, { tittel: 'Varsler — kortet på Oversikt og Konto → Varsler (320/375, mørk/lys)', bilder, ut: `${OUT}/ARK-varsler.png`, kolonner: 4,
  merknad: 'TESTDATA. Push-API-et i nettleseren er etterlignet; tekstene og knappene er dashbordets ekte.' });
console.log('ark: ' + ark);
await br.close(); server.close();
console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`);
process.exit(feil ? 1 : 0);

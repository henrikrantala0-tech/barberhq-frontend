// tools/render/onboarding-409-support.mjs — 409 i kom-i-gang og support-skjemaet (14.12.2026).
//
//   node tools/render/onboarding-409-support.mjs   → .render-ut/onboarding-409-support/TESTDATA-*.png (320 og 375)
//
// kom-i-gang, POST /api/onboarding svarer 409 (backend src/lib/orderDedup.js duplikatSvar):
//   · status har_konto    → backendens tekst + «Logg inn»-lenka, ingen e-postknapp.
//   · status ordre_venter → vår tekst om at siden er under arbeid + e-postknapp, INGEN «Logg inn» (ingen konto å logge inn på).
//   · 409 uten status     → samme som ordre_venter: «Logg inn» står bare når kontoen finnes.
// support.html, POST /api/feedback:
//   · 429/400 med { error } → backendens tekst + mailto, knappen tilbake til «Send melding».
//   · 500 uten tekst / nettfeil → fast tekst; svar som aldri kommer → «Det tok for lang tid …» etter tidsgrensen (forkortet i testen),
//     knappen henger aldri på «Sender …».
//   · 2xx → kvitteringen; meldingsfeltet har maxlength 4000 (backend kutter stille ved 4000).
// Alt mot api.trybarberhq.com mockes; ingen request når prod. pageerror feiler vakta.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/onboarding-409-support');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;
const browser = await chromium.launch();
let prodUfanget = 0;

async function side(bredde, url, svar) {
  const ctx = await browser.newContext({ viewport: { width: bredde, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errs = [], poster = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.dismiss());
  await page.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.hostname === 'localhost' || /fonts\.(googleapis|gstatic)\.com|cdnjs|jsdelivr/.test(u.hostname)) return r.fallback();
    if (u.hostname !== 'api.trybarberhq.com') return r.abort();
    if (u.pathname === '/api/dashboard/session') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"loggedIn":false}' });
    if (r.request().method() === 'POST' && (u.pathname === '/api/onboarding' || u.pathname === '/api/feedback')) {
      poster.push(u.pathname);
      if (svar === 'nett') return r.abort('failed');
      if (svar === 'heng') return;                                  // svarer aldri — tidsgrensen skal slå inn
      return r.fulfill({ status: svar[0], contentType: 'application/json', body: JSON.stringify(svar[1]) });
    }
    prodUfanget++; return r.abort();
  });
  await page.goto(`http://localhost:${PORT}${url}`, { waitUntil: 'networkidle' });
  return { ctx, page, errs, poster };
}
const synlig = (page, sel) => page.$eval(sel, e => e.checkVisibility()).catch(() => false);
const tekst = (page, sel) => page.$eval(sel, e => e.textContent.trim().replace(/\s+/g, ' ')).catch(() => '');
const innenfor = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 0);

// ── kom-i-gang: 409 ──
const HAR_KONTO = 'Denne e-posten har allerede en side hos oss. Logg inn for å fortsette — har du ikke passord, be om en innloggingslenke.';
const UNDER_ARBEID = 'Vi har allerede fått et skjema fra denne e-posten, og siden din er under arbeid. Du får en e-post med lenke til dashbordet når den er klar. Har du ikke fått den om noen minutter, send oss en e-post.';
const CASES409 = [
  { id: 'har-konto', body: { status: 'har_konto', error: HAR_KONTO }, msg: HAR_KONTO, login: true },
  { id: 'ordre-venter', body: { status: 'ordre_venter', error: 'Vi har allerede en forespørsel fra denne e-posten under arbeid — vi tar kontakt.' }, msg: UNDER_ARBEID, login: false },
  { id: 'uten-status', body: { error: 'Konflikt' }, msg: UNDER_ARBEID, login: false, bareEn: true },
];
for (const w of [320, 375]) for (const c of CASES409) {
  if (c.bareEn && w === 320) continue;
  const { ctx, page, errs, poster } = await side(w, '/no/kom-i-gang.html', [409, c.body]);
  await page.fill('#o-name', 'Test Testesen'); await page.fill('#o-shop', 'Test Cuts'); await page.fill('#o-email', 'test@eksempel.no');
  await page.evaluate(() => submitOb()); await page.waitForTimeout(250);
  await page.evaluate(() => { const r = document.querySelector('#svcList .svc-row'); r.querySelector('.svc-price').value = '450'; });
  await page.click('#finalBtn'); await page.waitForTimeout(900);
  const tag = `kom-i-gang ${w} 409 ${c.id}`;
  sjekk(poster.length === 1, `${tag}: én innsending`, poster.length);
  sjekk(await tekst(page, '#obErrorMsg') === c.msg, `${tag}: riktig tekst`, await tekst(page, '#obErrorMsg'));
  sjekk(await synlig(page, '#obErrorLink') === c.login, `${tag}: «Logg inn» ${c.login ? 'vises' : 'vises ikke'}`);
  sjekk(await synlig(page, '#obErrorEpost') === !c.login, `${tag}: e-postknappen ${c.login ? 'vises ikke' : 'vises'}`);
  if (!c.login) sjekk(await page.$eval('#obErrorEpost', a => a.getAttribute('href')) === 'mailto:info@trybarberhq.com', `${tag}: e-postknappen er mailto:info@`);
  sjekk(await innenfor(page), `${tag}: ingen sideveis rulling`);
  sjekk(!errs.length, `${tag}: ingen JS-feil`, errs.join(' | '));
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, `TESTDATA-kom-i-gang-409-${c.id}-${w}.png`) });
  await ctx.close();
}

// ── support.html ──
const CASES_SUP = [
  { id: 'for-mange', svar: [429, { error: 'For mange forsøk. Prøv igjen om litt.' }], start: 'For mange forsøk. Prøv igjen om litt. Du kan også sende oss en e-post direkte: info@trybarberhq.com.', bilde: true },
  { id: 'ugyldig-epost', svar: [400, { error: 'Ugyldig e-postadresse.' }], start: 'Ugyldig e-postadresse. Du kan også sende oss en e-post direkte: info@trybarberhq.com.' },
  { id: 'serverfeil', svar: [500, {}], start: 'Noe gikk galt — vi fikk kanskje ikke meldingen. Prøv igjen, eller send oss en e-post direkte: info@trybarberhq.com.' },
  { id: 'nettfeil', svar: 'nett', start: 'Noe gikk galt — vi fikk kanskje ikke meldingen. Prøv igjen, eller send oss en e-post direkte: info@trybarberhq.com.' },
  { id: 'henger', svar: 'heng', start: 'Det tok for lang tid å sende meldingen. Prøv igjen, eller send oss en e-post direkte: info@trybarberhq.com.', bilde: true },
  { id: 'ok', svar: [201, { ok: true }], ok: true, bilde: true },
];
for (const w of [320, 375]) for (const c of CASES_SUP) {
  if (w === 320 && !c.bilde) continue;
  const { ctx, page, errs, poster } = await side(w, '/no/support.html', c.svar);
  if (c.svar === 'heng') await page.evaluate(() => { SUPPORT_TIMEOUT_MS = 800; });
  await page.fill('#c-name', 'Test Testesen'); await page.fill('#c-email', 'test@eksempel.no'); await page.fill('#c-msg', 'Testmelding');
  await page.click('.contact .btn-fill');
  await page.waitForTimeout(c.svar === 'heng' ? 1600 : 600);
  const tag = `support ${w} ${c.id}`;
  sjekk(poster.length === 1, `${tag}: én innsending`, poster.length);
  if (c.ok) {
    sjekk(await synlig(page, '#contactOk') && !(await synlig(page, '#contactForm')), `${tag}: kvitteringen vises`);
  } else {
    sjekk(await tekst(page, '#contactErr') === c.start, `${tag}: riktig feiltekst`, await tekst(page, '#contactErr'));
    sjekk(await page.$eval('#contactErr a', a => a.getAttribute('href')).catch(() => '') === 'mailto:info@trybarberhq.com', `${tag}: mailto-lenka står`);
    const k = await page.$eval('.contact .btn-fill', b => ({ d: b.disabled, t: b.textContent.trim() }));
    sjekk(!k.d && k.t === 'Send melding', `${tag}: knappen er tilbake («Send melding», ikke «Sender …»)`, JSON.stringify(k));
  }
  sjekk(await innenfor(page), `${tag}: ingen sideveis rulling`);
  sjekk(!errs.length, `${tag}: ingen JS-feil`, errs.join(' | '));
  if (c.bilde) { await page.$eval(c.ok ? '#contactOk' : '#contactErr', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, `TESTDATA-support-${c.id}-${w}.png`) }); }
  await ctx.close();
}
{ const { ctx, page } = await side(375, '/no/support.html', [201, {}]);
  sjekk(await page.$eval('#c-msg', e => e.maxLength) === 4000, 'support: meldingsfeltet har maxlength 4000 (backend kutter ved 4000)');
  await ctx.close(); }

sjekk(prodUfanget === 0, 'ingen umocket request mot api.trybarberhq.com', prodUfanget);
await browser.close(); server.close();
ferdig();

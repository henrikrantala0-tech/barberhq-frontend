// tools/forside/dashklon.mjs — bygger HTML-klonen av dashbordet til lysbilde 2 i seksjon 3 på forsiden («Full oversikt»).
//   node tools/forside/dashklon.mjs [--sjekk]      (se under importene)
// Klonen lages av det EKTE dashbordet (site/no/dashboard.html, bare lest) i mørk modus med mocket /api, på 390 × 772:
//   A. kl. 08:15 mandag 28. sep 2026, kalenderen åpen med dagens seks timer  → markupen til #calOverlay
//   B. kl. 18:30 samme dag (alle seks timene er fullført), Oversikt          → markupen til resten av siden
// Markupen er dashbordets egen (elementer som ikke vises, er tatt bort). Stilen er dashbordets egne CSS-regler: bare reglene som
// treffer noe i klonen tas med (pseudo-elementer strippes før oppslaget, så ::before/::after følger med), @media løses mot 390 px
// (prefers-reduced-motion beholdes som @media, hover droppes), vh/vw regnes om til px, :root/html/body pekes til klonens rot
// (.kl-html/.kl-body). Klonen monteres i en skyggerot (shadow DOM), så stilene verken lekker ut eller inn — derfor trengs ingen
// omdøping av klasser og ingen kollisjonsvakt. Samme tanke som tools/klon/v2klon.mjs, men regelutvalget gjøres i nettleseren.
// Ikonene (<use href>) legges inn som egne <symbol> i klonen. font-weight 600 skrives som 700: dashbordet laster ikke Inter 600,
// så nettleseren tegner 700 der — klonen skal se lik ut.
// TALLENE HENGER SAMMEN: mandagens seks timer er 500 + 399 + 500 + 350 + 300 + 350 = 2 399 kr. Siste uke uten mandag er 27 kunder og
// 9 600 kr; med mandag 33 og 11 999 kr. De to beste dagene siste 90 dager er 2 450 og 2 420 kr, så medianen av de fem beste (regelen
// for toppen av gradienten, grafTopp i dashboard.html) er mandagens 2 399 kr: mandagsstolpen når akkurat toppen (lys grønn).
// Skriver site/no/forside/seksjon3/dashklon.js og to fasitbilder av det ekte dashbordet til .render-ut/forside-klon/.
// Innholdet er demobarberen Grand Barber. Ingenting når prod (telles).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
// (Flyttet hit fra utkastet, sjekk/seksjon3-dashklon.mjs, da forsiden gikk live 08.12.2026.)
//   node tools/forside/dashklon.mjs            skriver site/no/forside/seksjon3/dashklon.js
//   node tools/forside/dashklon.mjs --sjekk    skriver INGENTING: bygger klonen på nytt og sammenligner med fila i site/. Kode 1 hvis
//                                              dashbordet har endret seg slik at klonen ikke lenger er lik — kjør da uten --sjekk og
//                                              se over lysbilde 2 på forsiden. Brukes av tools/render/forside-klon.mjs.
const REPO = path.resolve(import.meta.dirname, '../..');
const SJEKK = process.argv.includes('--sjekk');
const UT = path.join(REPO, '.render-ut/forside-klon'); fs.mkdirSync(UT, { recursive: true });
const W = 390, H = 772;

// ── Testdata ──
const SVC = { hoved: [['svc-skinfade', 'Skinfade', 30, 350], ['svc-saksklipp', 'Saksklipp', 30, 399], ['svc-barn', 'BarneKlipp', 30, 300], ['svc-skinfade-skjegg', 'Skinfade + Skjegg', 45, 500]].map(([id, name, duration, price], i) => ({ id, name, duration, price, sort: i })), tillegg: [{ id: 'svc-skjegg', name: 'Skjegg', duration: 15, price: 150, sort: 0 }] };
const bk = (id, name, service, startZ, extra = {}) => { const t = SVC.hoved.find(x => x.name === service); if (!t) throw new Error('Ukjent tjeneste: ' + service);
  const s = new Date(startZ); return { id: String(id), name, service, service_id: t.id, start: s.toISOString(), end: new Date(s.getTime() + t.duration * 60000).toISOString(), status: 'bekreftet', kilde: 'bookingside', price_nok: t.price, price_label: t.price + ' kr', ...extra }; };
// Mandag 28.9 (CEST = UTC+2): åpent 09:00–13:00. Fire timer ligger inne om morgenen; Emre og Karim kommer inn i løpet av animasjonen.
// Etterpå er bare 12:30–13:00 ledig. (Bookingsiden i lysbilde 1 tilbød 09:45, 11:00, 12:00 og 12:30 — de samme lukene.)
const MANDAG = [
  bk(1, 'Adrian Berg', 'Skinfade + Skjegg', '2026-09-28T07:00:00Z'),                                     // 09:00–09:45
  bk(2, 'Emre Yilmaz', 'Saksklipp', '2026-09-28T07:45:00Z'),                                             // 09:45–10:15  NY 1
  bk(3, 'Sindre Holm', 'Skinfade + Skjegg', '2026-09-28T08:15:00Z'),                                     // 10:15–11:00
  bk(4, 'Marcus', 'Skinfade', '2026-09-28T09:00:00Z', { phone: '+4790000000' }),                         // 11:00–11:30
  bk(5, 'Theo Nilsen', 'BarneKlipp', '2026-09-28T09:30:00Z'),                                            // 11:30–12:00
  bk(6, 'Karim Haddad', 'Skinfade', '2026-09-28T10:00:00Z'),                                             // 12:00–12:30  NY 2
];
const NYE = ['Emre Yilmaz', 'Karim Haddad'];
const SENERE = [bk(7, 'Oskar Lund', 'Saksklipp', '2026-09-29T08:00:00Z'), bk(8, 'Elias Rud', 'Skinfade', '2026-09-29T09:30:00Z'), bk(9, 'Vetle Aune', 'Saksklipp', '2026-09-30T10:00:00Z'),
  bk(10, 'Iver Strand', 'Skinfade', '2026-10-01T12:00:00Z'), bk(11, 'Noah Bakke', 'BarneKlipp', '2026-10-02T09:30:00Z')];
const MANDAG_KR = MANDAG.reduce((a, b) => a + b.price_nok, 0);   // 2 399
// 90 dager med fullførte timer. Siste uke står eksplisitt; eldre dager følger en rolig formel (1 200–2 300 kr), og fredag 18.9 er 2 420.
const UKE = { '2026-09-22': [1850, 5], '2026-09-23': [2100, 6], '2026-09-24': [1700, 5], '2026-09-25': [2450, 7], '2026-09-27': [1500, 4], '2026-09-18': [2420, 7] };
const dagS = d => { const x = new Date(Date.UTC(2026, 8, 28)); x.setUTCDate(x.getUTCDate() - d); return x.toISOString().slice(0, 10); };
const eldre = [];
for (let d = 89; d >= 1; d--) { const dag = dagS(d), wd = new Date(dag + 'T12:00:00Z').getUTCDay(); if (wd === 6) continue;   // lørdag stengt
  const [kr, count] = UKE[dag] || (() => { const kr = 1200 + ((d * 37) % 23) * 50; return [kr, Math.max(3, Math.round(kr / 370))]; })();
  eldre.push({ day: dag, revenue: kr, count, new: Math.round(count / 4), returning: count - Math.round(count / 4) }); }
const IDAG = { day: '2026-09-28', revenue: MANDAG_KR, count: MANDAG.length, new: 1, returning: MANDAG.length - 1 };
const MONTHS = [{ ym: '2026-04', klipp: 70, customers: 50, nye: 20 }, { ym: '2026-05', klipp: 86, customers: 58, nye: 18 }, { ym: '2026-06', klipp: 101, customers: 66, nye: 17 },
  { ym: '2026-07', klipp: 118, customers: 75, nye: 15 }, { ym: '2026-08', klipp: 134, customers: 84, nye: 16 }, { ym: '2026-09', klipp: 128, customers: 80, nye: 13 }];
const stats = ferdig => ({ daily: ferdig ? [...eldre, IDAG] : eldre, months: MONTHS, months_with_data: MONTHS.map(m => m.ym), completed_all_time: 637 + (ferdig ? MANDAG.length : 0), kommer_tilbake: { tilbake: 34, av: 46 },
  record_customers_month: { ym: '2026-08', customers: 84 }, current_week_revenue: ferdig ? MANDAG_KR : 0, best_week_revenue: 15800, best_week_start: '2026-08-24', weekly_revenue: [] });
const HOURS = [1, 2, 3, 4, 5, 0].map(wd => ({ weekday: wd, is_closed: false, open_time: wd === 1 ? '09:00' : '10:00', close_time: wd === 1 ? '13:00' : '18:00', breaks: [] })).concat([{ weekday: 6, is_closed: true }]);
const uke = eldre.filter(d => d.day >= '2026-09-22');
const TALL = { kunderFra: uke.reduce((a, d) => a + d.count, 0), omsFra: uke.reduce((a, d) => a + d.revenue, 0), mandagKunder: MANDAG.length, mandagKr: MANDAG_KR };
TALL.kunderTil = TALL.kunderFra + TALL.mandagKunder; TALL.omsTil = TALL.omsFra + TALL.mandagKr;
const topp5 = [...eldre, IDAG].map(d => d.revenue).sort((a, b) => b - a).slice(0, 5); TALL.topp5 = topp5; TALL.gradientTopp = topp5[2];

// ── Lokal server for site/ ──
const ROOT = path.join(REPO, 'site');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;
let prod = 0; const feil = [];
const browser = await chromium.launch();

async function aapne(naa, ferdig) {
  // Vanlig bevegelse (ikke redusert): ellers tegner dashbordet ikke gløden på dagens stolpe, og reglene for den blir ikke med.
  // Det ventes til inngangen (stolpene som vokser, tallene som teller opp) er ferdig før noe leses.
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: 'no-preference', isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); page.on('pageerror', e => feil.push(e.message));
  await page.clock.setFixedTime(new Date(naa));
  await page.addInitScript(() => { try { localStorage.setItem('bhq-theme', 'dark'); } catch (e) {} });
  await page.route('https://api.trybarberhq.com/**', r => { if (new URL(r.request().url()).pathname.startsWith('/api/')) return r.fallback(); prod++; return r.abort(); });
  await page.route('**/api/**', async route => { const req = route.request(), u = new URL(req.url()), p = u.pathname;
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (req.method() !== 'GET') return J({ ok: true });
    if (p === '/api/dashboard/profile') return J({ booking_horizon_days: 28, hasPassword: true, name: 'Grand Barber', shop: 'Grand Barber', email: 'test@example.no', slug: 'grand-barber', grafstil: 'gradient' });
    if (p === '/api/dashboard/billing/status') return J({ subscription_status: 'active', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', page_status: 'live', needs_attention: false, sms_pakke_kan_kjopes: false, current_period_end: '2026-10-25T00:00:00Z', cancel_at_period_end: false });
    if (p === '/api/dashboard/stats') return J(stats(ferdig));
    if (p === '/api/dashboard/bookings') return J([...MANDAG, ...SENERE]);
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking: true, har_booking: true });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 0, vis_banner: false });
    if (p === '/api/dashboard/settings') return J({ sms_paaminnelse_enabled: true, sms_rebooking_enabled: true, rebooking_interval_days: 35, grafstil: 'gradient' });
    if (p === '/api/dashboard/hours') return J(HOURS);
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/services') return J(SVC);
    if (p === '/api/dashboard/oversikt/sett') return J({ forrige: null, sett: new Date(naa).toISOString() });
    if (p === '/api/dashboard/preview') return route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' });
    return J(/images|recent|referrals|customers|sms-logg|winback/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#ovsIdag', { timeout: 15000 }); await page.waitForFunction(() => document.querySelectorAll('#chartBars .cbar-col').length > 0); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(3500);
  return { ctx, page };
}

// ── Fangsten (kjøres i siden): markupen under `rot` og nøklene til CSS-reglene som treffer den. ──
async function fangst(rotSel) {
  const rot = document.querySelector(rotSel), heleSiden = rot === document.body;
  const BORT = new Set(['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT', 'IFRAME', 'META', 'TITLE']);
  const UT_ATTR = /^(title|href|tabindex|for|name|autocomplete|aria-label|aria-labelledby|aria-controls|aria-describedby|aria-live|on\w+)$/;
  const symboler = new Map(), eksterne = new Map(), beholdt = new Set(); let bilder = 0;   // beholdt: elementene som er med i klonen
  async function symbol(fil, id) {
    const nokkel = fil + '#' + id; if (symboler.has(nokkel)) return symboler.get(nokkel).ny;
    let kilde = null;
    if (!fil) kilde = document.getElementById(id);
    else { if (!eksterne.has(fil)) eksterne.set(fil, new DOMParser().parseFromString(await (await fetch(new URL(fil, location.href))).text(), 'image/svg+xml')); kilde = eksterne.get(fil).querySelector('[id="' + id + '"]'); }
    const ny = 's3i-' + id; symboler.set(nokkel, { ny, html: kilde ? kilde.outerHTML.replace(/\sid="[^"]*"/, ' id="' + ny + '"').replace(/\sxmlns="[^"]*"/g, '') : '' }); return ny;
  }
  async function kopi(el) {
    if (BORT.has(el.tagName) || getComputedStyle(el).display === 'none') return null;
    const k = el.cloneNode(false), svg = el instanceof SVGElement; beholdt.add(el);
    if (!svg) for (const a of [...k.attributes]) if (UT_ATTR.test(a.name)) k.removeAttribute(a.name);
    if (el.tagName === 'IMG') bilder++;
    if (el.tagName.toLowerCase() === 'use') { const h = el.getAttribute('href') || el.getAttribute('xlink:href') || '', i = h.indexOf('#');
      if (i >= 0) { k.removeAttribute('xlink:href'); k.setAttribute('href', '#' + await symbol(h.slice(0, i), h.slice(i + 1))); } }
    for (const b of el.childNodes) {
      if (b.nodeType === 3) { const t = b.nodeValue.replace(/\s+/g, ' '); if (t) k.appendChild(document.createTextNode(t)); }
      else if (b.nodeType === 1) { const kb = await kopi(b); if (kb) k.appendChild(kb); }
    }
    return k;
  }
  let html = '';
  if (heleSiden) { for (const b of rot.children) { const k = await kopi(b); if (!k) continue; if (getComputedStyle(b).position !== 'fixed') k.setAttribute('data-s3-rull', ''); html += k.outerHTML; } }
  else { const k = await kopi(rot); html = k ? k.outerHTML : ''; }

  // CSS: hver regel som treffer et element som er MED i klonen (eller html/body) → { sti, velgere, kropp, rundt }.
  // Skjulte faner og dialoger er ikke med, så reglene deres følger heller ikke med.
  const iRot = el => el === document.documentElement || el === document.body || beholdt.has(el);
  const del = t => { const ut = []; let d = 0, s = ''; for (const c of t) { if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (c === ',' && d === 0) { ut.push(s.trim()); s = ''; } else s += c; } if (s.trim()) ut.push(s.trim()); return ut; };
  const treffer = sel => { if (/:hover|:active|:focus/.test(sel)) return false;
    const basis = sel.replace(/::?(before|after|placeholder|selection|marker|first-letter|first-line|-webkit-[\w-]+|-moz-[\w-]+)/g, '') || '*';
    try { for (const el of document.querySelectorAll(basis)) if (iRot(el)) return true; } catch (e) {} return false; };
  const regler = [], keyframes = {}, hoppet = [];
  // Reglene leses fra stilarkenes KILDETEKST, ikke fra CSSOM: nettleseren serialiserer «background:var(--x)» som tomme
  // enkeltverdier når en annen bakgrunnsverdi står i samme regel, og da forsvant gradienten i stolpene uten at noe feilet.
  // Liten tolker: kommentarer bort, så regel for regel med klammer, strenger og parenteser telt. Ingen nestede stilregler.
  function tolk(tekst) {
    tekst = tekst.replace(/\/\*[\s\S]*?\*\//g, ''); let i = 0; const n = tekst.length;
    const til = stopp => { let d = 0, q = null; while (i < n) { const c = tekst[i]; if (q) { if (c === '\\') i++; else if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (d <= 0 && stopp.includes(c)) return; i++; } };
    function blokk() { const ut = [];
      for (;;) { while (i < n && /\s/.test(tekst[i])) i++; if (i >= n) break; if (tekst[i] === '}') { i++; break; }
        const s = i; til('{;}'); const foran = tekst.slice(s, i).trim();
        if (tekst[i] !== '{') { if (tekst[i] === ';') i++; continue; }   // @import/@charset eller løs tekst
        i++;
        if (foran[0] === '@') { const m = foran.match(/^@([\w-]+)\s*([\s\S]*)$/), navn = m[1], vilkaar = m[2].trim();
          if (/keyframes$/.test(navn) || navn === 'font-face' || navn === 'page' || navn === 'property') { const a = i; let d = 1; while (i < n && d > 0) { if (tekst[i] === '{') d++; else if (tekst[i] === '}') d--; i++; } ut.push({ type: navn, vilkaar, tekst: tekst.slice(a, i - 1) }); }
          else ut.push({ type: 'at', navn, vilkaar, barn: blokk() }); }
        else { const a = i; til('}'); ut.push({ type: 'regel', velger: foran, kropp: tekst.slice(a, i).replace(/\s+/g, ' ').trim() }); i++; }
      }
      return ut; }
    return blokk();
  }
  function gaa(liste, sti, rundt) {
    liste.forEach((r, i) => { const s = sti.concat(i);
      if (r.type === 'regel') { const v = del(r.velger).filter(treffer); if (v.length && r.kropp) regler.push({ sti: s, velgere: v, kropp: r.kropp, rundt }); }
      else if (r.type === 'at' && r.navn === 'media') { const c = r.vilkaar;
        if (/prefers-reduced-motion/.test(c)) gaa(r.barn, s, rundt + '@media ' + c + '{');
        else if (/hover|pointer/.test(c)) hoppet.push(c);
        else if (matchMedia(c).matches) gaa(r.barn, s, rundt); }
      else if (r.type === 'at' && r.navn === 'supports') gaa(r.barn, s, rundt + '@supports ' + r.vilkaar + '{');
      else if (r.type === 'at') gaa(r.barn, s, rundt);
      else if (/keyframes$/.test(r.type)) keyframes[r.vilkaar] = '@keyframes ' + r.vilkaar + '{' + r.tekst.replace(/\s+/g, ' ').trim() + '}';
    });
  }
  let arkNr = 0;
  for (const ark of [...document.styleSheets]) { const node = ark.ownerNode; let tekst = null;
    if (node && node.tagName === 'STYLE') tekst = node.textContent;
    else if (ark.href && new URL(ark.href).origin === location.origin) { try { const svar = await fetch(ark.href); if (svar.ok) tekst = await svar.text(); } catch (e) {} }
    if (tekst) gaa(tolk(tekst), [arkNr], ''); arkNr++; }
  const cs = getComputedStyle(document.documentElement), nav = document.querySelector('.bunn-nav');
  return { html, symboler: [...symboler.values()].map(s => s.html).join(''), regler, keyframes, bilder, hoppetMedia: [...new Set(hoppet)],
    rot: { htmlAttr: [...document.documentElement.attributes].filter(a => a.name !== 'lang').map(a => [a.name, a.value]), bodyKlasse: document.body.className },
    navBakgrunn: nav ? getComputedStyle(nav).backgroundColor : null, sideBakgrunn: getComputedStyle(document.body).backgroundColor || cs.backgroundColor };
}

// A. Kalenderen kl. 08:15 med alle seks timene (de to nye skjules av lysbildet til de «kommer inn»).
const A = await aapne('2026-09-28T06:15:00Z', false);
await A.page.click('#calOpenUpcoming'); await A.page.waitForSelector('#calOverlay .cal-block'); await A.page.waitForTimeout(1500);
const kal = await A.page.evaluate(nye => { const bl = [...document.querySelectorAll('#calOverlay .cal-block')];
  nye.forEach((n, i) => { const b = bl.find(e => e.querySelector('.blk-name').textContent === n); if (b) b.setAttribute('data-s3', 'ny' + (i + 1)); });
  const ant = document.querySelector('#calOverlay .cal-chip.active .chip-ant'); if (ant) ant.setAttribute('data-s3', 'ant');
  return { blokker: bl.map(e => { const r = e.getBoundingClientRect(); return { navn: e.querySelector('.blk-name').textContent, tid: e.querySelector('.blk-time').textContent, farge: e.style.getPropertyValue('--blk'), ny: e.getAttribute('data-s3') || '', synlig: r.top >= 0 && r.bottom <= innerHeight }; }),
    antall: ant ? ant.textContent : null, dato: (document.querySelector('#calOverlay .cal-datoknapp, #calOverlay [class*="dato"]') || {}).textContent || null }; }, NYE);
await A.page.screenshot({ path: path.join(UT, 'TESTDATA-ekte-dashbord-kalender.png') });
const fa = await A.page.evaluate(fangst, '#calOverlay');
await A.ctx.close();

// B. Oversikt kl. 18:30: alle seks timene er fullført og teller i nøkkeltallene og dagens stolpe.
const B = await aapne('2026-09-28T16:30:00Z', true);
const ovs = await B.page.evaluate(() => { const c = document.getElementById('chartBars'), wrap = c.closest('.chart-wrap') || c, nav = document.querySelector('.bunn-nav');
  const navH = nav ? nav.getBoundingClientRect().height : 0, rullY = Math.max(0, Math.round(wrap.getBoundingClientRect().bottom + scrollY + 28 - (innerHeight - navH - 16)));
  const idag = c.querySelector('.cbar-col.idag .stolpe');
  return { rullY, sidehoyde: document.documentElement.scrollHeight, kunder: document.getElementById('kpiCount').textContent, oms: document.getElementById('estRevValue').textContent, note: (document.getElementById('rekordNote') || {}).textContent || '',
    idag: document.getElementById('ovsIdag').innerText.replace(/\s*\n\s*/g, ' | '), grafH: c.style.getPropertyValue('--graf-h'), stolper: [...c.querySelectorAll('.cbar-col')].map(k => { const s = k.querySelector('.stolpe'); return k.querySelector('.cbar-lbl').innerText.replace(/\s+/g, ' ') + ' ' + s.style.height + (k.classList.contains('idag') ? ' (i dag)' : ''); }),
    idagStolpe: idag ? { h: idag.offsetHeight, klasse: idag.className } : null }; });
await B.page.evaluate(y => scrollTo(0, y), ovs.rullY);
// Stolpene vokser først når de synes. Vent til de er ferdige og ryddet, ellers fryses klonen midt i animasjonen, uten gløden på dagens stolpe.
await B.page.waitForFunction(() => { const c = document.getElementById('chartBars'); return !c._stolpeVenter && c.querySelector('.gs-glod.vis') && [...c.querySelectorAll('.stolpe')].every(s => !s.style.transform && !s.style.transition); }, null, { timeout: 10000 }); await B.page.waitForTimeout(800);
await B.page.screenshot({ path: path.join(UT, 'TESTDATA-ekte-dashbord-oversikt.png') });
await B.page.evaluate(() => scrollTo(0, 0)); await B.page.waitForTimeout(200);
const fb = await B.page.evaluate(fangst, 'body');
await B.ctx.close(); await browser.close(); server.close();

// ── Sett sammen CSS-en ──
const nokkel = r => r.sti.join('.') + '|' + r.rundt;
const samlet = new Map();
for (const r of [...fb.regler, ...fa.regler]) { const k = nokkel(r), f = samlet.get(k); if (f) { for (const v of r.velgere) if (!f.velgere.includes(v)) f.velgere.push(v); } else samlet.set(k, { ...r, velgere: [...r.velgere] }); }
const sortert = [...samlet.values()].sort((a, b) => { for (let i = 0; i < Math.max(a.sti.length, b.sti.length); i++) { const d = (a.sti[i] ?? -1) - (b.sti[i] ?? -1); if (d) return d; } return 0; });
const tellere = { vhvw: 0, env: 0, vekt600: 0, url: 0 };
const velger = v => v.replace(/:root\b/g, '.kl-html').replace(/(^|[\s>+~,(])html(?=$|[\s>+~,.:\[#)])/g, '$1.kl-html').replace(/(^|[\s>+~,(])body(?=$|[\s>+~,.:\[#)])/g, '$1.kl-body');
const kropp = t => t.replace(/(-?\d*\.?\d+)(dvh|svh|lvh|vh|vw)\b/g, (m, n, e) => { tellere.vhvw++; return +(n * (e === 'vw' ? W : H) / 100).toFixed(2) + 'px'; })
  .replace(/env\(\s*safe-area-inset-[a-z]+\s*(,[^()]*)?\)/g, () => { tellere.env++; return '0px'; })
  .replace(/font-weight:\s*600\b/g, () => { tellere.vekt600++; return 'font-weight: 700'; })
  .replace(/url\((?!["']?data:)/g, m => { tellere.url++; return m; });
let css = '', aapen = '';
for (const r of sortert) { if (r.rundt !== aapen) { css += '}'.repeat((aapen.match(/\{/g) || []).length) + r.rundt; aapen = r.rundt; } css += r.velgere.map(velger).join(',') + '{' + kropp(r.kropp) + '}'; }
css += '}'.repeat((aapen.match(/\{/g) || []).length);
const html = fb.html + fa.html.replace(/font-weight:\s*600\b/g, 'font-weight: 700');
// Egendefinerte variabler som ingen bruker, tas ut (gjentas til det er stabilt — variabler kan peke på hverandre).
let fjernetVar = 0;
for (;;) { const brukt = new Set(); for (const m of (css + html).matchAll(/var\(\s*(--[\w-]+)/g)) brukt.add(m[1]);
  let n = 0; css = css.replace(/(^|[{;])\s*(--[\w-]+)\s*:[^;{}]*(;|(?=\}))/g, (m, foran, navn) => brukt.has(navn) ? m : (n++, foran)); fjernetVar += n; if (!n) break; }
css = css.replace(/[^{}]+\{\s*\}/g, '').replace(/;\s*\}/g, '}').replace(/:\s+/g, ':').replace(/;\s+/g, ';');
const kf = { ...fb.keyframes, ...fa.keyframes }; let medKf = [];
for (const [navn, tekst] of Object.entries(kf)) if (new RegExp('animation[^;}]*\\b' + navn + '\\b').test(css + html)) { css += tekst.replace(/\s+/g, ' '); medKf.push(navn); }
// Klonens ramme: 390 × 772, alt klippes, og .kl-html er holdeblokk for position:fixed (bunnmenyen og kalenderen).
const RAMME = ':host{position:absolute;left:0;top:0;display:block;width:' + W + 'px;height:' + H + 'px;overflow:hidden;text-align:left}.kl-html{position:absolute;inset:0;overflow:hidden;transform:translateZ(0)}.kl-body{position:absolute;inset:0;margin:0;overflow:hidden}';
const attr = fb.rot.htmlAttr.filter(([n]) => n !== 'class' && n !== 'style').map(([n, v]) => ` ${n}="${v.replace(/"/g, '&quot;')}"`).join('');
const helHtml = `<div class="kl-html${fb.rot.htmlAttr.find(a => a[0] === 'class') ? ' ' + fb.rot.htmlAttr.find(a => a[0] === 'class')[1] : ''}"${attr}><div class="kl-body${fb.rot.bodyKlasse ? ' ' + fb.rot.bodyKlasse : ''}">` +
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${fb.symboler}${fa.symboler}</svg>${html}</div></div>`;
const meta = { kilde: 'TESTDATA — Grand Barber, mandag 28. september 2026: kalenderen kl. 08:15 og Oversikt kl. 18:30', bredde: W, hoyde: H, rullY: ovs.rullY, navBakgrunn: fb.navBakgrunn, sideBakgrunn: fb.sideBakgrunn,
  klokke: { kalender: '08:15', oversikt: '18:30' }, tall: TALL, antall: { fra: MANDAG.length - NYE.length, til: MANDAG.length } };
const fil = path.join(REPO, 'site/no/forside/seksjon3/dashklon.js');
const innhold = 'window.bhqS3Klon = { meta: ' + JSON.stringify(meta) + ',\n css: ' + JSON.stringify(css + RAMME) + ',\n html: ' + JSON.stringify(helHtml) + ',\n' +
  ' monter: function (vert, ekstraCss) { var r = vert.attachShadow({ mode: "open" }); r.innerHTML = "<style>" + this.css + (ekstraCss || "") + "</style>" + this.html; return r; } };\n';
if (SJEKK) {   // sammenlign med fila i site/ (uten kommentarlinjene øverst og uten linjeskift-forskjeller)
  const gml = fs.existsSync(fil) ? fs.readFileSync(fil, 'utf8').replace(/\r\n/g, '\n').replace(/^(\/\/[^\n]*\n)+/, '') : '';
  const lik = gml === innhold; let hvor = '';
  if (!lik) { let i = 0; while (i < gml.length && i < innhold.length && gml[i] === innhold[i]) i++; hvor = `første forskjell ved tegn ${i}: i site/ «${gml.slice(i, i + 90)}», nå «${innhold.slice(i, i + 90)}»`; }
  console.log(lik ? 'dashbordklonen på forsiden er lik dashbordet' : 'AVVIK — dashbordet har endret seg, klonen på forsiden er ikke lik lenger (kjør tools/forside/dashklon.mjs og se over): ' + hvor);
  process.exit(lik ? 0 : 1);
}
fs.writeFileSync(fil, '// GENERERT av tools/forside/dashklon.mjs — ikke rediger. HTML-klon av dashbordet (site/no/dashboard.html) for lysbilde 2 i seksjon 3.\n// ' + meta.kilde + '\n' + innhold);
const kb = n => (n / 1024).toFixed(1) + ' KB';
console.log('kalenderen:', JSON.stringify(kal));
console.log('Oversikt:', JSON.stringify(ovs));
console.log('tall:', JSON.stringify(TALL));
console.log('regler:', sortert.length, '(Oversikt', fb.regler.length, '+ kalender', fa.regler.length + ') · keyframes med:', medKf.join(', ') || 'ingen', '· variabler fjernet:', fjernetVar, '· omregnet:', JSON.stringify(tellere), '· <img> i klonen:', fb.bilder + fa.bilder, '· @media hoppet over:', JSON.stringify([...new Set([...fb.hoppetMedia, ...fa.hoppetMedia])]));
console.log('dashklon.js:', kb(fs.statSync(fil).size), '(css', kb(Buffer.byteLength(css)), '· html', kb(Buffer.byteLength(helHtml)) + ')');
console.log('pageerror:', feil.length ? feil : 'ingen', '· kall mot prod (blokkert):', prod);
if (feil.length || prod) process.exit(1);

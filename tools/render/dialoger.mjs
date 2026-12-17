// tools/render/dialoger.mjs — alle ark og dialoger i dashbordet: fokus inn, fokus TILBAKE, ingen ring ved trykk, 44 px.
//
// For hver dialog, åpnet med sin EKTE knapp (trykk på telefon, 320 og 375):
//   1. trykk på åpneren → dialogen er åpen, fokus står i den, ingen fokusring (html.tastatur er av, ingen outline)
//   2. treffområdet til hver synlige kontroll i dialogen er ≥ 44 × 44 — MÅLT med elementFromPoint fra midten og utover,
//      så en usynlig ::after-utvidelse teller med (og en nabo som ligger oppå, trekker fra). Avkrysningsbokser og brytere
//      telles via etiketten sin.
//   3. trykk på lukkeknappen → dialogen er lukket, fokus står på åpneren, ingen ring
//   4. tastatur: fokus på åpneren, Enter → åpen; Tab til lukkeknappen, Enter → fokus tilbake på åpneren, MED ring
// Felles mekanisme: DialogFokus i <head> av dashboard.html. WebKit (iPhone-motoren) kjøres for et utvalg på 375.
// Alt under /api/** mockes (catch-all); ingen request når api.trybarberhq.com.
//   node tools/render/dialoger.mjs            (skjermbilder: .render-ut/dialoger/TESTDATA-<dialog>-<motor>-<bredde>.png)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { vekst } from './fixtures/billing.mjs';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';
import { datovelgerSvar } from './fixtures/datovelger.mjs';
import { statiskeGoogleFonter } from './fixtures/webkit-fonter.mjs';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';

const ROOT = process.env.BHQ_SITE || path.resolve(import.meta.dirname, '../../site');
const FIX  = path.resolve(import.meta.dirname, 'fixtures');
const OUT  = path.resolve(import.meta.dirname, '../../.render-ut/dialoger');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

// ── Mock-data (TESTDATA) ──
// Tidssonen er låst (16.12.2026): testbookingene lages med setHours, og dashbordet regner i Europe/Oslo. I en Linux-container (UTC)
// havnet «i dag kl. 23» på morgendagen i Oslo, og kalenderen i «bookingdetaljer» fikk ingen blokk. Node og nettleseren går nå begge på Oslo-tid.
process.env.TZ = 'Europe/Oslo';
const NAA = new Date();
const iDag = (t, m) => { const d = new Date(NAA); d.setHours(t, m, 0, 0); return d.toISOString(); };
const sidenDager = (n, t) => { const d = new Date(NAA); d.setDate(d.getDate() - n); d.setHours(t, 0, 0, 0); return d.toISOString(); };
const BOOKING = { id: '00000000-0000-4000-8000-000000000001', name: 'Ola Nordmann', service: 'Klipp', service_id: 's1', start: iDag(23, 0), end: iDag(23, 30),
  status: 'bekreftet', kilde: 'bookingside', phone: '+4791234567', price_nok: 350, price_label: '350 kr', created_at: iDag(8, 0), addons: [] };
const HOURS = [1, 2, 3, 4, 5, 6, 0].map(wd => ({ weekday: wd, is_closed: wd === 0, open_time: wd === 0 ? null : '09:00', close_time: wd === 0 ? null : '17:00',
  breaks: wd === 1 ? [{ weekday: 1, start_time: '12:00', end_time: '12:30' }] : [] }));
const RECENT = { limit: 10, customers: [{ customer_id: 'c1', name: 'Kari Hansen', phone: '+4790000003', referral_code: 'KARI1', last_visit_at: sidenDager(5, 10), last_service: 'Klipp' }] };
const SETTINGS = { referral_reward_recipient: 'begge', referral_discount_pct: 20, loyalty_enabled: true, loyalty_threshold: 10, loyalty_pct: 100, payment_methods: [], sms_paaminnelse_enabled: true };
const ANM = { anmeldelser: [{ id: 'a1', booking_id: 'b9', navn: 'Kari H.', kundenavn: 'Kari Hansen', tjeneste: 'Klipp', time: sidenDager(3, 11), rating: 5,
  tekst: 'Rask og presis.', kanal: 'sms', opprettet: sidenDager(2, 12), oppdatert: null, svar: null, svar_tidspunkt: null, rapportert: false, rapportert_tidspunkt: null }],
  antall: 1, snitt: 5, snitt_vises_offentlig: false, i_paaminnelse: true };
// «Før du drar» (Oversikt): en aktiv periode om 11 dager med to kunder, så «Endre» → arket «Meldingen de får» kan åpnes.
const ymd = n => { const d = new Date(NAA); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA', { timeZone: 'Europe/Oslo' }); };
const FOR_DU_DRAR = { aktiv: true, skjult: false, tilgang: 'full', periode: { fra: ymd(11), til: ymd(14), tilbake: ymd(15), dato_tekst: '' }, antall: 2,
  melding: { tekst: 'Jeg er borte noen dager. Vil du ha klipp før det, kan du booke her:', egen: false, standard: 'Jeg er borte noen dager. Vil du ha klipp før det, kan du booke her:', maks_tegn: 300, hilsen: 'Hei <fornavn>!', lenke: 'https://trybarberhq.com/grand-barber' },
  kunder: [{ customer_id: '00000000-0000-4000-8000-0000000000a1', navn: 'Jonas Berg', telefon: '+4791000001', siste_besok: ymd(-42), sendt: false, melding: 'Hei Jonas! Jeg er borte noen dager. Vil du ha klipp før det, kan du booke her: https://trybarberhq.com/grand-barber' },
           { customer_id: '00000000-0000-4000-8000-0000000000a2', navn: 'Ali Hassan', telefon: '+4791000002', siste_besok: ymd(-35), sendt: false, melding: 'Hei Ali! Jeg er borte noen dager. Vil du ha klipp før det, kan du booke her: https://trybarberhq.com/grand-barber' }] };
const QR_SVG = fs.readFileSync(path.join(FIX, 'anmeldelse-qr.svg'), 'utf8');
const REGLER = { skjoldStyrke: { min: 0.6, max: 1.4, default: 1 }, tskala: { min: 0.6, max: 1.6, default: 1, step: 0.05 }, barber: { morkSperret: false, utseendeVersjon: 1789041600000 },
  maler: { tekst: { bilder: 0, formater: { '4:5': { bakgrunner: ['mork', 'beige', 'lys'], qr: true }, '9:16': { bakgrunner: ['mork', 'beige', 'lys'], qr: true } } },
           mal2: { bilder: 1, formater: { '4:5': { bakgrunner: ['mork', 'beige'], qr: true }, '9:16': { bakgrunner: ['mork', 'beige'], qr: true } } },
           'fire-bilder': { bilder: 4, formater: { '4:5': { bakgrunner: ['mork', 'beige'], qr: true } } } } };
const MAL2_LAYOUT = fs.readFileSync(path.join(FIX, 'plakat-mal2-layout.json'), 'utf8');
const MAL2_PREVIEW = fs.readFileSync(path.join(FIX, 'plakat-mal2-preview.html'), 'utf8');
const BILDE = fs.readFileSync(path.join(ROOT, 'no/images/layout-showcase.webp'));
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAAMCAQABsaG/AAAAAElFTkSuQmCC', 'base64');
const STORY = '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}.s{width:1080px;height:1920px;background:#141414;color:#fff;font:700 80px system-ui;display:flex;align-items:center;justify-content:center}</style></head><body><div class="s">Ledige timer</div></body></html>';

let mocket = 0;
async function kobleMock(page, ut) {
  await page.route('**/*', route => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
    if (u.hostname === 'localhost' && p.startsWith('/book/_/datovelger')) return route.fulfill(datovelgerSvar(req.url()));
    if (u.hostname === 'localhost' && p.startsWith('/images/')) return route.fulfill({ status: 200, contentType: 'image/webp', body: BILDE });
    if (u.hostname === 'localhost' && !p.startsWith('/api/')) return route.continue();
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
    if (!p.startsWith('/api/')) { if (u.hostname === 'api.trybarberhq.com' && p.startsWith('/images/')) return route.fulfill({ status: 200, contentType: 'image/webp', body: BILDE });
      ut.push(req.url()); return route.abort(); }
    mocket++;
    const J = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (m !== 'GET' && m !== 'HEAD') return J({ ok: true, berorte: [] });           // skriv besvares lokalt og når aldri noe
    if (p === '/api/dashboard/billing/status') return J(vekst({ page_status: 'live', sidemal: 'v2' }));
    if (p === '/api/dashboard/profile') return J({ hasPassword: true, name: 'Grand Barber', shop: 'Grand Barber', email: 'post@grandbarber.no', slug: 'grand-barber', booking_horizon_days: 28, grafstil: 'gradient' });
    if (p === '/api/dashboard/bookings') return J([BOOKING]);
    if (p === '/api/dashboard/services') return J({ hoved: [{ id: 's1', name: 'Klipp', price: 350, duration: 30, min: 30, sort: 0 }], tillegg: [] });
    if (p === '/api/dashboard/hours') return J(HOURS);
    if (p === '/api/dashboard/date-overrides') return J({ overrides: [] });
    if (p === '/api/dashboard/ledige') return J({ dato: u.searchParams.get('dato'), antall: 3, vis_banner: false });
    if (p === '/api/dashboard/settings') return J(SETTINGS);
    if (p === '/api/dashboard/customers/recent') return J(RECENT);
    if (p === '/api/dashboard/anmeldelser') return J(ANM);
    if (p === '/api/dashboard/for-du-drar') return J(FOR_DU_DRAR);
    if (p === '/api/dashboard/anmeldelser/qr') return J({ url: 'https://trybarberhq.com/r/q/grand-barber', qr_svg: QR_SVG });
    if (p === '/api/dashboard/anmeldelser/qr.png') return route.fulfill({ status: 200, contentType: 'image/png', body: PNG1 });
    if (p === '/api/dashboard/images') return J([{ id: '1', slot: 'galleri', url: '/images/raw/1', sort_order: 0 }]);
    if (p === '/api/dashboard/loyalty') return J({ enabled: true, threshold: 10, pct: 100, count_history: false, participants: [], eligible: [], totals: { in_progress: 0, ready: 0, redeemed_month: 0, participants: 0, eligible: 0 } });
    if (p === '/api/dashboard/plakat/regler') return J(REGLER);
    if (p === '/api/dashboard/plakat/layout') return route.fulfill({ status: 200, contentType: 'application/json', body: MAL2_LAYOUT });
    if (p === '/api/dashboard/plakat/preview') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: MAL2_PREVIEW });
    if (p === '/api/dashboard/plakat/render') return route.fulfill({ status: 200, contentType: 'image/png', body: PNG1 });
    if (p.endsWith('/story/ledige-timer/data')) return J({ tjenester: 1, valgt_dager: 4, tilgjengelige_dager: 7, undertekst: 'denne uka', oppdatert: 'Oppdatert tor 14:30', dager: [] });
    if (p.endsWith('/story/ledige-timer/preview')) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: STORY });
    if (p.endsWith('/story/ledige-timer/render')) return route.fulfill({ status: 200, contentType: 'image/png', body: PNG1 });
    return J(/images|recent|referrals|winback|customers|sms-logg|bookings/.test(p) ? [] : {});
  });
}

// ── Mål i siden ──
const KONTROLLER = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=radio], [role=switch]';
// Treffområdet gjennom midten av elementet, målt med elementFromPoint (0,5 px steg, maks 60 px hver vei).
const TREFF = ({ rot, sel }) => {
  const d = document.querySelector(rot); if (!d) return [];
  const ut = [];
  for (const el of d.querySelectorAll(sel)) {
    if (el.closest('[aria-hidden="true"],[inert]') || !(el.checkVisibility ? el.checkVisibility() : el.getClientRects().length)) continue;
    const r0 = el.getBoundingClientRect(); if (r0.width < 1 || r0.height < 1) {
      // visuelt skjult kontroll (bryter/avkrysning) — måles via etiketten hvis den har en
      if (!(el.labels && el.labels.length) && !el.closest('label')) continue; }
    const skjult = r0.width < 4 || r0.height < 4 || getComputedStyle(el).opacity === '0';   // bryter/avkrysning tegnet av etiketten
    const mal = skjult ? ((el.labels && el.labels[0]) || el.closest('label') || el) : el;
    mal.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = mal.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const egne = [el, ...(el.labels || [])]; const lbl = el.closest('label'); if (lbl) egne.push(lbl);
    const treff = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && egne.some(o => o === e || o.contains(e)); };
    const navn = (el.getAttribute('aria-label') || el.textContent || el.placeholder || el.name || el.id || el.type || '').trim().replace(/\s+/g, ' ').slice(0, 34);
    const id = el.id ? '#' + el.id : el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '');
    if (!treff(cx, cy)) { ut.push({ navn, id, w: 0, h: 0, dekket: true }); continue; }
    const strekk = (dx, dy) => { let s = 0; while (s < 60 && treff(cx + dx * (s + 0.5), cy + dy * (s + 0.5))) s += 0.5; return s; };
    // En synlig kontroll skal treffes av SEG SELV midt på — ikke av etiketten/beholderen rundt (en ::after på etiketten la seg
    // oppå avkrysningsboksen, 09.12.2026). Gjelder ikke visuelt skjulte kontroller, de tegnes av etiketten med vilje.
    const selv = skjult || (e => !!e && (e === el || el.contains(e)))(document.elementFromPoint(cx, cy));
    ut.push({ navn, id, w: strekk(-1, 0) + strekk(1, 0), h: strekk(0, -1) + strekk(0, 1), vw: Math.round(r0.width), vh: Math.round(r0.height), selv });
  }
  return ut;
};
// Fokus og ring akkurat nå. «Ring» = html.tastatur er på OG det fokuserte elementet tegner outline eller box-shadow-ring.
const FOKUS = ({ rot, aapner }) => {
  const a = document.activeElement, d = document.querySelector(rot), o = aapner ? document.querySelector(aapner) : null;
  const cs = a && a !== document.body ? getComputedStyle(a) : null;
  const tegner = !!cs && ((cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1) || /rgb/.test(cs.boxShadow) && cs.boxShadow !== 'none');
  const navn = a ? (a.id ? '#' + a.id : a.tagName.toLowerCase() + (typeof a.className === 'string' && a.className ? '.' + a.className.split(' ')[0] : '')) : '-';
  return { inne: !!(d && a && d.contains(a)), paaAapner: !!(o && a === o), tastatur: document.documentElement.classList.contains('tastatur'),
    ring: document.documentElement.classList.contains('tastatur') && tegner, outline: tegner, navn,
    aapen: !!(d && (d.checkVisibility ? d.checkVisibility() : d.getClientRects().length)) };
};

// ── Dialogene ──
// aapner: selektor for den EKTE knappen (trykkes). foer: gjør klar (fane, trekkspill). rot: elementet som ER dialogen.
// lukk: selektor for lukkeknappen. Åpneren merkes med data-dlg-aapner så den kan finnes igjen etter at siden har tegnet.
const aapneAcc = async (page, sel) => { await page.evaluate(s => { const h = document.querySelector(s + ' .acc-head'); if (h && h.getAttribute('aria-expanded') !== 'true') h.click(); }, sel); await page.waitForTimeout(350); };
const fane = (page, id) => page.evaluate(id => switchPanel(id), id).then(() => page.waitForTimeout(600));
async function plakatEttBilde(page) {
  await fane(page, 'vekst'); await aapneAcc(page, '#accVerv');
  await page.click('#plakatOpenVerving'); await page.waitForSelector('.plakat-kort', { timeout: 6000 }); await page.waitForTimeout(400);
  await page.locator('.plakat-kort', { hasText: 'Ett bilde' }).click(); await page.waitForSelector('.pk-bildeknapper-btn:not([disabled])', { timeout: 6000 }); await page.waitForTimeout(500);
}
const DIALOGER = [
  { navn: 'pauser', foer: p => fane(p, 'tjenester'), aapner: '#pauseBtn', rot: '#pauseBackdrop', lukk: '#pauseClose', webkit: true },
  { navn: 'legg-til-booking', foer: p => fane(p, 'oversikt'), aapner: '#upLeggTil', rot: '#bkNyBackdrop', lukk: '#bkNyLukk', webkit: true },
  { navn: 'tjenestearket', foer: p => fane(p, 'tjenester'), aapner: '#tjListe-h .tj-knapp[data-tj="rediger"], .tj-rad .tj-knapp[data-tj="rediger"]', rot: '#tjArk', lukk: '#tjArkLukk' },
  { navn: 'varierer', foer: p => fane(p, 'tjenester'), aapner: '#atModus [data-modus="varierer"]', rot: '#atBekreft', lukk: '#atBekreftX' },
  { navn: 'meld-fra', foer: p => fane(p, 'abonnement'), aapner: '#meldFraApne', rot: '#meldArk', lukk: '#meldLukk' },
  { navn: 'for-du-drar-melding', foer: async p => { await fane(p, 'oversikt'); await p.waitForSelector('#fddEndre', { state: 'visible', timeout: 6000 }); }, aapner: '#fddEndre', rot: '#fddArk', lukk: '#fddArkLukk', webkit: true },
  { navn: 'anmeldelser', foer: p => fane(p, 'vekst'), aapner: '#anmRad', rot: '#anmBackdrop', lukk: '#anmLukk', webkit: true },
  { navn: 'kalender', foer: p => fane(p, 'oversikt'), aapner: '#calOpenUpcoming', rot: '#calOverlay', lukk: '#calClose', webkit: true },
  { navn: 'bookingdetaljer', foer: async p => { await fane(p, 'oversikt'); await p.click('#calOpenUpcoming'); await p.waitForSelector('#calOverlay .cal-block', { timeout: 6000 }); await p.waitForTimeout(300); },
    aapner: '#calOverlay .cal-block', rot: '#bkDetailBackdrop', lukk: '#bkDetailBackdrop .bk-detail-close', webkit: true },
  { navn: 'verving', foer: async p => { await fane(p, 'vekst'); await aapneAcc(p, '#accVerv'); await p.waitForSelector('#vervSendList .verv-btn:not([disabled])', { timeout: 6000 }); },
    aapner: '#vervSendList .verv-btn:not([disabled])', rot: '#vervModal', lukk: '#vervCancel' },
  { navn: 'plakat', foer: async p => { await fane(p, 'vekst'); await aapneAcc(p, '#accVerv'); }, aapner: '#plakatOpenVerving', rot: '#plakatOverlay', lukk: '#plakatX' },
  { navn: 'plakat-endre-bilde', foer: plakatEttBilde, aapner: '.pk-bildeknapper-btn:nth-child(2)', rot: '.pk-bildevelg', lukk: '.pk-bildevelg .pk-crop-x' },
  { navn: 'plakat-beskjaer', foer: plakatEttBilde, aapner: '.pk-bildeknapper-btn:nth-child(1)', rot: '.pk-crop', lukk: '.pk-crop .pk-crop-x' },
  // Skjermer inni en dialog uten egen åpne/lukke-runde: bare treffområdene.
  { navn: 'plakat-rediger', bareTreff: true, foer: plakatEttBilde, rot: '#plakatOverlay' },
  // Bare selve datovelgeren (den ligger oppå dagstripa, som er målt i «kalender»).
  { navn: 'kalender-datovelger', bareTreff: true, foer: async p => { await fane(p, 'oversikt'); await p.click('#calOpenUpcoming'); await p.waitForTimeout(400);
      await p.click('#calDateBtn'); await p.waitForTimeout(400); }, rot: '#calOverlay .cal-monthpick',
    // Mobil: panelet i full bredde (16 px marg hver side), dagene 44 px høye (Henrik 09.12.2026).
    ekstra: async (p, id) => { const m = await p.evaluate(() => { const r = document.querySelector('.cal-monthpick').getBoundingClientRect();
        const d = document.querySelector('.cal-mp-day').getBoundingClientRect(); return { v: Math.round(r.left), h: Math.round(innerWidth - r.right), dagH: d.height }; });
      sjekk(m.v === 16 && m.h === 16 && m.dagH >= 44, `${id}: datovelgeren i full bredde (16 px marg), dagene 44 px høye`, JSON.stringify(m)); } },
  { navn: 'story', foer: p => fane(p, 'vekst'), aapner: '#storyOpen', rot: '#storyOverlay', lukk: '#storyX' },
  // Beskjæringen åpnes fra Din side (Bilder-steget, dinside-v2.js) — egen mock (fixturen for Din side).
  { navn: 'beskjaering', dinside: true, foer: async p => { await p.waitForSelector('#dv2Steg button[data-steg]', { timeout: 8000 });
      await p.locator('#dv2Steg button[data-steg]', { hasText: 'Bilder' }).click(); await p.waitForSelector('[data-h="beskjaer"]', { timeout: 6000 }); await p.waitForTimeout(300); },
    aapner: '[data-h="beskjaer"]', rot: '#cropModal', lukk: '#cropCancel' },
];

async function side(browser, motor, bredde, dlg) {
  const ctx = await browser.newContext({ viewport: { width: bredde, height: 760 }, deviceScaleFactor: 2, isMobile: motor === 'chromium', hasTouch: true, timezoneId: 'Europe/Oslo' });
  await ctx.addInitScript(() => { try { localStorage.setItem('bhq-theme', 'dark'); sessionStorage.removeItem('bhq-plakat'); } catch (_) {} });
  const page = await ctx.newPage(); const errs = [], ut = [];
  page.on('pageerror', e => errs.push(e.message));
  if (motor === 'webkit') await statiskeGoogleFonter(page);
  if (dlg.dinside) {
    ut.dinside = await installerDinSideMock(page, {});   // fixturen svarer på alt mot api-verten (også /fonts og /images) og teller prodkall i .prod
    await page.goto(`http://localhost:${PORT}/no/dashboard.html#dinside`, { waitUntil: 'networkidle' });
  } else {
    await kobleMock(page, ut);
    await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'networkidle' });
  }
  await page.waitForTimeout(800);
  return { ctx, page, errs, ut };
}
const prodkall = ut => [...ut, ...(ut.dinside && ut.dinside.prod ? [`${ut.dinside.prod} prodkall (Din side-mocken)`] : [])];
const merkAapner = (page, sel) => page.evaluate(sel => { document.querySelectorAll('[data-dlg-aapner]').forEach(e => e.removeAttribute('data-dlg-aapner'));
  const e = [...document.querySelectorAll(sel)].find(x => x.checkVisibility ? x.checkVisibility() : x.getClientRects().length); if (!e) return false;
  e.setAttribute('data-dlg-aapner', ''); e.scrollIntoView({ block: 'center' }); return true; }, sel);
const vent = ms => new Promise(r => setTimeout(r, ms));

const smaa = [];   // alle kontroller under 44 × 44, for oppsummeringen
// Målingen går i 0,5 px-steg fra midten, så en flate på nøyaktig 44 px kan måles til 43,5. Grensen er derfor 43,5.
const MIN = 43.5;
const forLiten = k => k.w < MIN || k.h < MIN;
// Dagene i kalenderens datovelger (Henrik 09.12.2026): på mobil går panelet i full bredde med 44 px høye dager. Sju kolonner
// får ikke 44 px i bredden på 320 (målt 35,7) — der godtas bredden, men høyden må være 44. Fra 375 gjelder 44 × 44 som ellers.
const GODTATT = (k, bredde) => /\bcal-mp-day\b/.test(k.id) && bredde < 375 && k.h >= MIN && !k.dekket;
const varsler = [];
function vurderTreff(id, dlg, bredde, t) {
  const beskriv = k => `«${k.navn}» ${k.id} ${k.dekket ? 'DEKKET midt på' : `${k.w}×${k.h} (synlig ${k.vw}×${k.vh})`}`;
  const under = t.filter(forLiten), feil = under.filter(k => !GODTATT(k, bredde)), smale = under.filter(k => GODTATT(k, bredde));
  for (const k of under) smaa.push({ dialog: dlg.navn, bredde, godtatt: GODTATT(k, bredde) ? 'ja' : '', ...k });
  sjekk(t.length > 0 && !feil.length, `${id}: alle ${t.length - smale.length} kontroller har treffområde ≥ 44 × 44`, t.length ? feil.map(beskriv).join(' · ') : 'ingen kontroller funnet');
  const tildekt = t.filter(k => k.selv === false);
  sjekk(!tildekt.length, `${id}: ingen kontroll er tildekket midt på av etiketten/beholderen sin`, tildekt.map(k => `«${k.navn}» ${k.id}`).join(' · '));
  if (smale.length) varsler.push(`${id}: ${smale.length} dager i datovelgeren er 44 px høye, men smalere enn 44 (godtatt på ${bredde}), f.eks. ${beskriv(smale[0])}`);
}
async function kjor(browser, motor, bredde, dlg) {
  const id = `${dlg.navn} · ${motor} · ${bredde}`;
  const { ctx, page, errs, ut } = await side(browser, motor, bredde, dlg);
  try {
    await dlg.foer(page);
    if (dlg.bareTreff) {   // ingen egen dialog å åpne/lukke — bare treffområdene på en skjerm inni en dialog
      vurderTreff(id, dlg, bredde, await page.evaluate(TREFF, { rot: dlg.rot, sel: KONTROLLER }));
      if (dlg.ekstra) await dlg.ekstra(page, id);
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(OUT, `TESTDATA-${dlg.navn}-${motor}-${bredde}.png`) });
      throw { ferdig: true };
    }
    sjekk(await merkAapner(page, dlg.aapner), `${id}: åpneren finnes og er synlig`, dlg.aapner);
    // 1. Trykk på åpneren
    await page.tap('[data-dlg-aapner]'); await page.waitForTimeout(700);
    let f = await page.evaluate(FOKUS, { rot: dlg.rot, aapner: '[data-dlg-aapner]' });
    sjekk(f.aapen, `${id}: trykk åpner dialogen`);
    sjekk(f.inne, `${id}: trykk — fokus står i dialogen`, `fokus på ${f.navn}`);
    sjekk(!f.ring && !f.tastatur, `${id}: trykk — ingen fokusring`, `ring ${f.ring}, tastatur ${f.tastatur}, på ${f.navn}`);
    await page.screenshot({ path: path.join(OUT, `TESTDATA-${dlg.navn}-${motor}-${bredde}.png`) });
    // 2. Treffområder (bare Chromium; geometrien er lik i begge motorene for disse elementene)
    if (motor === 'chromium') {
      vurderTreff(id, dlg, bredde, await page.evaluate(TREFF, { rot: dlg.rot, sel: KONTROLLER }));
      await page.evaluate(() => scrollTo(0, 0));
    }
    // 3. Trykk på lukkeknappen
    await page.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, dlg.lukk);
    await page.tap(dlg.lukk); await page.waitForTimeout(500);
    f = await page.evaluate(FOKUS, { rot: dlg.rot, aapner: '[data-dlg-aapner]' });
    sjekk(!f.aapen, `${id}: lukkeknappen lukker`);
    sjekk(f.paaAapner, `${id}: trykk-lukket — fokus tilbake på åpneren`, `fokus på ${f.navn}`);
    sjekk(!f.ring, `${id}: trykk-lukket — ingen fokusring`, `ring på ${f.navn}`);
    // 4. Tastatur: åpneren fokusert etter Tab, Enter åpner; Tab til lukkeknappen, Enter lukker
    if (!(await page.$('[data-dlg-aapner]'))) await merkAapner(page, dlg.aapner);
    await page.keyboard.press('Tab'); await page.focus('[data-dlg-aapner]'); await page.keyboard.press('Enter'); await page.waitForTimeout(700);
    f = await page.evaluate(FOKUS, { rot: dlg.rot, aapner: '[data-dlg-aapner]' });
    sjekk(f.aapen && f.inne, `${id}: Enter på åpneren — åpen, fokus i dialogen`, `åpen ${f.aapen}, fokus på ${f.navn}`);
    let naadd = false;
    for (let i = 0; i < 60 && !naadd; i++) { await page.keyboard.press('Tab'); naadd = await page.evaluate(s => document.activeElement === document.querySelector(s), dlg.lukk); }
    if (!naadd) await page.focus(dlg.lukk);   // fokusfelle mangler/kontrollen ligger langt ned — fokuser direkte (tastatur er siste inndata)
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    f = await page.evaluate(FOKUS, { rot: dlg.rot, aapner: '[data-dlg-aapner]' });
    sjekk(!f.aapen, `${id}: Enter på lukkeknappen lukker${naadd ? '' : ' (nådd med focus(), ikke Tab)'}`);
    sjekk(f.paaAapner && f.ring, `${id}: tastatur-lukket — fokus tilbake på åpneren MED ring`, `fokus på ${f.navn}, ring ${f.ring}`);
  } catch (e) { if (!e.ferdig) sjekk(false, `${id}: kjøringen fullføres`, String(e.message).split('\n')[0]); }
  sjekk(!errs.length, `${id}: ingen JS-feil`, errs.join(' | '));
  sjekk(!prodkall(ut).length, `${id}: ingen umocket kall ut av localhost`, prodkall(ut).join(' | '));
  await ctx.close();
}

const cr = await chromium.launch();
// BARE=navn,navn kjører bare de dialogene (feilsøking); uten BARE kjøres alle.
const BARE = process.env.BARE ? process.env.BARE.split(",") : null;
const VALGT = DIALOGER.filter(d => !BARE || BARE.includes(d.navn));
for (const bredde of [320, 375]) for (const dlg of VALGT) await kjor(cr, "chromium", bredde, dlg);
await cr.close();
const wk = await webkit.launch();
for (const dlg of VALGT.filter(d => d.webkit)) await kjor(wk, 'webkit', 375, dlg);
await wk.close();

// Statisk: alle dialogrøtter i markupen har role=dialog/alertdialog eller data-dialog-rot (det er det DialogFokus ser etter).
{
  const src = fs.readFileSync(path.join(ROOT, 'no/dashboard.html'), 'utf8');
  sjekk(/window\.DialogFokus=/.test(src), 'Statisk: DialogFokus finnes i dashboard.html');
  const roter = ['pauseBackdrop', 'bkNyBackdrop', 'tjArk', 'atBekreft', 'meldArk', 'anmBackdrop', 'calOverlay', 'bkDetailBackdrop', 'vervModal', 'plakatOverlay', 'storyOverlay', 'cropModal'];
  const uten = roter.filter(id => { const m = src.match(new RegExp(`<[a-z]+\\b[^>]*id="${id}"[^>]*>`)); return !m || !/role="(alert)?dialog"|data-dialog-rot/.test(m[0]); });
  sjekk(!uten.length, 'Statisk: alle dialogrøttene er merket (role=dialog / data-dialog-rot)', uten.join(', '));
  sjekk(/lag\.className='pk-crop'; lag\.setAttribute\('role','dialog'\)/.test(src) && /lag\.className='pk-bildevelg'; lag\.setAttribute\('role','dialog'\)/.test(src),
    'Statisk: plakatens Beskjær- og Velg bilde-lag er role=dialog');
}
if (smaa.length) { console.log('\nKontroller under 44 × 44:'); console.table(smaa); }
if (varsler.length) console.log('\nVARSEL (ikke rødt):\n  ' + varsler.join('\n  '));
sjekk(mocket > 0, 'Mocken svarte på API-kall');
console.log(`\nSkjermbilder: ${OUT}`);
server.close();
ferdig();

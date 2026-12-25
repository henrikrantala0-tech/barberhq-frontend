// tools/render/fixtures/dashbord-full.mjs — HELE dashbordet med testdata, til vakter som går over alle fanene (popup-plassering,
// konsollfeil, trykkflater, kontrast). Bygger på fixtures/dinside-v2.mjs (catch-all for /api/** og api.trybarberhq.com — ingenting når
// prod) og legger rikere svar oppå for Oversikt, Vekst, Tjenester & tider og Konto, pluss Lag story, Før du drar og Varsler.
//   const d = await apneDashbord(browser, { bredde: 375, tema: 'dark' });   // { ctx, page, m, feil, konsoll }
// Testdataene er relative til «nå» (Oslo), så I DAG og KOMMENDE alltid har innhold. Navnene er oppdiktede (TESTDATA).
import fs from 'node:fs';
import path from 'node:path';
import { installerDinSideMock } from './dinside-v2.mjs';
import { installerForDuDrarMock, fddData } from './for-du-drar.mjs';
import { v2, vekst } from './billing.mjs';
import { startServer } from './forside-felles.mjs';

const UUID = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NAVN = ['Ola Nordmann', 'Kari Hansen', 'Jonas Berg', 'Ali Rahimi', 'Emil Johansen', 'Ida Larsen', 'Madhav Singh', 'Per Olsen', 'Sander Lie', 'Mohammed Ahmed'];
const TJ = [['Skin fade', 40, 450], ['Herreklipp', 30, 350], ['Klipp & skjegg', 45, 500], ['Skjeggtrim', 20, 200]];

function bookinger(naa = Date.now()) {
  const ut = []; let n = 0;
  const leggTil = (ms, i, x = {}) => { const [svc, min, kr] = TJ[i % TJ.length], s = new Date(ms);
    ut.push({ id: UUID(++n), name: NAVN[n % NAVN.length], service: svc, start: s.toISOString(), end: new Date(ms + min * 6e4).toISOString(),
      status: 'bekreftet', kilde: 'bookingside', phone: '+4791234' + String(500 + n).padStart(3, '0'), price_label: kr + ' kr', price: kr, avlyst_av: null, avlyst_at: null, ...x }); };
  // Dagtid i Oslo: 10:00, 12:00, 14:00, 16:00 (UTC+1 om vinteren — godt nok for testdata).
  const time = 36e5, midnatt = Date.parse(new Date(naa).toLocaleDateString('en-CA', { timeZone: 'Europe/Oslo' }) + 'T00:00:00+01:00');
  for (let d = -20; d <= 9; d++) for (let k = 0; k < (d % 3 === 0 && d !== 0 ? 2 : 4); k++) {
    // i dag er den siste kl 23, så I DAG alltid har en kommende time
    const ms = midnatt + d * 864e5 + (10 + k * 2) * time + (d === 0 && k === 3 ? 7 * time : 0);
    leggTil(ms, d + k + 40, ms < naa ? { status: k === 3 && d % 5 === 0 ? 'no_show' : 'fullfort' } : {}); }
  return ut;
}
const dag = (dOff, kr, n) => ({ day: new Date(Date.now() + dOff * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/Oslo' }), revenue: kr, count: n, new: Math.min(1, n), returning: Math.max(0, n - 1) });
const ym = off => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + off); return d.toLocaleDateString('en-CA', { timeZone: 'Europe/Oslo' }).slice(0, 7); };

export const DATA = {
  profile: { slug: 'grand-barber', email: 'grand@barber.no', hasPassword: true, name: 'Henrik', shop: 'Grand Barber', address: 'Storgata 1, 0155 Oslo',
    tagline: 'Fades & klassisk', bio: 'Presisjon i hvert klipp.', booking_horizon_days: 28, grafstil: 'gradient' },
  services: { hoved: [{ id: 1, name: 'Skin fade', price: 450, min: 40 }, { id: 2, name: 'Herreklipp', price: 350, min: 30 }, { id: 3, name: 'Klipp & skjegg', price: 500, min: 45 }],
    tillegg: [{ id: 4, name: 'Hårvask', price: 80, min: 10 }] },
  hours: [1, 2, 3, 4, 5].map(wd => ({ weekday: wd, is_closed: false, open_time: '10:00', close_time: '18:00', breaks: wd === 3 ? [{ start: '13:00', end: '13:30' }] : [] }))
    .concat([6, 0].map(wd => ({ weekday: wd, is_closed: wd === 0, open_time: '10:00', close_time: '15:00', breaks: [] }))),
  stats: () => ({ daily: Array.from({ length: 90 }, (_, i) => dag(i - 89, (i * 37) % 7 === 0 ? 0 : 900 + ((i * 53) % 9) * 250, 2 + (i % 5))),
    months_with_data: [ym(-3), ym(-2), ym(-1)], months: [ym(-5), ym(-4), ym(-3), ym(-2), ym(-1), ym(0)].map((m, i) => ({ ym: m, customers: 20 + i * 4, klipp: 24 + i * 5, nye: 5, gjengangere: 19 + i * 5 })),
    record_customers_month: { ym: ym(-1), customers: 36 }, completed_all_time: 214, current_week_revenue: 6550, best_week_revenue: 13950, best_week_start: '2026-07-13', best_week_approximate: false,
    weekly_revenue: Array.from({ length: 10 }, (_, i) => ({ week_start: new Date(Date.now() - (i + 1) * 7 * 864e5).toISOString().slice(0, 10), revenue: 6000 + i * 900 })) }),
  // Formen Konto → Vekst-kortet leser (lastKontoHentet): { hentetInn: { total, rebooking{aktivert,kunder}, vervet } }.
  attribution: { period: 'maaned', hentetInn: { total: { count: 12, revenue: 4200 }, rebooking: { count: 9, revenue: 3150, aktivert: true, kunder: 7 }, vervet: { count: 3, revenue: 1050 } } },
  momentum: { show: true, overdue: 3, returning: 20 },
  settings: { sms_paaminnelse_enabled: true, sms_rebooking_enabled: false, rebooking_interval_days: 35, rebooking_klare_naa: 23, referral_reward_recipient: 'begge', referral_discount_pct: 20,
    payment_methods: ['Vipps', 'Kontant'], grafstil: 'gradient' },
  winback: { no_show: [{ id: 1, name: 'Ola Nordmann', phone: '+4790000000', last_visit_at: '2026-10-01' }], lapsed: [{ id: 2, name: 'Kari Hansen', phone: '+4790000001', last_visit_at: '2026-08-01' }] },
  referrals: [{ id: 1, name: 'Per Olsen', phone: '+4790000002', referral_code: 'abc123', last_service: 'Herreklipp', days_since: 5 }],
  loyalty: { enabled: true, threshold: 10, pct: 100, count_history: false, activated_at: '2026-09-01T10:00:00Z',
    participants: [{ customer_id: UUID(91), name: 'Jonas Berg', phone: '+4790000003', opt_in_at: '2026-09-02T10:00:00Z', stamps: 10, reward_ready: true },
      { customer_id: UUID(92), name: 'Emil Johansen', phone: '+4790000004', opt_in_at: '2026-09-03T10:00:00Z', stamps: 4, reward_ready: false }],
    eligible: [{ customer_id: UUID(93), name: 'Ida Larsen', phone: '+4790000005', last_visit: '2026-11-01', completed_count: 3 }],
    totals: { in_progress: 1, ready: 1, redeemed_month: 0, participants: 2, eligible: 1 } },
  anmeldelser: { anmeldelser: [{ id: UUID(81), booking_id: UUID(1), navn: 'Ola N.', kundenavn: 'Ola Nordmann', tjeneste: 'Skin fade', time: '2026-12-01T10:00:00Z', rating: 5,
    tekst: 'Beste fade i byen.', kanal: 'sms', opprettet: '2026-12-01T12:00:00Z', oppdatert: null, svar: null, svar_tidspunkt: null, rapportert: false, rapportert_tidspunkt: null }],
    antall: 1, snitt: 5, snitt_vises_offentlig: false, i_paaminnelse: true },
  smsLogg: [{ id: 1, sendt_at: new Date(Date.now() - 864e5).toISOString(), type: 'paaminnelse', navn: 'Ola Nordmann', status: 'levert' }],
  google: { connected: false, scope_ok: true },
  recent: [{ id: 11, name: 'Sander Lie', phone: '+4790000011', last_service: 'Skin fade', last_visit_at: new Date(Date.now() - 4 * 864e5).toISOString(), days_since: 4, referral_code: 'sander1' },
    { id: 12, name: 'Mohammed Ahmed', phone: '+4790000012', last_service: 'Herreklipp', last_visit_at: new Date(Date.now() - 9 * 864e5).toISOString(), days_since: 9, referral_code: 'moha12' }],
  aktivering: { har_bookingside_booking: true, har_booking: true },
  push: { tilgjengelig: true, public_key: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U', abonnert: false, enheter: 0 },
  pushInnst: { tilgjengelig: true, ved_booking: true, for_timen: null },
};

// Som backend (smsMaler.js): påminnelse uten avmelding, rebooking = første melding, rebooking_2 = siste (godkjent tekst 25.12.2026).
const AVM = '\n\nAvmeld: trybarberhq.com/a/EKSEMPEL01';
export const SMS_TEKST = { paaminnelse: 'Hei Jonas! Minner om timen din hos Grand Barber i morgen kl 14:00.', rebooking: 'Hei Jonas! Klar for ny time hos Grand Barber? trybarberhq.com/grand-barber' + AVM,
  rebooking_2: 'Hei Jonas! Lenge siden sist. Ny klipp hos Grand Barber? trybarberhq.com/grand-barber' + AVM };

// opts: billing (v2()|vekst()), data: overstyr deler av DATA, fdd: fddData-argumenter (null = ingen Før du drar), lagring: localStorage
export async function installerDashbordMock(page, opts = {}) {
  const b = opts.billing || vekst({ sidemal: 'v2', page_status: 'live', publisert_at: new Date(Date.now() - 30 * 864e5).toISOString() });
  const m = await installerDinSideMock(page, { billing: b, story: opts.story });
  const D = { ...DATA, ...(opts.data || {}) }, bk = opts.bookinger || bookinger();
  // langtNavn: den nærmeste kommende bookingen (i dag kl 23) får dette navnet (kanttilfeller).
  if (opts.langtNavn) { const k = bk.filter(b => Date.parse(b.start) > Date.now()).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0]; if (k) k.name = opts.langtNavn; }
  // fddFerdig: ferdige data i fixtures/for-du-drar-formen (f.eks. med egne navn); ellers fddData(opts.fdd). null = ingen.
  if (opts.fdd !== null) await installerForDuDrarMock(page, opts.fddFerdig || fddData(opts.fdd || {}));
  // Registrert ETTER Din side-mocken → vinner for disse stiene; resten faller tilbake dit (catch-all).
  await page.route(u => { const p = new URL(u).pathname; return p.startsWith('/api/dashboard/') && !/\/(din-side|preview|images|billing|for-du-drar|story)(\/|$)/.test(p); }, route => {
    const rq = route.request(), u = new URL(rq.url()), p = u.pathname.replace('/api/dashboard', ''), M = rq.method();
    const json = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (M === 'GET') {
      if (p === '/profile') return json(D.profile);
      if (p === '/services') return json(D.services);
      if (p === '/hours') return json(D.hours);
      if (p === '/stats') return json(typeof D.stats === 'function' ? D.stats() : D.stats);
      if (p === '/stats/month') return json({ days: [], month_total: { count: 0, revenue: 0 } });
      if (p === '/attribution') return json(D.attribution);
      if (p === '/momentum') return json(D.momentum);
      if (p === '/settings') return json(D.settings);
      if (p === '/sms-preview') { const t = SMS_TEKST[u.searchParams.get('kind')]; return t ? json({ kind: u.searchParams.get('kind'), body: t, tegn: t.length, segmenter: 1, gsm7: true, transaksjonell: !/Avmeld/.test(t) }) : json({ error: 'ukjent kind' }, 400); }
      if (p === '/winback') return json(D.winback);
      if (p === '/referrals') return json(D.referrals);
      if (p === '/loyalty') return json(D.loyalty);
      if (p === '/anmeldelser') return json(D.anmeldelser);
      if (p === '/sms-logg') return json(D.smsLogg);
      if (p === '/google/status') return json(D.google);
      if (p === '/aktivering') return json(D.aktivering);
      if (p === '/bookings') return json(bk);
      if (p === '/date-overrides') return json({ overrides: [] });
      if (p === '/push/status') return json(D.push);
      if (p === '/push/innstillinger') return json(D.pushInnst);
      if (p === '/customers/recent') return json({ customers: D.recent });
      if (p === '/booking-settings') return json({ cluster_bookings: false, booking_horizon_days: 28 });
    }
    if (p === '/push/innstillinger' && M === 'PUT') { let b2 = {}; try { b2 = rq.postDataJSON(); } catch (_) {} Object.assign(D.pushInnst, b2); return json(D.pushInnst); }
    return route.fallback();
  });
  // /book/_/datovelger.{css,js} serveres av backend i prod (Netlify-proxy): her fra backend-repoets src/klient/ (bare lesing).
  await page.route(u => /^\/book\/_\/datovelger\.(css|js)$/.test(new URL(u).pathname), r => { const n = new URL(r.request().url()).pathname.split('/').pop(), f = path.join(KLIENT, n);
    return r.fulfill({ status: fs.existsSync(f) ? 200 : 404, contentType: n.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
  return m;
}
const KLIENT = path.resolve(import.meta.dirname, '../../../../barberhq-backend/barberhq-backend/src/klient');

// Åpner dashbordet på en egen server. tema: 'dark' | 'light'. Konsollmeldinger (warning/error) og sidefeil samles.
let _server = null;
export async function dashbordUrl() { if (!_server) _server = await startServer(); return _server.base + '/no/dashboard.html'; }
export function stoppServer() { if (_server) { _server.server.close(); _server = null; } }
// klokke: fast Date.now() (ISO-streng) — for bilder som skal kunne sammenlignes piksel for piksel (timere går som vanlig).
// foerGoto(page): flere mocker oppå (registrert sist = vinner), f.eks. installerInfoMock.
export async function apneDashbord(browser, { bredde = 375, hoyde = 812, tema = 'dark', hash = '', mock = {}, lagring = null, ctxOpt = {}, klokke = null, foerGoto = null } = {}) {
  const mob = bredde < 720;
  const ctx = await browser.newContext({ viewport: { width: bredde, height: hoyde }, deviceScaleFactor: 2, isMobile: mob && browser.browserType().name() !== 'firefox', hasTouch: mob,
    colorScheme: tema === 'light' ? 'light' : 'dark', timezoneId: 'Europe/Oslo', locale: 'nb-NO', ...ctxOpt });
  await ctx.addInitScript(([t, l]) => { try { localStorage.setItem('bhq-theme', t); if (l) for (const [k, v] of Object.entries(l)) localStorage.setItem(k, v); } catch (_) {} }, [tema, lagring]);
  const page = await ctx.newPage(); const feil = [], konsoll = [];
  page.on('pageerror', e => feil.push(e.message));
  const kort = u => u.replace(/^https?:\/\/localhost:\d+/, '');
  page.on('console', c => { if (c.type() === 'error' || c.type() === 'warning') konsoll.push(c.type() + ': ' + c.text() + (c.location() && c.location().url ? ' @ ' + kort(c.location().url) : '')); });
  page.on('response', r => { if (r.status() >= 400) konsoll.push('http ' + r.status() + ': ' + kort(r.url())); });
  if (klokke) await page.clock.setFixedTime(new Date(klokke));
  const m = await installerDashbordMock(page, klokke ? { bookinger: bookinger(Date.parse(klokke)), ...mock } : mock);
  if (foerGoto) await foerGoto(page);
  await page.goto((await dashbordUrl()) + hash, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof switchPanel === 'function' && document.querySelector('#oversikt'), null, { timeout: 20000 });
  return { ctx, page, m, feil, konsoll };
}
export { UUID, bookinger };
export const HER = path.resolve(import.meta.dirname);

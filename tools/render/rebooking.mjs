// tools/render/rebooking.mjs — Vekst → Rebooking med to meldinger (Henrik 25.12.2026). Erstatter vinn-tilbake.mjs: lista er borte.
//   node tools/render/rebooking.mjs
// Kontrakt (backend docs/kontrakt-rebooking.md): GET /sms-preview?kind=rebooking|rebooking_2, GET /attribution?period=maaned →
// hentetInn.rebooking.kunder (unike kunder), GET /settings → rebooking_klare_naa. Sjekker (exit 1 ved avvik):
//   · tidslinjen Klipp → Første melding → Siste melding → Stille; dagene følger valget (28/35/45) i begge meldingene
//   · begge tekstene er backendens; avmeldingslenka vises som «/a/…», aldri eksempeltokenet; feiler kallet, skjules boblen
//   · «N kunder kom tilbake denne måneden» bare når kunder ≥ 1 og rebooking er på; aldri av count, aldri hentet på Gratis
//   · bryteren av → dagvalget, rytmelinja og resultatet er borte (synlighet målt, ikke hidden-attributtet)
//   · Gratis: «Få rebooking med Vekst» nederst i raden → Vekst-kortet i Konto; aldri på Vekst eller mens planen er ukjent
//   · ingen rester av Vinn tilbake i dashbordet, ingen kall til /winback, ingen sideveis scroll, ingen JS-feil, ingen kall mot prod
// Bilder 320/375 × mørk/lys (TESTDATA) → .render-ut/rebooking/ + ARK-rebooking.png.
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright';
import { apneDashbord, stoppServer, SMS_TEKST } from './fixtures/dashbord-full.mjs'; import { v2 } from './fixtures/billing.mjs';
import { lagArk } from './fixtures/ark.mjs'; import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const UT = path.resolve(import.meta.dirname, '../../.render-ut/rebooking'); fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const br = await chromium.launch(), bilder = [];
const GRATIS = v2({ sidemal: 'v2', page_status: 'live', publisert_at: new Date(Date.now() - 30 * 864e5).toISOString() });
const SETT = { sms_paaminnelse_enabled: true, sms_rebooking_enabled: true, rebooking_interval_days: 35, rebooking_klare_naa: 0, referral_reward_recipient: 'begge', referral_discount_pct: 20, payment_methods: ['Vipps'], grafstil: 'gradient' };
const attr = r => ({ period: 'maaned', hentetInn: { total: { count: 12, revenue: 4200 }, rebooking: { count: 9, revenue: 3150, aktivert: true, ...r }, vervet: { count: 3, revenue: 1050 } } });
const LES = () => { const v = s => { const e = document.querySelector(s); return !!e && e.checkVisibility(); }, t = s => v(s) ? document.querySelector(s).innerText.replace(/\s+/g, ' ').trim() : null;
  return { steg: [...document.querySelectorAll('#accRebook .rb-steg')].filter(e => e.checkVisibility()).map(e => [...e.querySelectorAll('.rb-t,.rb-u')].map(x => x.textContent).join(' | ')), sms: [t('#rebookSms1'), t('#rebookSms2')], res: t('#rebookRes'), klare: t('#rebookKlare'),
    piller: v('#rebookPills'), rytme: t('#rebookRytme'), vekst: t('#rebookVekst'), over: document.documentElement.scrollWidth - innerWidth }; };
async function ny({ bredde = 375, tema = 'dark', gratis = false, sett = {}, rb = { kunder: 3 }, sms = SMS_TEKST, treg = 0, aapen = true } = {}) {
  const kall = [], s = { ...SETT, ...sett };
  const d = await apneDashbord(br, { bredde, tema, mock: { ...(gratis ? { billing: GRATIS } : {}), data: { settings: s, attribution: attr(rb) } }, foerGoto: async page => {
    page.on('request', q => { const u = new URL(q.url()); if (u.pathname.startsWith('/api/')) kall.push(q.method() + ' ' + u.pathname + u.search); });
    await page.route(u => new URL(u).pathname === '/api/dashboard/settings' , r => { if (r.request().method() === 'PUT') Object.assign(s, r.request().postDataJSON()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(s) }); });
    await page.route(u => new URL(u).pathname === '/api/dashboard/sms-preview', r => { const t = sms[new URL(r.request().url()).searchParams.get('kind')]; return r.fulfill({ status: t ? 200 : 400, contentType: 'application/json', body: JSON.stringify(t ? { body: t, transaksjonell: false } : { error: 'x' }) }); });
    if (treg) await page.route(u => new URL(u).pathname === '/api/dashboard/billing/status', async r => { await new Promise(o => setTimeout(o, treg)); return r.fallback(); }); } });
  await d.page.evaluate(() => switchPanel('vekst')); await d.page.waitForTimeout(700); if (aapen) { await d.page.click('#accRebook .acc-title'); await d.page.waitForTimeout(250); }
  return { ...d, kall, prod: d.m.stoppet };   // stoppet = det fixturen måtte avbryte fordi det ikke var mocket
}
const slutt = async (d, navn, bredde = 375) => { const over = await d.page.evaluate(() => document.documentElement.scrollWidth - innerWidth); sjekk(over <= 0 && !d.feil.length && !d.prod.length && !d.kall.some(k => /winback/.test(k)), `${navn}: ingen sideveis scroll, JS-feil, prod-kall eller /winback`, JSON.stringify([over, d.feil, d.prod, d.kall.filter(k => /winback/.test(k))])); await d.ctx.close(); };
const J = JSON.stringify, STEG = n => ['Klipp', `Første melding | ${n} dager etter klippet`, `Siste melding | ${n} dager etter den første`, 'Stille | Til kunden har klippet seg igjen'];

await Promise.all([
  async () => { const d = await ny(), m = await d.page.evaluate(LES);
    sjekk(J(m.steg) === J(STEG(35)), 'tidslinjen: fire steg, 35 dager i begge meldingene', J(m.steg));
    sjekk(m.sms[0] === 'Hei Jonas! Klar for ny time hos Grand Barber? trybarberhq.com/grand-barber Avmeld: trybarberhq.com/a/…' && m.sms[1] === 'Hei Jonas! Lenge siden sist. Ny klipp hos Grand Barber? trybarberhq.com/grand-barber Avmeld: trybarberhq.com/a/…', 'begge tekstene er backendens, avmeldingslenka vises som /a/…', J(m.sms));
    sjekk(m.res === '3 kunder kom tilbake denne måneden', 'resultatet: 3 kunder', m.res); sjekk(m.piller && m.rytme === 'Kunder som har vært hos deg flere ganger, får meldingen etter sin egen rytme.', 'dagvalget og rytmelinja vises', J([m.piller, m.rytme]));
    sjekk(m.vekst === null, 'Vekst: ingen «Få rebooking med Vekst»', m.vekst);
    const orden = await d.page.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect(); return y('#rebookPills').bottom <= y('#rebookRytme').top && y('#rebookRytme').bottom <= y('.rb-linje').top; }); sjekk(orden, 'rytmelinja står rett under dagvalget, over tidslinjen');
    for (const n of [28, 45]) { await d.page.click(`#rebookPills [data-days="${n}"]`); await d.page.waitForTimeout(250); const e = await d.page.evaluate(LES); sjekk(J(e.steg) === J(STEG(n)), `valgt ${n}: begge meldingene følger`, J(e.steg)); }
    await d.page.click('#accRebook .acc-sw'); await d.page.waitForTimeout(350); const av = await d.page.evaluate(LES); sjekk(!av.piller && av.rytme === null && av.res === null && av.steg.length === 4, 'bryteren av: dagvalg, rytmelinje og resultat er borte, tidslinjen står', J(av));
    sjekk(!await d.page.evaluate(() => /vinn[- ]?tilbake/i.test(document.body.innerText + document.body.innerHTML.replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>/g, ''))), 'ingen Vinn tilbake noe sted i dashbordet'); await slutt(d, 'Vekst'); },
  async () => { const d = await ny(), n = () => d.kall.filter(k => /sms-preview\?kind=rebooking/.test(k)).length, igjen = async () => { await d.page.evaluate(() => loadSmsInnstillinger()); await d.page.waitForTimeout(400); return n(); };
    const a = n(), b = await igjen(); await d.page.evaluate(() => settHeaderNavn('Nytt Navn')); const c = await igjen(); sjekk(a === 2 && b === 2 && c === 4, 'meldingstekstene hentes én gang, og på nytt når sjappenavnet endres', J([a, b, c])); await slutt(d, 'tekstene hentes én gang'); },
  async () => { for (const [navn, o, ventet] of [['1 kunde: entall', { rb: { kunder: 1 } }, '1 kunde kom tilbake denne måneden'], ['0 kunder', { rb: { kunder: 0 } }, null], ['feltet mangler (count 9 brukes ikke)', { rb: {} }, null], ['rebooking av', { sett: { sms_rebooking_enabled: false } }, null]]) { const d = await ny({ ...o, aapen: false }), m = await d.page.evaluate(LES); sjekk(m.res === ventet, `resultatet, ${navn}: ${ventet || 'ingen linje'}`, m.res); await slutt(d, navn); } },
  async () => { const d = await ny({ sms: { ...SMS_TEKST, rebooking_2: null } }), m = await d.page.evaluate(LES); sjekk(m.sms[0] && m.sms[1] === null && m.steg.length === 4, 'teksten til siste melding mangler: boblen er borte, steget står', J(m)); await slutt(d, 'uten tekst 2');
    const e = await ny({ sett: { rebooking_interval_days: null } }), n = await e.page.evaluate(LES); sjekk(n.steg[1] === 'Første melding | Etter klippet' && !/\d/.test(n.steg.join('')), 'ukjent valg: ingen dager påstås', J(n.steg)); await slutt(e, 'ukjent valg'); },
  async () => { const d = await ny({ gratis: true, sett: { rebooking_klare_naa: null, sms_rebooking_enabled: false } }), m = await d.page.evaluate(LES); sjekk(m.vekst === 'Få rebooking med Vekst' && m.res === null && m.klare === null, 'Gratis: «Få rebooking med Vekst», ingen tall', J(m)); sjekk(!d.kall.some(k => /attribution/.test(k)), 'Gratis: attribusjon hentes ikke', d.kall.filter(k => /attribution/.test(k)).join());
    const l = await d.page.evaluate(() => { const a = document.querySelector('#rebookVekstLenke'), k = document.querySelector('#paamKjopLenke'), c = getComputedStyle(a), p = getComputedStyle(k), h = document.querySelector('#rebookVekst'), s = [...document.querySelectorAll('#accRebook .acc-body > *')].filter(e => e.checkVisibility()).pop(); a.scrollIntoView({ block: 'center' }); return { lik: ['color', 'fontSize', 'fontWeight', 'textDecorationLine'].every(q => c[q] === p[q]), hoyde: a.getBoundingClientRect().height, sist: s === h }; });
    sjekk(l.lik && l.hoyde >= 44 && l.sist, 'Gratis: lenka har samme stil som «Kjøp SMS …», er 44 px høy og står nederst', J(l));
    await d.page.tap('#rebookVekstLenke'); await d.page.waitForFunction(() => { const v = document.getElementById('kontoVekst').getBoundingClientRect(); return aktivtPanel() === 'abonnement' && v.top < innerHeight && v.bottom > 0; }, null, { timeout: 15000 }).catch(() => {}); const r = await d.page.evaluate(() => { const v = document.getElementById('kontoVekst').getBoundingClientRect(); return [aktivtPanel(), v.top < innerHeight && v.bottom > 0]; });
    sjekk(r[0] === 'abonnement' && r[1], 'Gratis: lenka går til Vekst-kortet i Konto', J(r)); await slutt(d, 'Gratis'); },
  // Verving og Lojalitet på Gratis: samme lenke som Rebooking, til samme sted (26.12.2026)
  ...[['#accVerv', '#vervSendList', 'Få verving med Vekst'], ['#accLoyal', '#loyalOversikt', 'Få lojalitetsprogram med Vekst']].map(([kort, sted, tekst]) => async () => { const d = await ny({ gratis: true, bredde: 320, sett: { rebooking_klare_naa: null, sms_rebooking_enabled: false } }); await d.page.waitForSelector(sted + ' a', { state: 'attached' });
    if (await d.page.$eval(kort + ' .acc-head', e => e.getAttribute('aria-expanded') !== 'true')) await d.page.click(kort + ' .acc-head'); await d.page.waitForFunction(s => document.querySelector(s + ' a').checkVisibility(), sted);
    const l = await d.page.evaluate(s => { const a = document.querySelector(s + ' a'), c = getComputedStyle(a), p = getComputedStyle(document.querySelector('#rebookVekstLenke')); a.scrollIntoView({ block: 'center' }); return { tekst: document.querySelector(s).textContent.trim(), lik: ['color', 'fontSize', 'fontWeight', 'textDecorationLine'].every(q => c[q] === p[q]), hoyde: a.getBoundingClientRect().height, pil: !!a.querySelector('use[href$="#pil-h"]'), over: document.documentElement.scrollWidth - innerWidth }; }, sted);
    sjekk(l.tekst === tekst && l.lik && l.pil && l.hoyde >= 44 && l.over <= 0, `Gratis: «${tekst}» med pil, samme stil som Rebooking-lenka, 44 px`, J(l));
    await d.page.tap(sted + ' a'); const kom = await d.page.waitForFunction(() => { const v = document.getElementById('kontoVekst').getBoundingClientRect(); return aktivtPanel() === 'abonnement' && v.top < innerHeight && v.bottom > 0; }, null, { timeout: 15000 }).then(() => true, () => false);
    sjekk(kom, `Gratis: «${tekst}» går til Vekst-kortet i Konto`); await slutt(d, tekst); }),
  async () => { const d = await ny({ gratis: true, treg: 4000, aapen: false }); await d.page.evaluate(() => switchPanel('vekst')); await d.page.waitForFunction(() => !document.querySelector('#rebookVekst').hidden, null, { timeout: 15000 }).catch(() => {}); sjekk(!d.kall.some(k => /attribution/.test(k)) && await d.page.evaluate(() => !document.querySelector('#rebookVekst').hidden), 'treg billing på Gratis: ingen attribusjon, lenka kommer når planen er kjent'); await slutt(d, 'treg billing'); },
].map(f => f().catch(e => sjekk(false, 'krasjet', String(e.stack).slice(0, 400)))));

for (const bredde of [320, 375]) await Promise.all(['dark', 'light'].flatMap(tema => [['paa', {}], ['av', { sett: { sms_rebooking_enabled: false, rebooking_klare_naa: 23 } }], ['gratis', { gratis: true, sett: { sms_rebooking_enabled: false, rebooking_klare_naa: null } }]].map(async ([navn, o]) => {
  const d = await ny({ bredde, tema, ...o }), id = `${navn}-${bredde}-${tema}`; await d.page.addStyleTag({ content: '.bunn-nav{visibility:hidden!important}' }); await d.page.mouse.move(1, 1); await d.page.waitForTimeout(250);
  const u = await d.page.evaluate(() => { const t = document.querySelector('#accRebook').getBoundingClientRect(); return { y: t.top + scrollY - 14, h: t.height + 28 }; }), fil = `${UT}/TESTDATA-${id}.png`; await d.page.screenshot({ path: fil, fullPage: true, clip: { x: 0, y: u.y, width: bredde, height: u.h } }); bilder.push({ fil, tekst: id }); await slutt(d, id, bredde); })));
bilder.sort((a, b) => a.fil < b.fil ? -1 : 1); await lagArk(br, { tittel: 'Rebooking — TESTDATA', bilder, ut: `${UT}/ARK-rebooking.png`, kolonner: 4, merknad: 'TESTDATA — mocket API, ingen prod-data.' });
await br.close(); stoppServer(); ferdig(); process.exit(process.exitCode || 0);

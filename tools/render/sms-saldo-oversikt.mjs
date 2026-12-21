// tools/render/sms-saldo-oversikt.mjs — SMS-saldoen på Oversikt (Henrik 21.12.2026).
//   node tools/render/sms-saldo-oversikt.mjs
// Kontrakt: backend docs/kontrakt-sms-saldo-varsel.md (grenen saldo-varsel): billing-svaret har sms_saldo_status ('tom' | 'lav' |
// null, backendens regel — dashbordet regner ikke selv) og sms_timer_i_morgen. Sjekker (exit 1 ved avvik):
//   · 'tom': boksen vises ALLTID — også med 0 timer i morgen og etter «Ikke nå» — med «Påminnelsene har stoppet», «SMS-saldoen er tom.»,
//     antall timer i morgen bare når det er minst én (entall/flertall), «Fyll på», ingen «Ikke nå». «Fyll på» → Konto, SMS-delen.
//   · 'lav': ingen boks, én dempet linje «5 SMS igjen. Fyll på»; trykkflaten ≥ 44 px; «Fyll på» → Konto.
//   · null (Vekst, bryteren av …) og feltet mangler (eldre backend): som før (tilbudet med sine egne regler).
// 320/375 × mørk/lys, Gratis med kjøpt pakke. Skjermbilder → .render-ut/sms-saldo-oversikt/ + ARK-sms-saldo.png.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { apneDashbord, stoppServer } from './fixtures/dashbord-full.mjs';
import { gratis } from './fixtures/billing.mjs';
import { lagArk } from './fixtures/ark.mjs';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const UT = path.resolve(import.meta.dirname, '../../.render-ut/sms-saldo-oversikt'); fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const pakke = o => gratis({ sidemal: 'v2', page_status: 'live', publisert_at: new Date(Date.now() - 30 * 864e5).toISOString(), sms_pakke_kjopt: true,
  sms_paaminnelse_enabled: true, ...o });
const TILSTANDER = [
  { navn: 'tom-3-timer', b: pakke({ sms_saldo: 0, sms_paaminnelser_sendes: false, sms_saldo_status: 'tom', sms_timer_i_morgen: 3 }),
    vent: { boks: true, h: 'Påminnelsene har stoppet', linje: 'SMS-saldoen er tom. 3 kunder har time i morgen.', knapp: 'Fyll på', ikkeNaa: false, lav: false } },
  { navn: 'tom-1-time', b: pakke({ sms_saldo: 0, sms_saldo_status: 'tom', sms_timer_i_morgen: 1 }),
    vent: { boks: true, h: 'Påminnelsene har stoppet', linje: 'SMS-saldoen er tom. 1 kunde har time i morgen.', knapp: 'Fyll på', ikkeNaa: false, lav: false } },
  { navn: 'tom-0-timer', b: pakke({ sms_saldo: 0, sms_saldo_status: 'tom', sms_timer_i_morgen: 0, sms_tilbud_avvist_at: new Date().toISOString() }),
    vent: { boks: true, h: 'Påminnelsene har stoppet', linje: 'SMS-saldoen er tom.', knapp: 'Fyll på', ikkeNaa: false, lav: false } },
  { navn: 'lav-5', b: pakke({ sms_saldo: 5, sms_paaminnelser_sendes: true, sms_saldo_status: 'lav', sms_timer_i_morgen: 11 }),
    vent: { boks: false, lav: '5 SMS igjen. Fyll på' } },
  { navn: 'lav-1', b: pakke({ sms_saldo: 1, sms_paaminnelser_sendes: true, sms_saldo_status: 'lav', sms_timer_i_morgen: 2 }),
    vent: { boks: false, lav: '1 SMS igjen. Fyll på' } },
  { navn: 'nok-saldo', b: pakke({ sms_saldo: 240, sms_paaminnelser_sendes: true, sms_saldo_status: null, sms_timer_i_morgen: 4 }), vent: { boks: false, lav: false } },
  { navn: 'uten-feltet', b: pakke({ sms_saldo: 40, sms_paaminnelser_sendes: true }), vent: { boks: false, lav: false } },
];
const LES = () => { const b = document.getElementById('smsTilbud'), l = document.getElementById('smsLav'), v = e => !!e && e.checkVisibility();
  const f = document.getElementById('smsLavFyll'); if (f && f.checkVisibility()) f.scrollIntoView({ block: 'center' }); const r = f && f.checkVisibility() ? f.getBoundingClientRect() : null;
  let treff = 0; if (r) { const cx = r.left + r.width / 2, cy = r.top + r.height / 2; for (let d = 0; d < 30; d++) { const a = document.elementFromPoint(cx, cy - d), c = document.elementFromPoint(cx, cy + d); if (!(a && f.contains(a)) || !(c && f.contains(c))) break; treff = d * 2 + 1; } }
  return { boks: v(b), h: v(document.getElementById('smsTilbudH')) ? document.getElementById('smsTilbudH').textContent.trim() : null, linje: document.getElementById('smsTilbudLinje').textContent.trim(),
    knapp: document.getElementById('smsTilbudSe').textContent.trim(), ikkeNaa: v(document.getElementById('smsTilbudIkkeNaa')),
    lav: v(l) ? l.textContent.replace(/\s+/g, ' ').trim() : false, lavFarge: v(l) ? getComputedStyle(l).color : null, treff, over: document.documentElement.scrollWidth - innerWidth }; };

const browser = await chromium.launch(); const bilder = [];
for (const T of TILSTANDER) for (const tema of ['dark', 'light']) for (const [bredde, hoyde] of [[320, 568], [375, 812]]) {
  const id = `${T.navn} ${bredde} ${tema === 'dark' ? 'mørk' : 'lys'}`;
  const d = await apneDashbord(browser, { bredde, hoyde, tema, lagring: { 'bhq-varsel-kort': 'ferdig' }, mock: { billing: T.b, fdd: null } });
  const p = d.page;
  await p.waitForFunction(() => typeof _billing !== 'undefined' && _billing && document.querySelector('#idagInnhold .loading') === null, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(600);
  const m = await p.evaluate(LES), V = T.vent;
  if (V.boks) sjekk(m.boks && m.h === V.h && m.linje === V.linje && m.knapp === V.knapp && m.ikkeNaa === V.ikkeNaa && !m.lav, `${id}: boksen («${V.linje}»)`, JSON.stringify(m));
  else if (V.lav) sjekk(!m.boks && m.lav === V.lav && m.treff >= 43, `${id}: dempet linje «${V.lav}», trykkflate ≥ 44`, JSON.stringify(m));
  else sjekk(!m.boks && !m.lav, `${id}: verken boks eller linje`, JSON.stringify(m));
  sjekk(m.over <= 0, `${id}: ingen sideveis scroll`, String(m.over));
  // Bilde: I DAG-seksjonen (med boksen/linja) i vinduet.
  if (V.boks || V.lav) {
    await p.evaluate(() => { const e = document.getElementById(document.getElementById('smsLav').checkVisibility() ? 'smsLav' : 'smsTilbud'); e.scrollIntoView({ block: 'center' }); });
    const fil = path.join(UT, `TESTDATA-${T.navn}-${bredde}-${tema}.png`); await p.screenshot({ path: fil }); bilder.push({ fil, tekst: id });
    // «Fyll på» → Konto, SMS-delen
    await p.click(V.boks ? '#smsTilbudSe' : '#smsLavFyll'); await p.waitForTimeout(700);
    const k = await p.evaluate(() => ({ panel: aktivtPanel(), sms: (() => { const e = document.getElementById('kontoSms'); if (!e) return null; const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })() }));
    sjekk(k.panel === 'abonnement' && k.sms, `${id}: «Fyll på» → Konto, SMS-delen i bildet`, JSON.stringify(k));
  }
  // 'tom' med «Ikke nå» trykket tidligere (lokalt): boksen står likevel.
  if (T.navn === 'tom-3-timer' && bredde === 375 && tema === 'dark') {
    await p.evaluate(() => { switchPanel('oversikt'); _smsTilbudAvvistLokalt = true; oppdaterSmsTilbud(); });
    sjekk((await p.evaluate(LES)).boks, `${id}: boksen står også etter et tidligere «Ikke nå»`);
  }
  sjekk(!d.feil.length, `${id}: ingen JS-feil`, d.feil.join(' | ')); sjekk(d.m.prod === 0, `${id}: ingen kall mot prod`);
  await d.ctx.close();
}
await lagArk(browser, { tittel: 'SMS-saldoen på Oversikt — tom og lav, 320 og 375, mørk og lys', bilder, ut: path.join(UT, 'ARK-sms-saldo.png'), kolonner: 4, bredde: 1800,
  merknad: 'TESTDATA — mocket API. Kontrakt: backend docs/kontrakt-sms-saldo-varsel.md (grenen saldo-varsel, ikke pushet).' });
await browser.close(); stoppServer();
ferdig();

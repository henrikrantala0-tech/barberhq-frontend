// tools/render/verving-status.mjs — Vekst → Verving → utløste belønninger: hver status backend sender (24.12.2026).
// «Klar» står bare når bonusen kan brukes (status utlost). utlopt og tak_naadd (referral.js getMaterialiserteVervinger) har egne visninger.
// Rabatten gjettes aldri (Henrik 25.12.2026): feiler hentingen av innstillingene, er feltene tomme og låst, og «Kopier» viser en beskjed med
// «Prøv igjen» i stedet for meldingen. Er de hentet, sier meldingen nøyaktig det som er lagret.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { apneDashbord, stoppServer } from './fixtures/dashbord-full.mjs';
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/verving-status'); fs.mkdirSync(OUT, { recursive: true });
let ok = 0, feil = 0; const sjekk = (b, t, x = '') => { if (b) { ok++; console.log('  ok    ' + t); } else { feil++; console.log('  FEIL  ' + t + (x ? '  ' + x : '')); } };
const R = (navn, status, x = {}) => ({ id: navn, referrer_name: navn, referred_name: 'Adam Sø', discount_pct: 20, recipient: 'begge', status, created_at: '2026-11-02T10:00:00Z', brukt_ny_at: '2026-11-02T10:00:00Z', brukt_verver_at: null, bonus_utlop_dato: '2027-01-10', ...x });
const referrals = [R('Utløpt Verver', 'utlopt', { bonus_utlop_dato: '2026-12-04' }), R('Tak Verver', 'tak_naadd'), R('Klar Verver', 'utlost'), R('Brukt Verver', 'brukt', { brukt_verver_at: '2026-11-20T10:00:00Z' }), R('Venter Verver', 'pending', { bonus_klar_dato: '2026-12-27' }), R('Ny Status', 'noe_nytt')];
const VENT = { 'Utløpt Verver': ['Utløpt', 'Bonusen gikk ut 04.12.2026 uten å bli brukt'], 'Tak Verver': ['Ingen bonus', 'Den som vervet, har nådd taket for bonuser'], 'Klar Verver': ['Klar', 'Bonus klar'], 'Brukt Verver': ['Brukt', '02.11.2026'], 'Venter Verver': ['Venter', 'bonus klar 27.12.2026'], 'Ny Status': ['Utløst', '02.11.2026'] };
const br = await chromium.launch();
await Promise.all([[320, 'dark'], [375, 'dark'], [375, 'light']].map(async ([bredde, tema]) => {
  const d = await apneDashbord(br, { bredde, tema, mock: { data: { referrals } } }), { page } = d, T = `${bredde} ${tema}`;
  await page.evaluate(() => { switchPanel('vekst'); }); await page.waitForTimeout(500);
  await page.evaluate(() => { _vervRefsAlle = true; renderReferrals(); let e = document.getElementById('vervReferrals'); for (let p = e; p; p = p.parentElement) { if (p.hidden) p.hidden = false; if (p.tagName === 'DETAILS') p.open = true; } });
  const rader = await page.$$eval('#vervReferrals .rpill', ps => ps.map(p => { let r = p; while (r.parentElement && !/Verver|Ny Status/.test(r.textContent)) r = r.parentElement; return { pille: p.textContent.trim(), t: r.textContent.replace(/\s+/g, ' ') }; }));
  for (const [n, [pille, tekst]] of Object.entries(VENT)) { const r = rader.find(x => x.t.includes(n)); sjekk(r && r.pille === pille && r.t.includes(tekst), `${T}: ${n} → «${pille}»`, JSON.stringify(r)); }
  sjekk(rader.filter(r => r.pille === 'Klar').length === 1, `${T}: bare én er «Klar»`);
  const vk = await page.evaluateHandle(() => document.getElementById('vervReferrals')); await vk.scrollIntoViewIfNeeded().catch(() => {}); await page.evaluate(() => document.getElementById('vervReferrals').scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
  sjekk(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${T}: ingen overflyt`);
  await page.screenshot({ path: `${OUT}/TESTDATA-verving-${bredde}-${tema}.png` }); sjekk(!d.feil.length, `${T}: ingen JS-feil`, d.feil.join()); await d.ctx.close(); }));
// Innstillingene feiler: 500, brutt nett, og et svar uten satsen
await Promise.all([[320, 'dark', '500'], [375, 'dark', 'nett'], [375, 'light', 'mangler'], [1280, 'dark', '500']].map(async ([bredde, tema, slag]) => {
  let nede = true; const put = [], T = `${bredde} ${tema}, hentingen feiler (${slag})`;
  const d = await apneDashbord(br, { bredde, hoyde: bredde === 320 ? 568 : 812, tema, foerGoto: p => p.route(u => new URL(u).pathname === '/api/dashboard/settings', r => { const J = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (r.request().method() !== 'GET') { put.push(r.request().postData()); return J({ ok: true }); } if (!nede) return J({ sms_paaminnelse_enabled: true, referral_discount_pct: 25, referral_reward_recipient: 'ny', payment_methods: [] });
    return slag === '500' ? J({ error: 'x' }, 500) : slag === 'nett' ? r.abort() : J({ sms_paaminnelse_enabled: true, payment_methods: [] }); }) }), { page } = d;
  const innst = () => page.evaluate(() => { const f = document.getElementById('vervPct'), p = [...document.querySelectorAll('#vervRecipient button')], e = document.getElementById('vervPctErr'); return { felt: f.value, laast: f.disabled && p.every(b => b.disabled), apent: !f.disabled && p.every(b => !b.disabled), valgt: p.filter(b => b.getAttribute('aria-selected') === 'true').map(b => b.dataset.r).join(), feil: e.hidden ? '' : e.textContent }; });
  const modal = () => page.evaluate(() => { const s = q => document.querySelector(q).checkVisibility(), m = document.querySelector('.verv-modal-inner'), r = m.getBoundingClientRect(); return { beskjed: s('#vervUkjent') ? document.getElementById('vervUkjent').textContent : '', melding: s('#vervMsg') ? document.getElementById('vervMsg').value : '', skjult: document.getElementById('vervMsg').value, kopier: s('#vervCopy'), prosent: /%/.test(m.innerText), inne: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth }; });
  const bilde = n => page.screenshot({ path: `${OUT}/TESTDATA-sats-${bredde}-${tema}-${n}.png` });
  await page.evaluate(() => switchPanel('vekst')); await page.waitForSelector('#vervSendList .verv-btn', { state: 'attached' }); await page.click('#accVerv .acc-head'); await page.evaluate(() => document.getElementById('vervPct').scrollIntoView({ block: 'center' })); await page.waitForTimeout(350);
  const a = await innst(); sjekk(a.felt === '' && a.laast && !a.valgt && /Klarte ikke å hente rabatten din\. Prøv igjen/.test(a.feil), `${T}: feltene er tomme og låst, med «Prøv igjen»`, JSON.stringify(a)); await bilde('1-innstillinger');
  if (slag !== 'mangler') { const s = await page.evaluate(() => ({ ukjent: ['#tog-paam', '#tog-rebook'].every(q => document.querySelector(q).indeterminate), beskjed: !document.getElementById('settFeil').hidden })); sjekk(s.ukjent && s.beskjed, `${T}: SMS-bryterne er ukjente, ikke «av», og beskjeden vises`, JSON.stringify(s)); }
  await page.click('#vervSendList .verv-btn'); await page.waitForTimeout(250); const b = await modal(); sjekk(/Klarte ikke å hente rabatten din\. Prøv igjen/.test(b.beskjed) && !b.melding && !b.skjult && !b.kopier && !b.prosent && b.inne, `${T}: «Kopier» viser beskjeden, ingen melding og ingen prosent`, JSON.stringify(b)); await bilde('2-beskjed');
  await page.click('#vervIgjen'); await page.waitForFunction(() => !document.getElementById('vervIgjen').disabled); const c = await modal(); sjekk(c.beskjed && !c.melding && !c.kopier, `${T}: feiler det igjen, står beskjeden`, JSON.stringify(c));
  nede = false; await page.click('#vervIgjen'); await page.waitForSelector('#vervCopy', { state: 'visible' }); const e = await modal(), f = await innst(); await bilde('3-hentet');
  sjekk(!e.beskjed && e.kopier && e.inne && e.melding.includes('vennen får 25 % på første klipp') && e.melding.includes('få 25 % rabatt hos Grand Barber: trybarberhq.com/grand-barber?ref=') && !/begge/.test(e.melding), `${T}: «Prøv igjen» gir meldingen med det barberen har valgt`, JSON.stringify(e)); sjekk(f.felt === '25' && f.apent && f.valgt === 'ny' && !f.feil, `${T}: feltene er åpne og riktige`, JSON.stringify(f));
  await page.click('#vervCancel'); nede = true; await page.evaluate(() => loadVerving()); const g = await innst(); sjekk(g.felt === '' && g.laast && !g.valgt && g.feil, `${T}: feiler en senere oppfriskning, er satsen ukjent igjen`, JSON.stringify(g));
  nede = false; await page.click('#vervPctErr .retry-lenke'); await page.waitForFunction(() => document.getElementById('vervPct').value === '25'); sjekk((await innst()).apent, `${T}: «Prøv igjen» ved feltet virker`);
  sjekk(!put.length, `${T}: ingenting ble lagret`, put.join()); sjekk(!d.feil.length, `${T}: ingen JS-feil`, d.feil.join()); await d.ctx.close(); }));
await br.close(); stoppServer(); console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`); process.exit(feil ? 1 : 0);

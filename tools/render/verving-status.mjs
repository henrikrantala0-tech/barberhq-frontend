// tools/render/verving-status.mjs — Vekst → Verving → utløste belønninger: hver status backend sender (24.12.2026).
// «Klar» står bare når bonusen kan brukes (status utlost). utlopt og tak_naadd (referral.js getMaterialiserteVervinger) har egne visninger.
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
await br.close(); stoppServer(); console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`); process.exit(feil ? 1 : 0);

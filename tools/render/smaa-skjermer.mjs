// tools/render/smaa-skjermer.mjs — bookingdetaljene og beskjæringen på små skjermer og i begge modus (24.12.2026).
//   1. Booking med langt notat på 320×568 og 375×667: arket er innenfor skjermen, kan rulles, og «Fjern timen» kan nås og trykkes.
//   2. Beskjæringen: «Avbryt» og hjelpeteksten har kontrast ≥ 4,5:1 mot flaten i mørk og lys modus.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { apneDashbord, stoppServer, bookinger } from './fixtures/dashbord-full.mjs';
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/smaa-skjermer'); fs.mkdirSync(OUT, { recursive: true });
let ok = 0, feil = 0; const sjekk = (b, t, x = '') => { if (b) { ok++; console.log('  ok    ' + t); } else { feil++; console.log('  FEIL  ' + t + (x ? '  ' + x : '')); } };
const br = await chromium.launch(), NOTAT = 'Vil gjerne ha det kort på sidene og litt lengre på toppen. '.repeat(14).trim();
await Promise.all([[320, 568, 'dark'], [320, 568, 'light'], [375, 667, 'dark'], [375, 667, 'light']].map(async ([bredde, hoyde, tema]) => {
  const bk = bookinger(), T = `${bredde}×${hoyde} ${tema}`, b = bk.filter(x => Date.parse(x.start) > Date.now())[0]; b.kundenotat = NOTAT; b.addons = ['Hårvask', 'Skjeggtrim'];
  const d = await apneDashbord(br, { bredde, hoyde, tema, mock: { bookinger: bk } }), { page } = d;
  await page.evaluate(id => { openDetalj(id); }, b.id).catch(e => sjekk(false, T + ': åpne detaljene', e.message)); await page.waitForTimeout(300);
  const m = await page.evaluate(() => { const e = document.querySelector('.bk-detail'), r = e.getBoundingClientRect(); return { topp: r.top, bunn: r.bottom, h: innerHeight, sh: e.scrollHeight, ch: e.clientHeight }; });
  sjekk(m.topp >= 0 && m.bunn <= m.h + 1 && m.sh > m.ch, `${T}: arket er innenfor skjermen og kan rulles`, JSON.stringify(m)); await page.screenshot({ path: `${OUT}/TESTDATA-booking-${bredde}-${tema}.png` });
  const naadd = await page.evaluate(() => { const e = document.querySelector('.bk-detail'); e.scrollTop = 1e5; const k = e.querySelector('.bk-avlys'), r = k.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.bottom <= innerHeight && !!t && (t === k || k.contains(t)); });
  sjekk(naadd, `${T}: «Fjern timen» nås når arket er rullet ned`); await page.screenshot({ path: `${OUT}/TESTDATA-booking-bunn-${bredde}-${tema}.png` });
  await page.evaluate(() => { lukkDetalj(); document.getElementById('cropModal').classList.add('open'); document.getElementById('cropAspektBadge').textContent = '4:5'; }); await page.waitForTimeout(150);
  const k = await page.evaluate(() => { const rgb = c => c.match(/[\d.]+/g).slice(0, 3).map(Number), lys = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const bg = lys(getComputedStyle(document.querySelector('.crop-modal-inner')).backgroundColor), kt = s => { const f = lys(getComputedStyle(document.querySelector(s)).color); return +((Math.max(f, bg) + .05) / (Math.min(f, bg) + .05)).toFixed(2); }; return { avbryt: kt('#cropCancel'), hint: kt('#cropModal .crop-aspekt-hint') }; });
  sjekk(k.avbryt >= 4.5 && k.hint >= 4.5, `${T}: «Avbryt» og hjelpeteksten er lesbare (${k.avbryt} / ${k.hint})`); await page.screenshot({ path: `${OUT}/TESTDATA-beskjaering-${bredde}-${tema}.png` });
  sjekk(!d.feil.length, `${T}: ingen JS-feil`, d.feil.join()); await d.ctx.close(); }));
await br.close(); stoppServer(); console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`); process.exit(feil ? 1 : 0);

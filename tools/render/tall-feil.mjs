// tools/render/tall-feil.mjs — tallene på Oversikt og Vekst når hentingen feiler eller er treg (24.12.2026).
// En feil (500, nettbrudd) er en feil med «Prøv igjen» — aldri 0 kr / 0 kunder, og aldri den forrige perioden under et nytt navn.
//   1. /stats feiler ved oppstart → feil, ikke noe diagram; «Prøv igjen» → «Laster …» → tallene.
//   2. Måned valgt, /stats/month feiler → feil under riktig måned; «Prøv igjen» henter samme måned; tilbake til «Siste uke» virker.
//   3. Treg måned: etter 0,3 s står «Laster …», ikke ukas tall. Bytter barberen tilbake, vinner det siste valget.
//   4. Vekst: 500 og nettbrudd → feil og ingen graf; «Prøv igjen» → tallene.
// Alt under /api/** er mocket (fixtures/dashbord-full.mjs).
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { apneDashbord, stoppServer } from './fixtures/dashbord-full.mjs';
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/tall-feil'); fs.mkdirSync(OUT, { recursive: true });
let ok = 0, feil = 0; const sjekk = (b, t, x = '') => { if (b) { ok++; console.log('  ok    ' + t); } else { feil++; console.log('  FEIL  ' + t + (x ? '  ' + x : '')); } };
const br = await chromium.launch();
const FEIL = 'Klarte ikke å laste tallene. Prøv igjen';
async function apne(st, o = {}) {   // st.stats / st.mnd: 'ok' | 500 | 'nett' | ms (treg)
  return apneDashbord(br, { ...o, foerGoto: page => page.route(u => /\/api\/dashboard\/stats(\/month)?$/.test(new URL(u).pathname), async r => {
    const mnd = r.request().url().includes('/month'), s = mnd ? st.mnd : st.stats;
    if (s === 'nett') return r.abort('failed');
    if (s === 500) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' });
    if (typeof s === 'number') await new Promise(f => setTimeout(f, s));
    if (!mnd) return r.fallback();
    const ym = new URL(r.request().url()).searchParams.get('ym');
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ days: [{ day: ym + '-05', count: 7, revenue: 3210, new: 1, returning: 6 }] }) }); }) });
}
const les = page => page.evaluate(() => { const s = document.getElementById('stats'), g = document.querySelector('#chartBars').parentElement;
  return { t: s.textContent.replace(/\s+/g, ' ').trim(), graf: g.offsetParent !== null && getComputedStyle(g).visibility === 'visible', note: document.getElementById('rekordNote').textContent, knapp: document.getElementById('maanedBtn').textContent.trim() }; });
const bilde = async (page, navn, sel) => { await page.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/TESTDATA-${navn}.png` }); };
const velgMnd = async page => { await page.click('#maanedBtn'); const ym = await page.evaluate(() => { const o = [...document.querySelectorAll('#maanedMeny [data-ym]')].filter(x => x.dataset.ym); const v = o[0].dataset.ym; o[0].click(); return v; }); return ym; };
async function oversikt([bredde, tema]) {
  const T = `${bredde} ${tema}`, st = { stats: 500, mnd: 'ok' }, d = await apne(st, { bredde, tema }), { page } = d;
  let l = await les(page);
  sjekk(l.t === FEIL && !l.graf && !l.note, `${T}: /stats 500 → feil, ingen graf, ikke 0 kr`, JSON.stringify(l));
  await bilde(page, `oversikt-feil-${bredde}-${tema}`, '#stats');
  st.stats = 700; await page.click('#stats .retry-lenke'); await page.waitForTimeout(150);
  sjekk((await les(page)).t === 'Laster …', `${T}: «Prøv igjen» → «Laster …»`); await page.waitForTimeout(1900); l = await les(page);
  sjekk(/fullførte timer/.test(l.t) && l.graf && !/Klarte/.test(l.t), `${T}: deretter tallene og grafen`, JSON.stringify(l)); const uka = l.t;
  st.mnd = 'nett'; st.stats = 'ok'; const ym = await velgMnd(page); await page.waitForTimeout(500); l = await les(page);
  sjekk(l.t === FEIL && !l.graf && !/Denne/.test(l.knapp), `${T}: måneden feiler → feil under ${ym}, ikke ukas tall`, JSON.stringify(l));
  await bilde(page, `maaned-feil-${bredde}-${tema}`, '#stats');
  st.mnd = 'ok'; await page.click('#stats .retry-lenke'); await page.waitForTimeout(500); l = await les(page);
  sjekk(/3\s?210/.test(l.t) && l.graf, `${T}: «Prøv igjen» henter samme måned`, JSON.stringify(l));
  st.stats = 900; await page.click('#segs [data-p="uke"]'); await page.waitForTimeout(150);
  sjekk(/3\s?210/.test((await les(page)).t), `${T}: raskt bytte: ingen blink de første 0,3 s`); await page.waitForTimeout(350); l = await les(page);
  sjekk(l.t === 'Laster …' && !l.graf, `${T}: tregt bytte: «Laster …», ikke månedens tall under «Siste uke»`, JSON.stringify(l)); await page.waitForTimeout(900);
  sjekk((await les(page)).t === uka, `${T}: ukas tall`, (await les(page)).t);
  st.mnd = 800; st.stats = 'ok'; await velgMnd(page); await page.waitForTimeout(100); await page.click('#segs [data-p="uke"]'); await page.waitForTimeout(1200); l = await les(page);
  sjekk(l.t === uka && l.graf, `${T}: et sent svar for måneden tegnes ikke over uka`, JSON.stringify(l));
  st.mnd = 500; st.stats = 700; await page.click('#segs [data-p="2uker"]'); await velgMnd(page); await page.waitForTimeout(1200); l = await les(page);
  sjekk(l.t === FEIL, `${T}: et sent svar for uka skjuler ikke månedens feil`, JSON.stringify(l));
  sjekk(!d.feil.length && !d.m.prod, `${T}: ingen JS-feil, ingenting mot prod`, d.feil.join()); await d.ctx.close();
}
async function vekst([bredde, tema, s]) {
  const T = `Vekst ${bredde} ${tema} ${s}`, st = { stats: 'ok' }, d = await apne(st, { bredde, tema }), { page } = d;
  st.stats = s; await page.evaluate(() => switchPanel('vekst')); await page.waitForTimeout(700);
  const v = () => page.evaluate(() => ({ t: document.getElementById('vekstStats').textContent.replace(/\s+/g, ' ').trim(), graf: document.getElementById('trend').offsetParent !== null, h: document.getElementById('vekstTrendH').offsetParent !== null }));
  let l = await v(); sjekk(l.t === FEIL && !l.graf && !l.h, `${T}: feil, ingen graf`, JSON.stringify(l)); await bilde(page, `vekst-feil-${bredde}-${tema}`, '#vekstStats');
  st.stats = 'ok'; await page.click('#vekstStats .retry-lenke'); await page.waitForTimeout(700); l = await v();
  sjekk(/Kunder totalt214/.test(l.t) && l.graf && l.h, `${T}: «Prøv igjen» → tallene og grafen`, JSON.stringify(l));
  sjekk(!d.feil.length, `${T}: ingen JS-feil`, d.feil.join()); await d.ctx.close();
}
await Promise.all([[320, 'dark'], [375, 'light'], [375, 'dark']].map(oversikt));
await Promise.all([[320, 'dark', 500], [375, 'light', 'nett'], [1280, 'dark', 500]].map(vekst));
await br.close(); stoppServer(); console.log(feil ? `✗ ${feil} feil (${ok} ok)` : `✓ Alle ${ok} sjekker besto.`); process.exit(feil ? 1 : 0);

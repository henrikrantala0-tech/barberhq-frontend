// tools/render/kanttilfeller.mjs — kanttilfeller i det nye (20.12.2026): Før du drar, Fjern timen, Info-kortene og Borte.
//   node tools/render/kanttilfeller.mjs              (INFO_MAL_BACKEND=<backend>/barberhq-backend for Info med backendens mal)
// 320 × 568 og 375 × 812, mørk og lys. Sjekker (exit 1 ved avvik): ingen sideveis scroll, ingenting stikker ut av skjermen, tekst
// ligger ikke oppå kontrollene ved siden av, ingen JS-feil, ingen kall mot prod.
//   · Før du drar: 0, 1 og 30 kunder, og lange navn (ett ord på 28 tegn og fire navn på rad).
//   · Fjern timen: kunde med langt navn — spørsmålet og «Husk å si fra til …» brekker innenfor arket, knappene står.
//   · Info: 14 tjenester med lange navn, ingen adresse, ingen betaling (forhåndsvisningen melder sider/fits).
//   · Borte: periode over nyttår (30.12–3.1) og 14 dager; datovelgeren innenfor skjermen.
// Skjermbilder → .render-ut/kanttilfeller/ + ARK-kanttilfeller.png.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { apneDashbord, stoppServer, UUID } from './fixtures/dashbord-full.mjs';
import { fddData } from './fixtures/for-du-drar.mjs';
import { installerInfoMock } from './fixtures/info-story.mjs';
import { lagArk } from './fixtures/ark.mjs';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const UT = path.resolve(import.meta.dirname, '../../.render-ut/kanttilfeller'); fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const BARE = (process.env.BARE || '').split(',').filter(Boolean);
const LANG = ['Abdirahmanabdullahihassanov', 'Kristoffer Alexander Johannessen-Bakkelund', 'Marie-Louise Østensjø Haugen', 'Muhammad Abdulrahman Al-Hashimi'];
const fane = (p, id) => p.evaluate(id => { switchPanel(id); scrollTo(0, 0); }, id).then(() => p.waitForTimeout(700));
const synlig = (p, sel, ms = 10000) => p.waitForFunction(s => { const e = document.querySelector(s); return e && e.checkVisibility() && e.getBoundingClientRect().height > 0; }, sel, { timeout: ms });

// Felles måling i siden: sideveis scroll, elementer forbi høyrekanten (innenfor rot), og tekst som overlapper søsken-kontroller.
const MAAL = rot => {
  const R = document.querySelector(rot); if (!R) return { finnes: false };
  const vw = innerWidth, ut = [];
  if (document.documentElement.scrollWidth > vw + 1) ut.push('sideveis scroll ' + (document.documentElement.scrollWidth - vw) + ' px');
  for (const e of R.querySelectorAll('*')) { if (!e.checkVisibility()) continue; const r = e.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1)) { ut.push('stikker ut: ' + (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0]) + ` (${Math.round(r.left)}–${Math.round(r.right)})`); if (ut.length > 6) break; } }
  // Tekst (blad-elementer med tekst) som overlapper en knapp/kontroll som ikke er forelder.
  const kontroller = [...R.querySelectorAll('button,a[href],input,[role=checkbox],[role=button]')].filter(k => k.checkVisibility());
  const tekster = [...R.querySelectorAll('*')].filter(e => e.checkVisibility() && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  for (const t of tekster) { const tr = t.getBoundingClientRect(); for (const k of kontroller) { if (k.contains(t) || t.contains(k)) continue; const kr = k.getBoundingClientRect();
    const x = Math.min(tr.right, kr.right) - Math.max(tr.left, kr.left), y = Math.min(tr.bottom, kr.bottom) - Math.max(tr.top, kr.top);
    const px = Math.max(tr.left, kr.left) + x / 2, py = Math.max(tr.top, kr.top) + y / 2, h = document.elementFromPoint(px, py);
    // Kontrollen er rullet ut av sin egen rulleflate på dette punktet (under en fast topp): ikke en overlapp.
    let klippet = false; for (let a = k.parentElement; a; a = a.parentElement) { const o = getComputedStyle(a).overflowY; if (o === 'auto' || o === 'scroll' || o === 'hidden') { const ar = a.getBoundingClientRect(); klippet = py < ar.top || py > ar.bottom; break; } }
    if (x > 2 && y > 2 && h && t.contains(h) && !klippet) { ut.push(`«${t.textContent.trim().slice(0, 24)}» ligger over ${k.id ? '#' + k.id : k.tagName.toLowerCase() + '.' + String(k.className).split(' ')[0]}`); break; } } if (ut.length > 8) break; }
  return { finnes: true, ut };
};

const TILFELLER = [
  // ── Før du drar ──
  ...[[0, 'fdd-0-kunder'], [1, 'fdd-1-kunde'], [30, 'fdd-30-kunder']].map(([antall, navn]) => ({ navn, rot: '#forDuDrar',
    mock: { fdd: { antall, uten: antall === 0 ? 3 : 2 } }, rotKanMangle: antall === 0, foer: async p => { await fane(p, 'oversikt'); if (antall === 0) { await p.waitForTimeout(1500); return; } await synlig(p, '#forDuDrar'); await p.evaluate(() => document.getElementById('forDuDrar').scrollIntoView({ block: 'start' })); },
    hel: true, ekstra: async (p, id) => { const m = await p.evaluate(n => { const r = [...document.querySelectorAll('#forDuDrar .fdd-rad')].filter(x => x.checkVisibility()), k = document.getElementById('fddSend');
      return { rader: r.length, knapp: k ? k.textContent.trim() : null, knappAv: k ? k.disabled : null, n }; }, antall);
      // 0 kunder som har sagt ja: seksjonen er skjult (tegnForDuDrar: vis krever kunder) — også når noen ikke har sagt ja (spørsmål til Henrik).
      if (antall === 0) sjekk(await p.evaluate(() => document.getElementById('forDuDrar').hidden), `${id}: 0 kunder → seksjonen er skjult`);
      else sjekk(m.rader === antall, `${id}: ${antall} rader`, JSON.stringify(m)); } })),
  { navn: 'fdd-lange-navn', rot: '#forDuDrar', hel: true,
    mock: { fdd: { antall: 4 }, fddNavn: LANG }, foer: async p => { await fane(p, 'oversikt'); await synlig(p, '#forDuDrar .fdd-rad'); await p.evaluate(() => document.getElementById('forDuDrar').scrollIntoView({ block: 'start' })); },
    ekstra: async (p, id) => { const m = await p.evaluate(() => [...document.querySelectorAll('#forDuDrar .fdd-rad')].map(r => { const n = r.querySelector('.fdd-navn').getBoundingClientRect(), h = r.querySelector('.fdd-hake').getBoundingClientRect();
        return { navnHoyre: Math.round(n.right), hakeVenstre: Math.round(h.left), linjer: Math.round(n.height / parseFloat(getComputedStyle(r.querySelector('.fdd-navn')).lineHeight || 20)) }; }));
      sjekk(m.length === 4 && m.every(x => x.navnHoyre <= x.hakeVenstre), `${id}: navnet slutter før haken`, JSON.stringify(m)); } },
  // ── Fjern timen: langt navn ──
  { navn: 'fjern-timen-langt-navn', rot: '#bkDetailBackdrop .bk-detail',
    mock: { langtNavn: LANG[1] }, foer: async p => { await fane(p, 'oversikt'); await p.click('#calOpenUpcoming'); await synlig(p, '#calOverlay .cal-block');
      await p.evaluate(n => { const b = [...document.querySelectorAll('#calOverlay .cal-block')].find(x => x.textContent.includes(n.split(' ')[0])) || [...document.querySelectorAll('#calOverlay .cal-block')].pop(); b.scrollIntoView({ block: 'center' }); b.click(); }, LANG[1]);
      await synlig(p, '#bkDetailBackdrop .bk-avlys'); await p.click('#bkDetailBackdrop .bk-avlys'); await synlig(p, '.bk-avlys-bekreft');
      await p.evaluate(() => { const k = [...document.querySelectorAll('.bk-avlys-bekreft .at-bekr-knapper button')]; (k.find(b => /fjern/i.test(b.textContent)) || k[0]).click(); });
      await synlig(p, '.bk-avlyst-ok'); await p.waitForTimeout(300); } },
  { navn: 'fjern-timen-langt-navn-spm', rot: '#bkDetailBackdrop .bk-detail',
    mock: { langtNavn: LANG[1] }, foer: async p => { await fane(p, 'oversikt'); await p.click('#calOpenUpcoming'); await synlig(p, '#calOverlay .cal-block');
      await p.evaluate(n => { const b = [...document.querySelectorAll('#calOverlay .cal-block')].find(x => x.textContent.includes(n.split(' ')[0])) || [...document.querySelectorAll('#calOverlay .cal-block')].pop(); b.scrollIntoView({ block: 'center' }); b.click(); }, LANG[1]);
      await synlig(p, '#bkDetailBackdrop .bk-avlys'); await p.click('#bkDetailBackdrop .bk-avlys'); await synlig(p, '.bk-avlys-bekreft'); await p.waitForTimeout(300); } },
  // ── Info: mange tjenester, lange navn, ingen adresse/betaling ──
  { navn: 'info-mange-lange', rot: '#storyOverlay', info: { adresse: '', betaling: [], tider: 'faste', tillegg: 0,
      tjenester: Array.from({ length: 14 }, (_, i) => [i % 3 === 0 ? 'Skinfade med skjeggtrim og varme håndklær ' + (i + 1) : i % 3 === 1 ? 'Klipp ' + (i + 1) : 'Barneklipp (under 12 år) ' + (i + 1), 350 + i * 25, 30]) },
    foer: async p => { await fane(p, 'vekst'); await p.click('#storyOpen'); await synlig(p, '#storyOverlay'); await p.locator('#storyOverlay .ovs-seg-btn', { hasText: 'Info' }).click();
      await p.waitForFunction(() => { const f = document.querySelector('#storyOverlay iframe'); return f && f.contentDocument && f.contentDocument.querySelector('#innhold'); }, null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(1200); },
    ekstra: async (p, id) => { const m = await p.evaluate(() => ({ teller: (document.querySelector('#storyOverlay')?.textContent.match(/Bilde \d+ av \d+/) || [''])[0] })); sjekk(true, `${id}: ${m.teller || 'ett bilde'}`); } },
  { navn: 'info-tider-uten-adresse', rot: '#storyOverlay', info: { adresse: '', betaling: [], tider: 'faste' },
    foer: async p => { await fane(p, 'vekst'); await p.click('#storyOpen'); await synlig(p, '#storyOverlay'); await p.locator('#storyOverlay .ovs-seg-btn', { hasText: 'Info' }).click();
      await p.waitForTimeout(1200); await p.locator('#storyOverlay button', { hasText: 'Åpningstider' }).first().click(); await p.waitForTimeout(1800); } },
  // ── Borte: over nyttår og 14 dager ──
  ...[['borte-over-nyttaar', '2026-12-30', '2027-01-03'], ['borte-14-dager', '2027-01-04', '2027-01-17']].map(([navn, fra, til]) => ({ navn, rot: '#storyOverlay', mock: { story: { borteMock: true } },
    foer: async p => { await fane(p, 'vekst'); await p.click('#storyOpen'); await synlig(p, '#storyOverlay'); await p.click('.story-modus .pk-seg[data-modus="borte"]'); await synlig(p, '.sv-dag');
      for (const ymd of [fra, til]) { for (let i = 0; i < 4 && !(await p.$(`.sv-dag[data-ymd="${ymd}"]`)); i++) await p.click('.sv-neste'); await p.click(`.sv-dag[data-ymd="${ymd}"]`); await p.waitForTimeout(300); }
      await p.waitForTimeout(1200); },
    ekstra: async (p, id) => { const m = await p.evaluate(() => ({ periode: document.querySelectorAll('.sv-dag.periode, .sv-dag.p-start, .sv-dag.p-slutt').length, kal: (() => { const k = document.querySelector('.sv-kal, .sv-head'); if (!k) return null; const r = k.closest('div').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), innerWidth]; })() }));
      sjekk(m.periode > 0, `${id}: perioden er markert i datovelgeren`, JSON.stringify(m)); } })),
];

const browser = await chromium.launch(); const bilder = [];
for (const T of TILFELLER) {
  if (BARE.length && !BARE.includes(T.navn)) continue;
  for (const tema of ['dark', 'light']) for (const [bredde, hoyde] of [[320, 568], [375, 812]]) {
    const id = `${T.navn} ${bredde} ${tema === 'dark' ? 'mørk' : 'lys'}`;
    const mock = { ...(T.mock || {}) };
    if (mock.fdd) { const d = fddData(mock.fdd); if (mock.fddNavn) d.kunder.forEach((k, i) => { k.navn = mock.fddNavn[i % mock.fddNavn.length]; }); mock.fddData = d; }
    const d = await apneDashbord(browser, { bredde, hoyde, tema, lagring: { 'bhq-varsel-kort': 'ferdig' }, mock: { fdd: mock.fdd ? mock.fdd : undefined, fddFerdig: mock.fddData, story: mock.story, langtNavn: mock.langtNavn },
      foerGoto: T.info ? p => installerInfoMock(p, T.info) : null });
    try {
      await d.page.waitForTimeout(800); await T.foer(d.page);
      const fil = path.join(UT, `TESTDATA-${T.navn}-${bredde}-${tema}.png`);
      await d.page.screenshot({ path: fil, fullPage: false }); bilder.push({ fil, tekst: id });
      const m = await d.page.evaluate(MAAL, T.rot);
      if (!(T.rotKanMangle && !m.finnes)) sjekk(m.finnes && !m.ut.length, `${id}: innenfor skjermen, ingen tekst over kontroller`, m.finnes ? m.ut.join(' · ') : 'finnes ikke');
      if (T.ekstra) await T.ekstra(d.page, id);
    } catch (e) { sjekk(false, `${id}: kunne vises`, String(e.message).split('\n')[0]); }
    const feil = d.feil.filter(f => f !== "Could not resolve '' as a font.");   // kjent, backendens story-mal (se popup-plassering.mjs)
    sjekk(!feil.length, `${id}: ingen JS-feil`, feil.join(' | '));
    sjekk(d.m.prod === 0, `${id}: ingen kall mot prod`, JSON.stringify(d.m.stoppet));
    await d.ctx.close();
  }
}
if (bilder.length) await lagArk(browser, { tittel: 'Kanttilfeller — Før du drar, Fjern timen, Info, Borte', bilder, ut: path.join(UT, 'ARK-kanttilfeller.png'), kolonner: 8, bredde: 2600 });
await browser.close(); stoppServer();
ferdig();

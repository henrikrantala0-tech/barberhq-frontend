// tools/klon/funksjoner.mjs — Selvbooking-telefonens v2-klon i site/no/funksjoner.html (#ksBook), bygget med den felles
// klonemotoren (tools/klon/v2klon.mjs — samme metode som forsidens klon).
//
//   node tools/klon/funksjoner.mjs            → skriver statistikk, rører ikke site/
//   node tools/klon/funksjoner.mjs --skriv    → CSS + markup inn mellom KS-V2BOOK-*-markørene i funksjoner.html
//
// Kilde: den EKTE v2-bookingsiden til Grand Barber i prod 18.11.2026 (kun GET, stoppet før Opplysninger), i
// tools/klon/kilde/funksjoner/: 3-tillegg-valgt.html (steg 1: Skinfade + Skjegg valgt) og 6-tid-valgt.html (steg 2: dag + tid).
// Stilarket er kildens egen <style>, scopet til `.ks-scene .v2b`; id-er prefikses (ksv2-), så de ikke kolliderer med siden.
// Tilstandene (steg 1 → 2, valgt dag, valgt tid, aktiv knapp) settes av scenens tick-funksjon (funksjoner.html, v2bTick).
// Dagene i kalenderen bygges der (neste fredag).
import fs from 'node:fs';
import path from 'node:path';
import { byggKlon, skrivMellom } from './v2klon.mjs';

const KILDE = path.join(import.meta.dirname, 'kilde', 'funksjoner');
const steg1 = fs.readFileSync(path.join(KILDE, '3-tillegg-valgt.html'), 'utf8');
const steg2 = fs.readFileSync(path.join(KILDE, '6-tid-valgt.html'), 'utf8');
const W = 390, H = 848, ROT = '.ks-scene .v2b';

function lagMarkup({ steg1Html }) {
  const P = new DOMParser();
  const d1 = P.parseFromString(steg1Html, 'text/html'), d2 = document;
  const ut = { feil: [] };
  const ta = (doc, sel) => { const e = doc.querySelector(sel); if (!e) ut.feil.push('mangler ' + sel); return e; };

  // ---------- MARKUP ----------
  const nav = ta(d1, '#flow-frame > nav.flow-nav').cloneNode(true);
  const ol  = ta(d1, '#flow-steps ol.steps').cloneNode(true);
  const s1  = ta(d1, '#flow-step1').cloneNode(true);
  const s2  = ta(d2, '#flow-dynamic').cloneNode(true);
  const fot = ta(d2, 'footer.flow-footer').cloneNode(true);
  s1.removeAttribute('hidden'); s2.removeAttribute('style');
  // Stegraden: steg 1-versjonen, li-ene får id-er (tick bytter klasser + «Steg X av 3»).
  const lis = ol.querySelectorAll('li'); lis.forEach((li, i) => li.id = 'ksV2Li' + (i + 1));
  s1.id = 'ksV2S1'; s2.id = 'ksV2S2';
  s1.querySelector('#flow-to-date').id = 'ksV2Cta1';
  // Kalenderen: måned + dager bygges av scenen (neste fredag). Tom celle-mal beholdes ikke.
  const mnd = s2.querySelector('.bhq-dv-topp h3'); mnd.id = 'ksV2Mnd';
  const dager = s2.querySelector('.bhq-dv-dager'); dager.id = 'ksV2Dager'; dager.innerHTML = '';
  // Klokkeslett: kildens 12 tider; «chosen» fjernes (tick setter den på 11:30 ved t23).
  const tider = s2.querySelector('#flow-times'); tider.id = 'ksV2Tider';
  tider.querySelector('.time-heading h3').id = 'ksV2TidDag';
  // Klokkeslettene: kildens EGEN knapp (button.time) klonet for hver tid i fredagens ledige hull (samme liste som scenen alltid
  // har brukt), og 11:00 er den som velges — SMS-påminnelsen sier «kl 11:00». Kildens tider gjaldt prod-dagen, ikke en fredag fram i tid.
  const TIDER = ['11:00', '11:30', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'];
  const grid = tider.querySelector('.time-grid'), mal = grid.querySelector('.time').cloneNode(true);
  mal.classList.remove('chosen'); mal.setAttribute('aria-pressed', 'false'); ['data-start', 'data-end', 'id'].forEach(a => mal.removeAttribute(a));
  grid.innerHTML = '';
  for (const x of TIDER) { const b = mal.cloneNode(true); b.textContent = x; b.dataset.label = x; if (x === '11:00') b.id = 'ksV2Tid'; grid.appendChild(b); }
  tider.querySelector('.selection-line').id = 'ksV2Valgt';
  // Knappen nederst: ekte «deaktivert» knapp + ekte aktiv knapp lagt OPPÅ (#ksNext2 tones inn ved t27 — samme
  // takt som før). Begge er sidens egen .primary; plasseringen er klonens eneste tillegg (ren layout).
  const akt = s2.querySelector('.flow-action'); akt.classList.add('ksv2-action');
  const aktiv = akt.querySelector('.primary'); aktiv.id = 'ksNext2';
  const av = aktiv.cloneNode(true); av.removeAttribute('id'); av.setAttribute('disabled', ''); akt.insertBefore(av, aktiv);
  // Rydd: id-er fra kilden (flow-*) prefikses; data-id/aria-pressed-støy beholdes ikke der det ikke trengs.
  const rot = document.createElement('div'); rot.className = 'v2b';
  const scale = document.createElement('div'); scale.className = 'pv-scale';
  const main = document.createElement('main'); main.className = 'frame';
  const flow = document.createElement('section'); flow.className = 'flow'; flow.id = 'flow-frame';
  const stegW = document.createElement('div'); stegW.id = 'flow-steps'; stegW.appendChild(ol);
  const body = document.createElement('div'); body.id = 'flow-body'; body.append(s1, s2);
  flow.append(nav, stegW, body, fot); main.appendChild(flow); scale.appendChild(main); rot.appendChild(scale);
  rot.querySelectorAll('[id]').forEach(e => { if (/^(flow-|v2-)/.test(e.id)) e.id = 'ksv2-' + e.id; });
  rot.querySelectorAll('[data-id]').forEach(e => e.removeAttribute('data-id'));
  rot.querySelectorAll('a').forEach(a => { a.removeAttribute('href'); a.removeAttribute('target'); a.removeAttribute('rel'); });
  rot.querySelectorAll('[tabindex]').forEach(e => e.removeAttribute('tabindex'));
  // Supermengde for regelutvalget: legg til alle tilstander klonen kan vise.
  const sup = rot.cloneNode(true);
  const dg = sup.querySelector('#ksV2Dager');
  dg.innerHTML = '<span class="bhq-dv-tom"></span>' + ['', ' er-idag', ' er-valgt', ' er-valgt er-idag'].map((k, i) =>
    `<button class="bhq-dv-dag${k}" type="button"${i === 0 ? ' disabled' : ''}>${i + 1}</button>`).join('');
  sup.querySelectorAll('.time')[0].classList.add('chosen');
  sup.querySelectorAll('.steps li').forEach((li, i) => li.classList.add(i === 0 ? 'done' : 'active'));
  document.body.innerHTML = ''; document.body.appendChild(sup);
  ut.html = rot.outerHTML;
  return ut;
}

const res = await byggKlon({ kildeHtml: steg2, W, H, rot: ROT, idPrefiks: 'ksv2-', lagMarkup, args: { steg1Html: steg1 } });
const hode = `/* ===== Selvbooking-telefonen: v2-bookingen (Grand Barber) — GENERERT av tools/klon/funksjoner.mjs, ikke rediger for hånd.
   Kilde: den ekte v2-bookingsiden i prod 18.11.2026 (sidens egen <style>), scopet til ${ROT}. ===== */\n`;
console.log(JSON.stringify(res.statistikk, null, 1));
console.log('css', (res.css.length / 1024).toFixed(1) + ' KB, html', (res.html.length / 1024).toFixed(1) + ' KB');
if (process.argv.includes('--ut')) { const d = process.argv[process.argv.indexOf('--ut') + 1]; fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'v2book.css'), hode + res.css + '\n'); fs.writeFileSync(path.join(d, 'v2book.html'), res.html + '\n'); }
if (process.argv.includes('--skriv')) {
  const F = path.resolve(import.meta.dirname, '../../site/no/funksjoner.html');
  skrivMellom(F, [['/* KS-V2BOOK-CSS:START */', '/* KS-V2BOOK-CSS:SLUTT */', hode + res.css + '\n', 'css'],
                  ['<!-- KS-V2BOOK-HTML:START -->', '<!-- KS-V2BOOK-HTML:SLUTT -->', res.html, 'html']]);
  console.log('skrevet inn i', F);
}

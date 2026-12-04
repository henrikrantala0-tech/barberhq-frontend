// tools/klon/forside.mjs — forsidens bookingklon (site/no/index.html, produktvisningen, #pvBook / `#produkt .pv-book`),
// bygget med den felles klonemotoren (tools/klon/v2klon.mjs — samme metode som Selvbooking-telefonen i funksjoner.html).
//
//   node tools/klon/forside-kilde.mjs        → henter kilden fra dagens backend (lokal render, mocket /api) — ved malendring
//   node tools/klon/forside.mjs              → bygger og skriver statistikk, rører ikke site/
//   node tools/klon/forside.mjs --skriv      → CSS + markup inn mellom FORSIDE-V2BOOK-*-markørene i index.html
//
// Kilde (tools/klon/kilde/forside/): den ekte v2-sida for demobarberen Grand Barber (lys modus, aksent blå, sjappenavn i
// standardfonten), fire tilstander: forside-valgt (forsiden, Skinfade valgt), tid (dato + tid valgt), skjema (opplysninger),
// kvittering. Markupen er kildens egne elementer; klonen viser én tilstand om gangen, styrt av klassene på .pv-book
// (scenens bookingLoop i index.html). Utgangstilstandene (ingenting valgt) avledes ved å fjerne de samme klassene/
// attributtene som sidas JS setter, og begge variantene ligger i supermengden, så kjøretidsklassene tas med.
// Fire kopier av bookingflyten står i markupen samtidig, så id-ene FJERNES (ikke prefikses) — ellers doble id-er.
import fs from 'node:fs';
import path from 'node:path';
import { byggKlon, skrivMellom } from './v2klon.mjs';

const KILDE = path.join(import.meta.dirname, 'kilde', 'forside');
const les = n => fs.readFileSync(path.join(KILDE, n + '.html'), 'utf8');
const kilde = { forside: les('forside-valgt'), tid: les('tid'), skjema: les('skjema'), kvitt: les('kvittering') };
const stil = h => (h.match(/<style[^>]*>([\s\S]*?)<\/style>/) || [])[1];
for (const n of ['tid', 'skjema', 'kvitt']) if (stil(kilde[n]) !== stil(kilde.forside)) { console.error(`AVBRUTT: forsiden og ${n} har ulikt stilark — utvelgelsen må kjøres per side`); process.exit(1); }
const W = 320, H = 693, ROT = '#produkt .pv-book';
const DEMO_DATO = '2026-09-25', DEMO_TID = '11:00';

function lagMarkup({ kilde, DEMO_DATO, DEMO_TID }) {
  const ut = { feil: [], ekstra: { tell: {} } };
  const frame = html => { const d = new DOMParser().parseFromString(html, 'text/html'); const m = d.querySelector('main.frame');
    if (!m) { ut.feil.push('mangler main.frame'); return document.createElement('main'); } return document.importNode(m, true); };
  const krev = (rot, sel, n, hva) => { const x = rot.querySelectorAll(sel); ut.ekstra.tell[hva] = x.length;
    if (x.length !== n) ut.feil.push(`${hva}: ${x.length} treff på ${sel}, ventet ${n}`); return x[0] || document.createElement('i'); };
  function rens(rot) {
    rot.querySelectorAll('script, .v2-lb, [hidden]:not(.v2-valg-total)').forEach(e => e.remove());
    rot.querySelectorAll('*').forEach(e => {
      for (const a of ['id', 'for', 'aria-controls', 'aria-describedby', 'aria-labelledby', 'tabindex', 'target', 'rel',
                       'nonce', 'href', 'onclick', 'data-full', 'novalidate', 'aria-live'])
        e.removeAttribute(a);
      if (e.tagName === 'IMG' && e.getAttribute('src')) e.setAttribute('src', e.getAttribute('src').replace(/^\//, ''));
      if (e.tagName === 'BUTTON' && e.getAttribute('type') === 'submit') e.setAttribute('type', 'button');
      if (e.tagName === 'INPUT') { e.removeAttribute('maxlength'); e.removeAttribute('name'); }
    });
    // <form> → <div>: klonen skal aldri kunne sende noe, heller ikke ved et klikk i kortet.
    rot.querySelectorAll('form').forEach(f => { const d = document.createElement('div');
      if (f.getAttribute('class')) d.setAttribute('class', f.getAttribute('class'));
      if (f.getAttribute('style')) d.setAttribute('style', f.getAttribute('style'));
      while (f.firstChild) d.appendChild(f.firstChild); f.replaceWith(d); });
    rot.removeAttribute('id');
    return rot;
  }
  // ── Forsiden ──
  const f = frame(kilde.forside);
  const svc = krev(f, '.service[data-id="svc-skinfade"]', 1, 'tjeneste Skinfade');
  const grp = krev(f, '.v2-tillegg', 1, 'tilleggsblokk');
  const tot = krev(f, '.v2-valg-total', 1, 'total');
  const nst = krev(f, '#front-continue', 1, 'videre-knapp');
  krev(f, '.v2-pane:not([hidden])', 1, 'synlig fane');
  svc.classList.add('pv-svc'); grp.classList.add('pv-tillegg'); tot.classList.add('pv-total');
  nst.classList.add('pv-neste1', 'pv-anim-btn');
  rens(f);
  const fValgt = f.outerHTML;
  svc.classList.remove('selected'); svc.setAttribute('aria-checked', 'false'); svc.setAttribute('aria-expanded', 'false');
  grp.classList.remove('open'); grp.setAttribute('aria-hidden', 'true'); grp.setAttribute('inert', '');
  tot.hidden = true; nst.disabled = true;
  const fStart = f.outerHTML;
  // ── Steg 2: dato og tid ──
  const d = frame(kilde.tid);
  const dag = krev(d, `.bhq-dv-dag[data-date="${DEMO_DATO}"].er-valgt`, 1, 'valgt dag');
  const tider = krev(d, '#flow-times > .time-panel', 1, 'tidspanel');
  const slot = krev(d, `.time[data-label="${DEMO_TID}"].chosen`, 1, 'valgt tid');
  const sel = krev(d, '#flow-selline', 1, 'valgt-linje');
  const n2 = krev(d, '#flow-to-details', 1, 'Opplysninger-knapp');
  dag.classList.add('pv-dag'); tider.classList.add('pv-tider'); slot.classList.add('pv-slot', 'pv-anim-slot');
  sel.classList.add('pv-selline'); n2.classList.add('pv-next2', 'pv-anim-btn');
  sel.dataset.pvValgt = sel.textContent;
  rens(d);
  const dValgt = d.outerHTML;
  dag.classList.remove('er-valgt'); dag.setAttribute('aria-pressed', 'false');
  slot.classList.remove('chosen'); slot.setAttribute('aria-pressed', 'false');
  // Teksten før et klokkeslett er valgt — ordrett fra booking-flow.cjs (loadSlots).
  sel.textContent = sel.dataset.pvTom = 'Velg et klokkeslett for å fortsette.'; n2.disabled = true; tider.hidden = true;
  const dStart = d.outerHTML;
  // ── Steg 3: opplysninger ──
  const s = frame(kilde.skjema);
  krev(s, 'input[autocomplete="name"]', 1, 'navnefelt'); krev(s, 'input[autocomplete="tel"]', 1, 'telefonfelt');
  krev(s, '.flow-consent-slot.shown', 1, 'samtykke (shown)');
  krev(s, '#flow-sub', 1, 'Bekreft time').classList.add('pv-send', 'pv-anim-btn');
  rens(s);
  // ── Kvittering ──
  const k = frame(kilde.kvitt);
  krev(k, '.confirmation-title', 1, 'kvitteringstittel');
  rens(k);
  const ind = '          ';
  ut.html = `${ind}<div class="pv-book" id="pvBook"><div class="pv-scale"><div class="pv-stage">
${ind}  <div class="pv-v2-forside">${fStart}</div>
${ind}  <div class="pv-v2-flyt">
${ind}    <div class="pv-v2-dato">${dStart}</div>
${ind}    <div class="pv-v2-skjema">${s.outerHTML}</div>
${ind}    <div class="pv-v2-kvittering">${k.outerHTML}</div>
${ind}  </div>
${ind}</div></div></div>`;
  // Supermengden: alle variantene, med roten som klonens rot.
  const sup = document.createElement('div'); sup.className = 'pv-book';
  sup.innerHTML = [fStart, fValgt, dStart, dValgt, s.outerHTML, k.outerHTML].join('');
  document.body.innerHTML = ''; document.body.appendChild(sup);
  return ut;
}

const res = await byggKlon({ kildeHtml: kilde.forside, W, H, rot: ROT, idPrefiks: null, lagMarkup,
  args: { kilde, DEMO_DATO, DEMO_TID }, keyframesPrefiks: 'pvb-', prefersBeholdes: true });
console.log('markup-treff:', JSON.stringify(res.ekstra.tell));
console.log(JSON.stringify(res.statistikk, null, 1));
console.log('css', (res.css.length / 1024).toFixed(1) + ' KB, html', (res.html.length / 1024).toFixed(1) + ' KB');

const kildeInfo = fs.readFileSync(path.join(KILDE, 'KILDE.txt'), 'utf8').trim();
const CSS = `/* ===== KLONET: bookingsida, v2-malen — GENERERT av tools/klon/forside.mjs, ikke rediger for hånd. =====
   Kilde: tools/klon/kilde/forside/ (${kildeInfo}) — demobarberen Grand Barber, lys modus, aksent blå, sjappenavn i
   standardfonten. Sidens egen <style>, scopet til ${ROT} med den felles klonemotoren (tools/klon/v2klon.mjs): :root/html/body →
   roten, @media avgjort ved ${W}×${H} (prefers-* står), vw/vh regnet om, @keyframes med prefikset pvb-, ingen @font-face
   (Inter + Plus Jakarta Sans fra Google Fonts-lenka i <head>). Innholdet er klonens demodata; stil og struktur er v2-malens. */
${res.css}
/* ↑ Klonet CSS slutter her. Under: klonens egne regler — tilstander og nøytralisering, ingen spacing. */
${ROT}{position:relative;height:100%;overflow:hidden;min-height:0}
/* Skjermflatens origo pinnes (roten er sentrerende i kilden). */
${ROT} .pv-scale{position:absolute;top:0;left:0}
${ROT} .pv-stage{width:${W}px;background:var(--bg)}
/* Tilstander — én klasse på .pv-book, satt av scenens bookingLoop og render-testene:
   (ingen) forsiden · vis-sheet bookingflyten, steg «Dato og tid» · vis-skjema steg «Opplysninger» ·
   vis-success kvitteringen (sluttilstand; vinner over de andre). */
${ROT} .pv-v2-flyt, ${ROT} .pv-v2-skjema, ${ROT} .pv-v2-kvittering{display:none}
${ROT}.vis-sheet .pv-v2-forside, ${ROT}.vis-success .pv-v2-forside{display:none}
${ROT}.vis-sheet .pv-v2-flyt, ${ROT}.vis-success .pv-v2-flyt{display:block}
${ROT}.vis-skjema .pv-v2-dato{display:none}
${ROT}.vis-skjema .pv-v2-skjema{display:block}
${ROT}.vis-success .pv-v2-dato, ${ROT}.vis-success .pv-v2-skjema{display:none}
${ROT}.vis-success .pv-v2-kvittering{display:block}
/* «Scroll» i en klon som ikke kan scrolle: flyten flyttes, styrt av --pv-scroll (målt i scene-JS-en). */
${ROT}.vis-scroll .pv-v2-flyt{transform:translateY(var(--pv-scroll,0px));transition:transform .55s cubic-bezier(.4,0,.2,1)}
${ROT}.pv-hopp .pv-v2-flyt{transition:none}
@media (prefers-reduced-motion:reduce){${ROT}.vis-scroll .pv-v2-flyt{transition:none}}`;
if (process.argv.includes('--skriv')) {
  const F = path.resolve(import.meta.dirname, '../../site/no/index.html');
  skrivMellom(F, [['/* FORSIDE-V2BOOK-CSS:START */', '/* FORSIDE-V2BOOK-CSS:SLUTT */', CSS, 'css'],
                  ['<!-- FORSIDE-V2BOOK-HTML:START -->', '<!-- FORSIDE-V2BOOK-HTML:SLUTT -->', res.html, 'html']]);
  console.log('skrevet inn i', F);
}

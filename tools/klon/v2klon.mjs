// tools/klon/v2klon.mjs — ÉN motor for klonene av v2-bookingsiden på markedssidene (Henrik 04.12.2026: «bare én type klone»).
//
// Brukes av:
//   tools/klon/funksjoner.mjs  → site/no/funksjoner.html, Selvbooking-telefonen (#ksBook, `.ks-scene .v2b`)
//   (Forsidens bookingklon, tools/klon/forside.mjs, er slettet 08.12.2026: den nye forsiden bruker skjermbilder — tools/forside/booking-bilder.mjs.)
//
// Metoden (målet bestemmer bare markupen og roten):
//   1. KILDEN er den ekte v2-siden lagret som HTML i tools/klon/kilde/<mål>/ (sidens egen <style>). Bygget går aldri på nett.
//   2. Målets markup-funksjon kjøres i en side lastet med kildens HTML (W×H, telefon: isMobile, hover:none, pointer:coarse,
//      ingen redusert bevegelse). Den returnerer klonens markup og legger en «supermengde» av klonen i <body> — alle
//      tilstandene klonen kan vise (valgt dag, valgt tid, åpne tillegg …), så regler som bare treffer i en tilstand tas med.
//   3. CSS: sidens <style> leses som CSSOM og scopes til roten:
//      · :root / html / body → roten. `html.v2-lb-laast` (bildeoverlegget) droppes.
//      · @media vurderes ved W×H (matchMedia i siden): treff → reglene flates ut, ellers droppes de. Med `prefersBeholdes` står
//        @media som bare spør om prefers-* igjen som @media (de gjelder den besøkendes innstilling, ikke klonens bredde).
//      · vw/vh/dvh regnes om til px mot W×H (vw i en fastbreddet klon løses ellers mot LANDINGSSIDAS viewport — CLAUDE.md).
//      · @font-face droppes (Inter + Plus Jakarta Sans lastes av markedssiden). @keyframes droppes, eller beholdes med et
//        prefiks (`keyframesPrefiks`) når klonen skal spille sidens egne inn-animasjoner.
//      · En regel beholdes bare når BASIS-selektoren (pseudo-klasser/-elementer strippet — querySelectorAll kaster på ::before)
//        treffer et element i supermengden.
//      · id-er (#flow-*, #v2-*) prefikses med `idPrefiks` i CSS-en; markup-funksjonen gjør det samme i markupen (eller fjerner
//        id-ene — da faller id-reglene ut fordi de ikke treffer noe).
//   4. Vakter: viewport-enheter igjen, position:fixed igjen eller feil fra markup-funksjonen → avbryt, ingenting skrives.
//   5. `skrivMellom` legger blokken inn mellom ett markørpar i målfila: tell FØR skriving, nøyaktig 1/1, ellers avbryt.
import fs from 'node:fs';
import { chromium } from 'playwright';

const stopp = m => { console.error('AVBRUTT: ' + m); process.exit(1); };

// kildeHtml: siden hvis <style> klones. lagMarkup(args) kjøres I SIDEN: returnerer { html, feil:[] } og legger supermengden i <body>.
export async function byggKlon({ kildeHtml, W, H, rot, idPrefiks = null, lagMarkup, args = {}, keyframesPrefiks = null, prefersBeholdes = false }) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  await page.route('**/*', r => r.abort());   // ingen nettverk: bare parsing
  await page.setContent(kildeHtml, { waitUntil: 'domcontentloaded' });
  const m = await page.evaluate(lagMarkup, args);
  if (m.feil && m.feil.length) { await browser.close(); stopp('markup: ' + m.feil.join('; ')); }
  const res = await page.evaluate(scopeCss, { ROT: rot, W, H, idPrefiks, keyframesPrefiks, prefersBeholdes });
  await browser.close();
  if (res.vwIgjen.length) stopp('viewport-enheter igjen: ' + res.vwIgjen.join(', '));
  if (res.fixedIgjen) stopp('position:fixed igjen i klonen (' + res.fixedIgjen + ')');
  return { html: m.html, css: res.css, statistikk: res.statistikk, ekstra: m.ekstra };
}

// Kjøres i siden. Supermengden er det første elementet i <body>.
function scopeCss({ ROT, W, H, idPrefiks, keyframesPrefiks, prefersBeholdes }) {
  const sup = document.body.firstElementChild;
  const sheet = [...document.styleSheets].find(s => s.ownerNode && s.ownerNode.tagName === 'STYLE');
  const stripPseudo = s => s.replace(/::?(before|after|placeholder|selection|marker|backdrop|-webkit-[\w-]+)/g, '')
    .replace(/:(not|has|is|where)\((?:[^()]|\([^()]*\))*\)/g, '').replace(/:[\w-]+(\([^)]*\))?/g, '');
  const prefiks = s => idPrefiks ? s.replace(/#(flow-[\w-]+|v2-[\w-]+)/g, '#' + idPrefiks + '$1') : s;
  const regler = [], statistikk = { inn: 0, beholdt: 0, droppetIkkeTreff: 0, droppetMedia: 0, droppetAnnet: 0, media: [] };
  const kf = {}, brukteKf = new Set();
  const verdi = t => t.replace(/(-?[\d.]+)vw/g, (m, n) => (+n * W / 100).toFixed(2) + 'px')
    .replace(/(-?[\d.]+)(dvh|svh|lvh|vh)/g, (m, n) => (+n * H / 100).toFixed(2) + 'px')
    .replace(/'PlusJakartaSans'/g, "'Plus Jakarta Sans'").replace(/"PlusJakartaSans"/g, "'Plus Jakarta Sans'");
  if (keyframesPrefiks) for (const r of sheet.cssRules) if (r.type === CSSRule.KEYFRAMES_RULE) kf[r.name] = r.cssText;
  const kfNavn = t => !keyframesPrefiks ? t : t.replace(/(animation(?:-name)?\s*:\s*)([^;]*)/g, (m0, a, v) =>
    a + v.replace(/[A-Za-z_][\w-]*/g, w => { if (kf[w]) { brukteKf.add(w); return keyframesPrefiks + w; } return w; }));
  const kunPrefers = c => /prefers-/.test(c) && !/width|height|hover|pointer|orientation|aspect/.test(c);
  function behandle(rule, ut) {
    if (rule.type === CSSRule.MEDIA_RULE) {
      if (prefersBeholdes && kunPrefers(rule.conditionText)) {
        statistikk.media.push(rule.conditionText + ' → står som @media');
        const inni = []; for (const r of rule.cssRules) behandle(r, inni);
        if (inni.length) ut.push('@media ' + rule.conditionText + '{' + inni.join('') + '}');
        return;
      }
      const treff = matchMedia(rule.conditionText).matches; statistikk.media.push(rule.conditionText + ' → ' + (treff ? 'beholdt' : 'droppet'));
      if (!treff) { statistikk.droppetMedia += rule.cssRules.length; return; }
      for (const r of rule.cssRules) behandle(r, ut); return;
    }
    if (rule.type !== CSSRule.STYLE_RULE) { statistikk.droppetAnnet++; return; }
    statistikk.inn++;
    const deler = rule.selectorText.split(/,(?![^()]*\))/).map(s => s.trim());
    const sel = [];
    for (const s of deler) {
      if (/^html\.v2-lb-laast/.test(s)) continue;
      const rotTreff = s.match(/^(:root|html|body)(?=$|[\s>+~.:[])/);
      if (rotTreff) { const rest = s.slice(rotTreff[0].length).trim(); sel.push(rest ? ROT + ' ' + prefiks(rest) : ROT); continue; }
      const base = stripPseudo(prefiks(s)).trim() || '*';
      let treff = false; try { treff = !!sup.querySelector(base) || sup.matches(base); } catch (e) { treff = false; }
      if (treff) sel.push(ROT + ' ' + prefiks(s));
    }
    if (!sel.length) { statistikk.droppetIkkeTreff++; return; }
    statistikk.beholdt++;
    ut.push(sel.join(',') + '{' + kfNavn(verdi(rule.style.cssText)) + '}');
  }
  for (const r of sheet.cssRules) behandle(r, regler);
  for (const n of brukteKf) regler.push(kf[n].replace(/@keyframes\s+([\w-]+)/, '@keyframes ' + keyframesPrefiks + '$1').replace(/\n\s*/g, ' '));
  statistikk.keyframes = [...brukteKf];
  const css = regler.join('\n');
  return { css, statistikk, vwIgjen: css.match(/[\d.]+(vw|vh|dvh|svh)\b/g) || [], fixedIgjen: (css.match(/position:\s*fixed/g) || []).length };
}

// Legg `innhold` mellom markørene `a` og `b` i fila (nøyaktig ett par, riktig rekkefølge), med fila sine linjeskift.
export function skrivMellom(fil, par) {
  let s = fs.readFileSync(fil, 'utf8');
  const EOL = s.includes('\r\n') ? '\r\n' : '\n';
  for (const [a, b, innhold, navn] of par) {
    const na = s.split(a).length - 1, nb = s.split(b).length - 1;
    if (na !== 1 || nb !== 1) stopp(`${navn}: markører ${na}/${nb}, ventet 1/1`);
    const i = s.indexOf(a) + a.length, j = s.indexOf(b);
    if (j < i) stopp(`${navn}: markørene står i feil rekkefølge`);
    s = s.slice(0, i) + EOL + innhold.replace(/\r?\n/g, EOL).trimEnd() + EOL + s.slice(j);
  }
  fs.writeFileSync(fil, s);
}

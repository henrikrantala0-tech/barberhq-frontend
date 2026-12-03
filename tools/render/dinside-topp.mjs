// tools/render/dinside-topp.mjs — toppen av «Din side» (v2) + den felles fanetittelen (Henrik 03.12.2026, prototype ?ds=4).
//
//   node tools/render/dinside-topp.mjs
//
// Begge tilstander: OPPSETT (siden er forhåndsvist, ikke publisert — fokusmodus, «Sett opp siden din») og LIVE (publisert side,
// barberen kommer tilbake og redigerer). Bredder 320 / 375 / 1280, mørk; lys på 375.
//   • Fanetittel (.panel-h): Inter 22/700 (24 fra 720 px), lik på Vekst, Tjenester & tider, Din side og Konto; ingen .sec-h igjen.
//   • Stegene: fire tekstfaner uten bakgrunn og uten tall, valgt = --ink + strek under (2 px; 1,5 px fra 720), de andre --mut,
//     hårlinje under raden, ingen breddehopp ved bytte, trykkflate 44 px (mobil), ingen fokusramme ved trykk.
//   • DIREKTE TRYKK: hvert steg trykkes i vilkårlig rekkefølge (3, 1, 2, 0) uten «Neste» — riktig steg valgt og bare dets innhold
//     synlig, ingenting ligger over raden (elementFromPoint). I begge tilstandene og på alle bredder.
//   • «Se siden»: 36 px, tynn ramme (--ov-btn-line), tekst --ink-2, 13/600, radius 8 (= «Lag story»/«Åpne kalender»), øye fra
//     ikoner.svg#oye foran teksten, ingen ↗, trykkflate 44 px, åpner forhåndsvisningen; skjult fra 1024 px (forhåndsvisningen
//     står fast ved siden av).
//   • Desktop: stegene er underordnet hovedmenyen (mindre tekst, tettere, lavere, tynnere strek).
//   • Ingressen («Det kundene leser om deg.»): --mut, 15 px, 24 px luft over og under.
//   • Tilbake/Neste-baren (03.12.2026): BARE i oppsettet og IKKE fast — nederst i innholdet til hvert steg (etter siste innhold,
//     med luft over), ruller med siden; «Når du publiserer …» rett over den på Kontakt; «Publiser siden» kan nås på 320;
//     statuslinja står fast nederst i vinduet når den har tekst, uten å ta plass.
//     Publisert side: ingen Tilbake/Neste. Bilder: TESTDATA-bar-*.png.
// Bilder: .render-ut/dinside-topp/ (TESTDATA — fixtures/dinside-v2.mjs, Grand Barber-testdata). Alle API-kall mockes; exit 1 ved
// avvik, pageerror eller request mot prod.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { v2 } from './fixtures/billing.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT  = path.resolve(import.meta.dirname, '../../.render-ut/dinside-topp');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.webp':'image/webp',
               '.png':'image/png', '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.mp4':'video/mp4' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
});
await new Promise(r => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/no/dashboard.html`;
const browser = await chromium.launch();
let fails = 0;
const ok = (c, msg, detalj = '') => { console.log((c ? '  ok   ' : '  FEIL ') + msg + (c || !detalj ? '' : '  ' + String(detalj).slice(0, 400))); if (!c) fails++; };

async function ny(bredde, tilstand, tema = 'dark') {
  const mob = bredde < 720;
  const ctx = await browser.newContext({ viewport: { width: bredde, height: mob ? 760 : 900 }, deviceScaleFactor: 2, hasTouch: mob, isMobile: mob });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  const ekte = []; page.on('response', async r => { if (/trybarberhq\.com/.test(r.url()) && await r.serverAddr().catch(() => null)) ekte.push(r.url()); });
  const m = await installerDinSideMock(page, tilstand === 'oppsett' ? { billing: v2({ page_status: 'forhandsvist', publisert_at: null }) } : {});
  await page.goto(BASE + '#dinside', { waitUntil: 'networkidle' });
  await page.waitForSelector('#dv2Grid:not([hidden])', { timeout: 10000 });
  await page.waitForTimeout(500);
  return { ctx, page, m, errs, ekte, mob };
}

// Måling av toppen (tittel, stegene, knappen) — ren lesing.
const maalTopp = page => page.evaluate(() => {
  const r = e => e.getBoundingClientRect(), t = document.getElementById('dv2Tittel'), k = document.getElementById('dv2SeSiden'), steg = document.getElementById('dv2Steg');
  const kn = [...steg.querySelectorAll('button[data-steg]')], sel = steg.querySelector('[aria-selected="true"]'), andre = kn.find(b => b !== sel);
  const ts = getComputedStyle(t), ks = getComputedStyle(k), ss = getComputedStyle(steg), sels = getComputedStyle(sel);
  // Streken (valgt), hårlinja (raden) og rammen («Se siden») er pseudo-elementer; tekstposisjonen måles med Range.
  const selFor = getComputedStyle(sel, '::before'), andreFor = getComputedStyle(andre, '::before'), linje = getComputedStyle(steg, '::after'), kFor = getComputedStyle(k, '::before');
  const tekstR = b => { const rg = document.createRange(); rg.selectNodeContents(b.firstChild); return rg.getBoundingClientRect(); };
  const tittelVenstre = (() => { const rg = document.createRange(); rg.selectNodeContents(t); return rg.getBoundingClientRect().left; })();
  const tok = v => { const d = document.createElement('div'); d.style.color = `var(${v})`; document.getElementById('dinsideV2').appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
  // trykkflate: 20 px over og under midten treffer fortsatt elementet (44 px høy flate)
  const treff = el => { const b = r(el), x = b.left + b.width / 2, y = b.top + b.height / 2; return [y - 20, y, y + 20].every(yy => { const h = document.elementFromPoint(x, yy); return h && (h === el || el.contains(h)); }); };
  return {
    tittel: { tekst: t.textContent, px: ts.fontSize, vekt: ts.fontWeight, font: ts.fontFamily, linjer: Math.round(r(t).height / parseFloat(ts.lineHeight)),
      // linjebreddene (Range per linje): balansert = siste linje minst 60 % av den første, ikke ett ord alene
      linjeB: (() => { const rg = document.createRange(); rg.selectNodeContents(t); const rs = [...rg.getClientRects()]; const pr = {}; rs.forEach(x => { const k = Math.round(x.top); pr[k] = (pr[k] || 0) + x.width; }); return Object.values(pr).map(Math.round); })() },
    knapp: { synlig: k.offsetParent !== null, tekst: k.textContent.trim(), h: Math.round(r(k).height), synligH: Math.round(r(k).height - parseFloat(kFor.top) - parseFloat(kFor.bottom)),
      fs: ks.fontSize, fw: ks.fontWeight, rad: kFor.borderTopLeftRadius,
      ramme: kFor.borderTopWidth + ' ' + kFor.borderTopStyle + ' ' + kFor.borderTopColor, farge: ks.color, ikon: [...k.querySelectorAll('svg use')].map(u => u.getAttribute('href')).join(),
      ikonForst: k.firstElementChild && k.firstElementChild.tagName.toLowerCase(), ikonPx: k.querySelector('svg') ? Math.round(r(k.querySelector('svg')).width) : 0, pil: /[↗→]/.test(k.textContent),
      trykk: k.offsetParent !== null && treff(k), hoyre: Math.round(r(k).right) },
    tok: { linje: tok('--ov-btn-line'), ink2: tok('--ink-2'), ink: tok('--ink'), mut: tok('--mut'), line: tok('--line') },
    steg: { tekster: kn.map(b => b.textContent), bg: ss.backgroundColor, knappBg: [...new Set(kn.map(b => getComputedStyle(b).backgroundColor))],
      hairline: linje.height + ' ' + linje.backgroundColor,
      selFarge: sels.color, andreFarge: getComputedStyle(andre).color,
      // streken: under TEKSTEN (samme venstre/høyre kant som teksten), høyde og farge
      selStrek: selFor.content !== 'none' ? selFor.height + ' ' + selFor.backgroundColor : 'none', andreStrek: andreFor.content === 'none' ? 'none' : andreFor.height,
      strekUnderTekst: Math.abs((r(sel).left + parseFloat(selFor.left)) - tekstR(sel).left) <= 1 && Math.abs((r(sel).right - parseFloat(selFor.right)) - tekstR(sel).right) <= 1,
      px: parseFloat(sels.fontSize), vekter: [...new Set(kn.map(b => getComputedStyle(b).fontWeight))], h: Math.round(r(sel).height), minB: Math.round(Math.min(...kn.map(b => r(b).width))),
      gap: Math.round(tekstR(kn[1]).left - tekstR(kn[0]).right), hoyre: Math.round(tekstR(kn[kn.length - 1]).right), flukt: Math.round(tekstR(kn[0]).left - tittelVenstre),
      trykk: kn.every(treff), klipt: kn.some(b => b.scrollWidth > b.clientWidth + 1) },
    nav: (() => { const n = document.querySelector('.nav'); if (!n || n.offsetParent === null) return null; const b = n.querySelector('button[aria-selected="true"]') || n.querySelector('button'), s = getComputedStyle(b), bs = [...n.querySelectorAll('button')].filter(x => x.offsetParent !== null);
      return { px: parseFloat(s.fontSize), h: Math.round(r(b).height), strek: parseFloat(s.borderBottomWidth), gap: bs.length > 1 ? Math.round(r(bs[1]).left - r(bs[0]).right) : 0 }; })(),
    ow: document.documentElement.scrollWidth - innerWidth,
  };
});

for (const tilstand of ['oppsett', 'live']) for (const bredde of [320, 375, 1280]) {
  const id = `${tilstand} ${bredde}`;
  console.log(`\n${id}`);
  const { ctx, page, m, errs, ekte, mob } = await ny(bredde, tilstand);
  const fokus = await page.evaluate(() => document.body.classList.contains('fokus'));
  ok(fokus === (tilstand === 'oppsett'), `tilstanden er riktig (fokusmodus ${fokus ? 'på' : 'av'})`);
  const t = await maalTopp(page);
  const pxT = bredde < 720 ? '22px' : '24px';
  // Én linje — unntatt «Sett opp siden din» ved siden av «Se siden» på 320: da to BALANSERTE linjer (ikke «din» alene)
  const toLinjerOk = tilstand === 'oppsett' && bredde < 360 && t.tittel.linjer === 2 && t.tittel.linjeB.length === 2 && t.tittel.linjeB[1] >= 0.6 * t.tittel.linjeB[0];
  ok(t.tittel.px === pxT && t.tittel.vekt === '700' && /^'?Inter/.test(t.tittel.font) && !/Fraunces/i.test(t.tittel.font) && (t.tittel.linjer === 1 || toLinjerOk),
    `tittel «${t.tittel.tekst}» ${pxT}/700 Inter, ${t.tittel.linjer === 1 ? 'én linje' : 'to balanserte linjer ' + JSON.stringify(t.tittel.linjeB)}`, JSON.stringify(t.tittel));
  ok(t.tittel.tekst === (tilstand === 'oppsett' ? 'Sett opp siden din' : 'Din side'), 'tittelteksten følger tilstanden', t.tittel.tekst);
  // Stegene
  ok(JSON.stringify(t.steg.tekster) === '["Profil","Utseende","Bilder","Kontakt"]', 'fire steg, uten tall', JSON.stringify(t.steg.tekster));
  ok(/rgba\(0, 0, 0, 0\)/.test(t.steg.bg) && t.steg.knappBg.length === 1 && /rgba\(0, 0, 0, 0\)/.test(t.steg.knappBg[0]) && t.steg.hairline === '1px ' + t.tok.line,
    'tekstfaner uten bakgrunn, hårlinje under raden', JSON.stringify(t.steg));
  const strek = (bredde < 720 ? '2px ' : '1.5px ') + t.tok.ink;
  ok(t.steg.selFarge === t.tok.ink && t.steg.andreFarge === t.tok.mut && t.steg.selStrek === strek && t.steg.strekUnderTekst && t.steg.andreStrek === 'none' && t.steg.vekter.length === 1,
    `valgt = --ink + strek under teksten (${bredde < 720 ? '2' : '1,5'} px), de andre --mut, samme vekt (ingen breddehopp)`, JSON.stringify(t.steg));
  ok(Math.abs(t.steg.flukt) <= 1 && t.steg.gap === (bredde < 720 ? 22 : 18), `teksten i første steg flukter med tittelen (${t.steg.flukt} px), ${t.steg.gap} px mellom tekstene`, JSON.stringify(t.steg));
  ok(!t.steg.klipt && t.steg.hoyre <= bredde - 16 && t.ow <= 0, `ingen klipping, ingen overflow (stegene slutter på ${t.steg.hoyre})`, JSON.stringify([t.steg.hoyre, t.ow]));
  if (mob) ok(t.steg.trykk && t.steg.h >= 44 && t.steg.minB >= 44, `trykkflate ≥ 44 × 44 px på hvert steg (${t.steg.minB} × ${t.steg.h} px)`, JSON.stringify(t.steg));
  if (t.nav) ok(t.steg.px < t.nav.px && t.steg.gap < t.nav.gap && t.steg.h < t.nav.h && t.nav.strek === 2,
    `desktop: stegene underordnet hovedmenyen — tekst ${t.steg.px} < ${t.nav.px}, avstand ${t.steg.gap} < ${t.nav.gap}, høyde ${t.steg.h} < ${t.nav.h}, strek 1,5 < 2`, JSON.stringify([t.steg, t.nav]));
  // «Se siden»
  if (bredde < 1024) {
    ok(t.knapp.synlig && t.knapp.tekst === 'Se siden' && !t.knapp.pil, '«Se siden», ingen pil', JSON.stringify(t.knapp));
    ok(t.knapp.h === 44 && t.knapp.synligH === 36 && t.knapp.fs === '13px' && t.knapp.fw === '600' && t.knapp.rad === '8px' && t.knapp.ramme === `1px solid ${t.tok.linje}` && t.knapp.farge === t.tok.ink2,
      '44 px trykkflate, synlig ramme 36 px (--ov-btn-line), tekst --ink-2, 13/600, radius 8 (som «Lag story»/«Åpne kalender»)', JSON.stringify([t.knapp, t.tok]));
    ok(t.knapp.ikon === 'ikoner.svg#oye' && t.knapp.ikonForst === 'svg' && t.knapp.ikonPx === 15, 'øye fra ikoner.svg#oye foran teksten (15 px)', JSON.stringify(t.knapp));
    ok(t.knapp.trykk && t.knapp.hoyre <= bredde - 16, 'trykkflate 44 px, innenfor kanten', JSON.stringify(t.knapp));
    await page.click('#dv2SeSiden'); await page.waitForTimeout(700);
    const apen = await page.evaluate(() => document.getElementById('dv2Pv').classList.contains('apen'));
    ok(apen, '«Se siden» åpner forhåndsvisningen');
    await page.click('#dv2PvLukk'); await page.waitForTimeout(400);
  } else ok(!t.knapp.synlig, '«Se siden» skjult fra 1024 px (forhåndsvisningen står fast ved siden av)', JSON.stringify(t.knapp));
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, `TESTDATA-dinside-topp-${tilstand}-${bredde}.png`), clip: { x: 0, y: 0, width: bredde, height: mob ? 560 : 620 } });
  // DIREKTE TRYKK på hvert steg, uten «Neste», i vilkårlig rekkefølge
  const res = [];
  for (const i of [3, 1, 2, 0]) {
    const over = await page.evaluate(i => { const k = document.querySelector(`#dv2Steg [data-steg="${i}"]`); k.scrollIntoView({ block: 'nearest' }); const r = k.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return h && (h === k || k.contains(h)) ? null : (h ? (h.id || String(h.className) || h.tagName) : 'ingenting'); }, i);
    if (mob) await page.tap(`#dv2Steg [data-steg="${i}"]`); else await page.click(`#dv2Steg [data-steg="${i}"]`);
    await page.waitForTimeout(300);
    const st = await page.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a);
      return { valgt: document.querySelector('#dv2Steg [aria-selected="true"]').dataset.steg, synlig: [...document.querySelectorAll('.dv2-sek')].filter(x => !x.hidden).map(x => x.dataset.sek).join(),
        ring: a && a.closest('#dv2Steg') ? s.outlineStyle + ' ' + s.outlineWidth : 'none' }; });
    res.push({ i, ok: st.valgt === String(i) && st.synlig === String(i) && !over && /^none|0px$/.test(st.ring), over, ...st });
  }
  ok(res.every(x => x.ok), 'direkte trykk på Kontakt → Utseende → Bilder → Profil: riktig steg og innhold, ingenting over raden, ingen fokusramme', JSON.stringify(res));

  // Ingressen («Det kundene leser om deg.» osv.): grå, 15 px, 24 px luft over og under (fanget en løs «}» i dinside-v2.css som
  // fikk nettleseren til å hoppe over regelen — f8ec896, rettet 03.12.2026)
  const ing = await page.evaluate(() => { const i = document.querySelector('#dv2Sek0 > .ingress'), s = getComputedStyle(i), d = document.createElement('div'); d.style.color = 'var(--mut)';
    document.getElementById('dinsideV2').appendChild(d); const mut = getComputedStyle(d).color; d.remove();
    return { mut: s.color === mut, px: s.fontSize, mt: s.marginTop, mb: s.marginBottom }; });
  ok(ing.mut && ing.px === '15px' && ing.mt === '24px' && ing.mb === '24px', 'ingressen: --mut, 15 px, 24 px over og under', JSON.stringify(ing));

  // Toppen (tittel, «Se siden», stegene) står IKKE fast (Henrik 03.12.2026): den ruller ut av synsfeltet med siden, så ingenting
  // ligger over innholdet (den sto sticky uten dekkende bakgrunn, og innholdet synes bak den på iPhone).
  { const t = await page.evaluate(() => { const f = document.querySelector('#dinsideV2 .dv2-fast'), pos = getComputedStyle(f).position;
      scrollTo(0, 0); const t0 = f.getBoundingClientRect().top; scrollTo(0, document.documentElement.scrollHeight); const dy = scrollY, t1 = f.getBoundingClientRect().top; scrollTo(0, 0);
      return { pos, dy, flyttet: Math.round(t0 - t1), ruller: dy > 0 && Math.abs((t0 - t1) - dy) < 1 }; });   // flytter seg like mye som siden
    ok(t.pos !== 'sticky' && t.pos !== 'fixed' && t.ruller, `${tilstand} ${bredde}: toppen står ikke fast — ruller med siden`, JSON.stringify(t)); }
  // Tilbake/Neste-baren (Henrik 03.12.2026): BARE i oppsettet, i innholdet (ikke fast); publisert side har ingen Tilbake/Neste
  const bar = async () => page.evaluate(() => { const b = document.getElementById('dv2Bar'), r = b.getBoundingClientRect(), st = document.getElementById('dv2Status');
    const vis = id => { const e = document.getElementById(id); return !!e && e.checkVisibility(); };
    return { pos: getComputedStyle(b).position, h: Math.round(r.height), topp: Math.round(r.top), tilbake: vis('dv2Tilbake'), neste: vis('dv2Neste'), publiser: vis('dv2Publiser'),
      statusTom: st.textContent === '', statusTarPlass: st.checkVisibility() && b.contains(st) && getComputedStyle(st).position !== 'absolute',
      hjelpISeksjon: document.getElementById('dv2Hjelpelinje').closest('#dv2Sek3') !== null, hjelpIBar: b.contains(document.getElementById('dv2Hjelpelinje')) }; });
  if (tilstand === 'oppsett') {
    for (const i of [0, 2, 3]) {
      await page.evaluate(i => document.querySelector(`#dv2Steg [data-steg="${i}"]`).click(), i); await page.waitForTimeout(250);
      const b = await bar();
      const forventet = i === 0 ? [false, true, false] : i === 3 ? [true, false, true] : [true, true, false];
      ok(JSON.stringify([b.tilbake, b.neste, b.publiser]) === JSON.stringify(forventet), `oppsett steg ${i + 1}: knappene ${['Tilbake', 'Neste', 'Publiser siden'].filter((_, j) => forventet[j]).join(' + ')}`, JSON.stringify(b));
      // Baren står IKKE fast (Henrik 03.12.2026): den ligger etter siste innhold i steget, med luft over, og ruller med siden
      const plass = await page.evaluate(i => { const sek = document.getElementById('dv2Sek' + i), bar = document.getElementById('dv2Bar');
        const siste = [...sek.querySelectorAll('.fld, .dv2-hjelpelinje, .dv2-del, .ingress')].filter(e => e.checkVisibility()).pop();
        const topp0 = bar.getBoundingClientRect().top + scrollY; scrollTo(0, document.documentElement.scrollHeight); const topp1 = bar.getBoundingClientRect().top + scrollY;
        return { siste: siste && (siste.id || siste.className), luft: Math.round(bar.getBoundingClientRect().top - siste.getBoundingClientRect().bottom),
          ruller: Math.abs(topp0 - topp1) < 1, etter: !!(siste.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING) }; }, i);
      ok(b.pos !== 'fixed' && b.pos !== 'sticky' && plass.ruller && plass.etter && plass.luft >= 24,
        `oppsett steg ${i + 1}: baren står ikke fast — ligger etter siste innhold (${plass.siste}) med ${plass.luft} px luft og ruller med siden`, JSON.stringify({ b, plass }));
      if (i === 3) {
        ok(b.hjelpISeksjon && !b.hjelpIBar && await page.$eval('#dv2Hjelpelinje', e => e.checkVisibility()), '«Når du publiserer …» står nederst i Kontakt-steget, rett over baren');
        // «Publiser siden» kan nås (også på 320): rullet fram er den synlig, ikke dekket av noe, og trykkbar
        const pub = await page.evaluate(() => { const k = document.getElementById('dv2Publiser'); k.scrollIntoView({ block: 'center' }); const r = k.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { synlig: k.checkVisibility(), iVindu: r.top >= 0 && r.bottom <= innerHeight, treff: !!h && (h === k || k.contains(h)), h: Math.round(r.height) }; });
        ok(pub.synlig && pub.iVindu && pub.treff && pub.h >= 44, `oppsett Kontakt @${bredde}: «Publiser siden» kan nås og trykkes (${pub.h} px, ikke dekket)`, JSON.stringify(pub));
      }
      if (bredde < 1024) {
        await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(100);
        await page.screenshot({ path: path.join(OUT, `TESTDATA-bar-oppsett-steg${i + 1}-${bredde}-overst.png`) });
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(150);
        await page.screenshot({ path: path.join(OUT, `TESTDATA-bar-oppsett-steg${i + 1}-${bredde}-nederst.png`) });
      }
      await page.evaluate(() => scrollTo(0, 0));
    }
    // Statuslinja står FAST nederst i vinduet når den har tekst, og tar ingen plass (baren og innholdet flytter seg ikke)
    if (bredde < 1024) {
      await page.evaluate(() => document.querySelector('#dv2Steg [data-steg="0"]').click()); await page.waitForTimeout(200);
      const for_ = await page.evaluate(() => ({ barTopp: Math.round(document.getElementById('dv2Bar').getBoundingClientRect().top + scrollY), tegnet: document.getElementById('dv2Status').checkVisibility() }));
      await page.fill('#dv2Tagline', 'Fades og skjegg'); await page.click('#dv2Tittel');
      await page.waitForFunction(() => /Lagret|Lagrer/.test(document.getElementById('dv2Status').textContent), null, { timeout: 5000 }).catch(() => {});
      const st = await page.evaluate(() => { const s = document.getElementById('dv2Status'), r = s.getBoundingClientRect();
        return { tekst: s.textContent, pos: getComputedStyle(s).position, bunnMotVindu: Math.round(innerHeight - r.bottom), barTopp: Math.round(document.getElementById('dv2Bar').getBoundingClientRect().top + scrollY) }; });
      ok(!for_.tegnet && /Lagre/.test(st.tekst) && st.pos === 'fixed' && st.bunnMotVindu === 0 && st.barTopp === for_.barTopp,
        `oppsett: statuslinja («${st.tekst}») fast nederst i vinduet, tar ingen plass (tom = ikke tegnet)`, JSON.stringify({ for_, st }));
    }
    await page.evaluate(() => document.querySelector('#dv2Steg [data-steg="0"]').click()); await page.waitForTimeout(200);
  } else {
    for (const i of [0, 3]) {
      await page.evaluate(i => document.querySelector(`#dv2Steg [data-steg="${i}"]`).click(), i); await page.waitForTimeout(250);
      const b = await bar();
      ok(!b.tilbake && !b.neste && !b.publiser, `publisert side steg ${i + 1}: ingen Tilbake/Neste (stegene velges øverst, alt lagres automatisk)`, JSON.stringify(b));
    }
    await page.evaluate(() => document.querySelector('#dv2Steg [data-steg="0"]').click()); await page.waitForTimeout(200);
    if (bredde < 1024) { await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUT, `TESTDATA-bar-publisert-profil-nederst-${bredde}.png`) }); await page.evaluate(() => scrollTo(0, 0)); }
  }
  ok(errs.length === 0, 'ingen pageerror', errs.join(' | '));
  ok(m.prod === 0 && ekte.length === 0, 'ingen request mot prod', ekte.join(' | '));
  await ctx.close();
}

// Lys modus (375), begge tilstander: samme regler, tokens fra lyst tema
for (const tilstand of ['oppsett', 'live']) {
  console.log(`\n${tilstand} 375 lys`);
  const { ctx, page, errs } = await ny(375, tilstand, 'light');
  const t = await maalTopp(page);
  ok(t.steg.selFarge === t.tok.ink && t.steg.andreFarge === t.tok.mut && t.knapp.farge === t.tok.ink2 && t.knapp.ramme === `1px solid ${t.tok.linje}` && t.ow <= 0, 'lys: samme tokens for stegene og knappen', JSON.stringify([t.steg, t.knapp, t.tok]));
  await page.screenshot({ path: path.join(OUT, `TESTDATA-dinside-topp-${tilstand}-375-lys.png`), clip: { x: 0, y: 0, width: 375, height: 560 } });
  ok(errs.length === 0, 'ingen pageerror', errs.join(' | '));
  await ctx.close();
}

// Fanetittelen er ÉN felles stil: Vekst, Tjenester & tider, Din side og Konto (live, 375 og 1280); .sec-h finnes ikke lenger
for (const bredde of [375, 1280]) {
  console.log(`\nfanetitler ${bredde}`);
  const { ctx, page, errs } = await ny(bredde, 'live');
  const titler = {};
  for (const [panel, sel] of [['vekst', '#vekst .panel-h'], ['tjenester', '#tjenester .panel-h'], ['design', '#dv2Tittel'], ['abonnement', '#abonnement .panel-h']]) {
    await page.evaluate(p => switchPanel(p), panel); await page.waitForTimeout(500);
    titler[panel] = await page.$eval(sel, e => { const s = getComputedStyle(e); return { tekst: e.textContent.trim(), synlig: e.offsetParent !== null, stil: [s.fontSize, s.fontWeight, s.fontFamily.split(',')[0], s.letterSpacing, s.color].join(' ') }; });
    if (bredde === 375 && panel === 'tjenester') { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: path.join(OUT, 'TESTDATA-fanetittel-tjenester-375.png'), clip: { x: 0, y: 0, width: 375, height: 420 } }); }
  }
  const stiler = new Set(Object.values(titler).map(x => x.stil));
  ok(Object.values(titler).every(x => x.synlig) && stiler.size === 1 && [...stiler][0].startsWith(bredde < 720 ? '22px 700' : '24px 700'),
    `samme fanetittel på Vekst, Tjenester & tider, Din side og Konto (${[...stiler].join(' | ')})`, JSON.stringify(titler));
  const secH = await page.evaluate(() => [...document.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch (_) { return []; } }).filter(r => /\.sec-h\b/.test(r.cssText)).length + document.querySelectorAll('.sec-h').length);
  ok(secH === 0, '.sec-h er ryddet bort (ingen regel, ingen bruk)', secH);
  ok(errs.length === 0, 'ingen pageerror', errs.join(' | '));
  await ctx.close();
}

await browser.close(); server.close();
console.log(fails ? `\n${fails} FEIL` : '\nalt ok');
process.exit(fails ? 1 : 0);

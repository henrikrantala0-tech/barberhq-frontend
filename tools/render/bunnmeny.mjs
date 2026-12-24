// tools/render/bunnmeny.mjs — den svevende bunnmenyen på mobil, valg A fra Henriks skisse (21.12.2026).
//   node tools/render/bunnmeny.mjs
// 320 × 568 og 375 × 812 (iPhone-kant 34 px emulert på 375), mørk og lys, hver fane valgt. Sjekker (exit 1 ved avvik):
//   · menyen: 12 px fra sidene, bunnen = max(12 px, iPhone-kanten − 16 px) over vinduets bunn (≈ 18 px på iPhone, Henrik 21.12.2026), 64 px høy, radius 24; flate/kant per tema
//     (mørk #1f1f1f, kant #303030; lys #fff, kant #e2e2e2), helt tett: ingen gjennomsiktighet eller uskarphet (24.12.2026), skygge
//   · valgt fane: grå pille bak (mørk #363636, lys #ececec) som dekker fanen; tekst og ikon i --ink; de andre dempet (--mut);
//     INGEN blå i menyen (ingen farge der blå-kanalen dominerer)
//   · bevegelsen (24.12.2026): pillen glir rett til ny fane med transform, 260 ms cubic-bezier(.32,.72,0,1). Målt bilde for bilde:
//     aldri forbi målet, aldri tilbake, aldri annen størrelse; ikon og tekst står helt i ro (bare fargen, 180 ms); snu midt i:
//     fortsetter der pillen er; pillen starter før tung tegning av den nye fanen; redusert bevegelse → ingen overgang; ved lasting
//     (også rett på #konto) står
//     pillen der den skal uten å gli
//   · ikonene: alle fem strek 1,9, og like store (tegnet flate innenfor 0,5 px av hverandre)
//   · navnene får plass på 320 (ingen «…»); trykkflaten er hele fanen, minst 44 × 44
//   · innholdet slutter over menyen (siste innhold ikke bak den); ingen JS-feil; ingen kall mot prod
// Bilder → .render-ut/bunnmeny/ + ARK-bunnmeny.png (hver fane valgt, 320/375 × mørk/lys).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { apneDashbord, stoppServer } from './fixtures/dashbord-full.mjs';
import { lagArk } from './fixtures/ark.mjs';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const UT = path.resolve(import.meta.dirname, '../../.render-ut/bunnmeny'); fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const FANER = ['oversikt', 'vekst', 'tjenester', 'design', 'abonnement'];
const MAAL = () => { const nav = document.querySelector('.bunn-nav'), r = nav.getBoundingClientRect(), cs = getComputedStyle(nav), pille = nav.querySelector('.bunn-nav-pille'), pr = pille.getBoundingClientRect();
  const tabs = [...nav.querySelectorAll('.tab')], aktiv = tabs.find(t => t.getAttribute('aria-current') === 'page'), ar = aktiv.getBoundingClientRect();
  const farge = s => s.match(/[\d.]+/g).map(Number);
  const blaa = c => { const [R, G, B] = farge(c); return B > R + 40 && B > G + 20; };
  const rot = getComputedStyle(document.documentElement);
  return { venstre: Math.round(r.left), hoyre: Math.round(innerWidth - r.right), bunn: Math.round(innerHeight - r.bottom), hoyde: Math.round(r.height), radius: cs.borderTopLeftRadius,
    flate: cs.backgroundColor, kant: cs.borderTopColor, skygge: cs.boxShadow !== 'none', blur: (cs.backdropFilter || cs.webkitBackdropFilter || '').includes('blur'),
    pille: getComputedStyle(pille).backgroundColor, pilleDekker: Math.abs(pr.left - ar.left) < 1.5 && Math.abs(pr.width - ar.width) < 1.5,
    aktivFarge: getComputedStyle(aktiv).color, ink: rot.getPropertyValue('--ink').trim(), andreFarger: [...new Set(tabs.filter(t => t !== aktiv).map(t => getComputedStyle(t).color))],
    blaa: [...nav.querySelectorAll('*')].concat(nav).some(e => { const c = getComputedStyle(e); return blaa(c.color) || (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && blaa(c.backgroundColor)); }),
    overgang: getComputedStyle(pille).transitionDuration + ' ' + getComputedStyle(pille).transitionProperty,
    strek: [...new Set([...nav.querySelectorAll('.nav-ico')].map(s => getComputedStyle(s).strokeWidth))],
    ikonStr: [...nav.querySelectorAll('.nav-ico use')].map(u => { const b = u.getBBox(); return [+b.width.toFixed(2), +b.height.toFixed(2)]; }),
    kuttet: tabs.filter(t => { const l = t.querySelector('.tab-lbl'); return l.scrollWidth > l.clientWidth + 0.5; }).map(t => t.textContent.trim()),
    tabStr: tabs.map(t => { const b = t.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; }), navn: tabs.map(t => t.textContent.trim()) }; };

const browser = await chromium.launch(); const bilder = [];
for (const tema of ['dark', 'light']) for (const [bredde, hoyde, sa] of [[320, 568, 0], [375, 812, 34]]) {
  const T = `${bredde} ${tema === 'dark' ? 'mørk' : 'lys'}`;
  const d = await apneDashbord(browser, { bredde, hoyde, tema, mock: { fdd: null }, lagring: { 'bhq-varsel-kort': 'ferdig' } });
  const p = d.page, cdp = await d.ctx.newCDPSession(p); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: sa, left: 0, right: 0 } });
  await p.waitForTimeout(1200);
  for (const [i, fane] of FANER.entries()) {
    await p.click(`.bunn-nav .tab[data-panel="${fane}"]`); await p.waitForTimeout(450);
    const m = await p.evaluate(MAAL), id = `${T} · ${fane}`;
    if (i === 0) {
      // Ingen del av menyen (rammen, pillen, fanene, ikonene, prikken) nærmere skjermkanten enn grensen (Henrik 21.12.2026: 18 px med hjemlinje, 12 px uten).
      const naermest = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.bunn-nav, .bunn-nav *')].filter(e => e.getClientRects().length).map(e => innerHeight - e.getBoundingClientRect().bottom)));
      // Med hjemlinje (iPhone): ≥ 18 px. Uten: 12 px, som rammen (Henriks spesifikasjon «12 px ellers»).
      sjekk(sa ? naermest >= 18 : naermest >= 12, `${T}: ingen del av menyen under ${sa ? 18 : 12} px fra kanten (nærmest ${Math.round(naermest * 10) / 10} px)`, String(naermest));
      sjekk(m.venstre === 12 && m.hoyre === 12 && m.bunn === Math.max(12, sa - 16) && m.hoyde === 64 && m.radius === '24px', `${T}: svevende, 12 px fra sidene, ${Math.max(12, sa - 16)} px fra bunnen, 64 høy, radius 24`, JSON.stringify(m));
      sjekk(tema === 'dark' ? (m.flate === 'rgb(31, 31, 31)' && m.kant === 'rgb(48, 48, 48)' && !m.blur) : (m.flate === 'rgb(255, 255, 255)' && m.kant === 'rgb(226, 226, 226)' && !m.blur), `${T}: flate og kant`, `${m.flate} ${m.kant} blur=${m.blur}`);
      sjekk(m.skygge, `${T}: skygge`);
      // De nye ikonene har ulik form (Vekst 18×10, Konto 16×17); Oversikt skal være like stor som de største av dem (18 px i den lengste retningen).
      const lengst = ([w, h]) => Math.max(w, h), nyeMaks = Math.max(...m.ikonStr.slice(1).map(lengst));
      sjekk(m.strek.length === 1 && m.strek[0] === '1.9px' && Math.abs(lengst(m.ikonStr[0]) - nyeMaks) <= 0.5, `${T}: ikonene strek 1,9, Oversikt like stor som de nye (${nyeMaks} px)`, JSON.stringify({ strek: m.strek, ikonStr: m.ikonStr }));
      sjekk(!m.kuttet.length && JSON.stringify(m.navn) === JSON.stringify(['Oversikt', 'Vekst', 'Tjenester', 'Din side', 'Konto']), `${T}: navnene får plass`, JSON.stringify(m));
      sjekk(m.tabStr.every(([w, h]) => w >= 44 && h >= 44), `${T}: hver fane minst 44 × 44 (hele fanen er trykkflaten)`, JSON.stringify(m.tabStr));
      sjekk(m.overgang === '0.26s transform', `${T}: pillens overgang er bare transform, 260 ms`, m.overgang);
    }
    sjekk(m.pilleDekker && m.pille === (tema === 'dark' ? 'rgb(54, 54, 54)' : 'rgb(236, 236, 236)'), `${id}: pillen står bak valgt fane`, JSON.stringify({ pille: m.pille, dekker: m.pilleDekker }));
    sjekk(!m.blaa && m.andreFarger.length === 1, `${id}: ingen blå i menyen, de andre fanene dempet`, JSON.stringify({ aktiv: m.aktivFarge, andre: m.andreFarger }));
    // Siste innhold over menyen (rullet helt ned).
    const luft = await p.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); const nav = document.querySelector('.bunn-nav').getBoundingClientRect().top;
      const panel = document.querySelector('.panel.active, .panel:not([hidden])'); let maks = 0;
      for (const e of document.querySelectorAll('#' + aktivtPanel() + ' *')) { if (!e.checkVisibility() || !e.getClientRects().length) continue; const b = e.getBoundingClientRect(); if (b.height && getComputedStyle(e).position !== 'fixed') maks = Math.max(maks, b.bottom); }
      return Math.round(nav - maks); });
    sjekk(luft >= 0, `${id}: siste innhold over menyen (${luft} px)`, String(luft));
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(150);
    const fil = path.join(UT, `TESTDATA-${fane}-${bredde}-${tema}.png`);
    if (sa) await p.evaluate(sa => { const s = document.createElement('div'); s.id = 'saStripe'; s.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${sa}px;background:repeating-linear-gradient(45deg,rgba(255,0,80,.25) 0 6px,transparent 6px 12px);z-index:99999;pointer-events:none`; document.body.appendChild(s); }, sa);
    await p.screenshot({ path: fil, clip: { x: 0, y: hoyde - 200, width: bredde, height: 200 } }); bilder.push({ fil, tekst: id });
    await p.evaluate(() => { const s = document.getElementById('saStripe'); if (s) s.remove(); });
  }
  sjekk(!d.feil.length, `${T}: ingen JS-feil`, d.feil.join(' | ')); sjekk(d.m.prod === 0, `${T}: ingen kall mot prod`);
  await d.ctx.close();
}
// ── Ved lasting rett på #konto: pillen står på Konto uten å gli dit ──
{ const d = await apneDashbord(browser, { bredde: 375, hoyde: 812, tema: 'dark', hash: '#konto', mock: { fdd: null } });
  const m = await d.page.evaluate(() => new Promise(ok => { const pille = document.querySelector('.bunn-nav-pille'), x0 = pille.getBoundingClientRect().left; const anim = pille.getAnimations().length;
    requestAnimationFrame(() => ok({ x0, x1: pille.getBoundingClientRect().left, anim, konto: document.querySelector('.bunn-nav .tab[data-panel="abonnement"]').getBoundingClientRect().left })); }));
  sjekk(m.anim === 0 && Math.abs(m.x0 - m.x1) < 0.5 && Math.abs(m.x1 - m.konto) < 1.5, 'lasting rett på #konto: pillen står på Konto uten å gli', JSON.stringify(m));
  await d.ctx.close(); }
// ── Redusert bevegelse: ingen hopp, ingen overgang ──
{ const d = await apneDashbord(browser, { bredde: 375, hoyde: 812, tema: 'dark', mock: { fdd: null }, ctxOpt: { reducedMotion: 'reduce' } });
  await d.page.waitForTimeout(800);
  const o = await d.page.evaluate(() => getComputedStyle(document.querySelector('.bunn-nav-pille')).transitionDuration + ' / ' + getComputedStyle(document.querySelector('.bunn-nav .tab')).transitionDuration);
  sjekk(/^0s \/ 0s$/.test(o), 'redusert bevegelse: fargen bytter uten overgang', o);
  const a = await d.page.evaluate(() => { document.querySelector('.bunn-nav .tab[data-panel="tjenester"]').click(); const p = document.querySelector('.bunn-nav-pille'), t = document.querySelector('.bunn-nav .tab[data-panel="tjenester"]');
    return { pille: p.getAnimations().length, ikon: t.querySelector('.nav-ico').getAnimations().length, staar: Math.abs(p.getBoundingClientRect().left - t.getBoundingClientRect().left) < 1.5 }; });
  sjekk(a.pille === 0 && a.ikon === 0 && a.staar, 'redusert bevegelse: pillen står straks på den nye fanen', JSON.stringify(a));
  await d.ctx.close(); }
// ── Bevegelsen, målt i hvert bilde ──
{ const d = await apneDashbord(browser, { bredde: 375, hoyde: 812, tema: 'dark', mock: { fdd: null } });
  await d.page.waitForTimeout(1200);
  const kurve = await d.page.evaluate(() => { const c = getComputedStyle(document.querySelector('.bunn-nav-pille')), t = getComputedStyle(document.querySelector('.bunn-nav .tab')); return [c.transitionTimingFunction, t.transitionProperty, t.transitionDuration].join(' | '); });
  sjekk(kurve === 'cubic-bezier(0.32, 0.72, 0, 1) | color | 0.18s', 'kurven er cubic-bezier(.32,.72,0,1); fanen bytter bare farge, 180 ms', kurve);
  // trykk: [[fane, ms etter start], …]. Gir pillens x og bredde/høyde, og plassen til ikoner og tekst, for hvert bilde.
  const spor = (fra, trykk, tung = 0) => d.page.evaluate(([fra, trykk, tung]) => new Promise(ok => {
    const tab = p => document.querySelector(`.bunn-nav .tab[data-panel="${p}"]`), pille = document.querySelector('.bunn-nav-pille');
    const ro = () => JSON.stringify([...document.querySelectorAll('.bunn-nav .nav-ico, .bunn-nav .tab-lbl')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(v => +v.toFixed(2)); }));
    tab(fra).click(); setTimeout(() => { const x = [], str = new Set(), faner = new Set([ro()]), org = window.apneFane; let forTung = null;
      if (tung) window.apneFane = id => { window.apneFane = org; forTung = pille.getAnimations().length; const s = performance.now(); while (performance.now() - s < tung); org(id); };
      const t0 = performance.now(); trykk.forEach(([p, ms]) => ms ? setTimeout(() => tab(p).click(), ms) : tab(p).click());
      (function f() { const r = pille.getBoundingClientRect(); x.push(+r.x.toFixed(2)); str.add(r.width.toFixed(2) + 'x' + r.height.toFixed(2)); faner.add(ro());
        if (performance.now() - t0 < 700 + tung) requestAnimationFrame(f); else ok({ x, str: [...str], faner: faner.size, maal: +tab(trykk.at(-1)[0]).getBoundingClientRect().x.toFixed(2), panel: aktivtPanel(), forTung }); })(); }, 700); }), [fra, trykk, tung]);
  for (const [fra, til, navn] of [['oversikt', 'vekst', 'kort'], ['oversikt', 'abonnement', 'lang'], ['abonnement', 'oversikt', 'lang tilbake'], ['design', 'tjenester', 'fra Din side']]) {
    const m = await spor(fra, [[til, 0]]), r = Math.sign(m.maal - m.x[0]);
    sjekk(m.x.every((v, k) => !k || (v - m.x[k - 1]) * r >= -0.05) && m.x.every(v => (m.maal - v) * r >= -0.6) && Math.abs(m.x.at(-1) - m.maal) < 0.6 && new Set(m.x).size > 4, `${navn}: glir rett til målet, aldri forbi eller tilbake`, JSON.stringify(m));
    sjekk(m.str.length === 1, `${navn}: pillen har samme størrelse hele veien`, m.str.join(' ')); sjekk(m.faner === 1, `${navn}: ikoner og tekst står i ro`, m.faner);
    sjekk(m.panel === til, `${navn}: riktig fane åpnet`, m.panel); }
  // Snur midt i: Konto, så Vekst etter 110 ms. Største steg mellom to bilder skal ikke være et hopp (> 45 % av hele veien).
  { const m = await spor('oversikt', [['abonnement', 0], ['vekst', 110]]), steg = Math.max(...m.x.slice(1).map((v, k) => Math.abs(v - m.x[k]))), topp = Math.max(...m.x);
    sjekk(topp > m.maal + 20 && steg < 130 && Math.abs(m.x.at(-1) - m.maal) < 0.6 && m.panel === 'vekst', 'raske trykk: snur derfra den er, lander på siste fane', JSON.stringify({ topp, steg, slutt: m.x.at(-1), maal: m.maal, panel: m.panel })); }
  // Tre trykk i samme øyeblikk: bare den siste fanen åpnes.
  { const m = await spor('oversikt', [['vekst', 0], ['tjenester', 0], ['abonnement', 0]]); sjekk(m.panel === 'abonnement' && Math.abs(m.x.at(-1) - m.maal) < 0.6, 'tre trykk på rad: siste fane vinner', m.panel); }
  // Tung fane (300 ms blokkering): pillen er alt i gang når tegningen begynner, så nettleserens kompositor glir videre.
  { const m = await spor('oversikt', [['tjenester', 0]], 300); sjekk(m.forTung === 1 && m.panel === 'tjenester' && Math.abs(m.x.at(-1) - m.maal) < 0.6, 'tung fane: pillen har startet før fanen tegnes', JSON.stringify({ forTung: m.forTung, panel: m.panel })); }
  sjekk(!d.feil.length, 'bevegelsen: ingen JS-feil', d.feil.join(' | '));
  await d.ctx.close(); }
await lagArk(browser, { tittel: 'Bunnmenyen (valg A) — hver fane valgt, 320 og 375, mørk og lys', bilder, ut: path.join(UT, 'ARK-bunnmeny.png'), kolonner: 5, bredde: 2200,
  merknad: 'TESTDATA — mocket API. Rosa stripe på 375 = iPhone-kanten (emulert, 34 px).' });
await browser.close(); stoppServer();
ferdig();

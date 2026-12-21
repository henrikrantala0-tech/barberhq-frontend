// tools/render/bunnmeny.mjs — den svevende bunnmenyen på mobil, valg A fra Henriks skisse (21.12.2026).
//   node tools/render/bunnmeny.mjs
// 320 × 568 og 375 × 812 (iPhone-kant 34 px emulert på 375), mørk og lys, hver fane valgt. Sjekker (exit 1 ved avvik):
//   · menyen: 12 px fra sidene, bunnen = max(12 px, iPhone-kanten) over vinduets bunn, 64 px høy, radius 24; flate/kant per tema
//     (mørk rgba(22,22,22,.92) + uskarphet, kant #2a2a2a; lys #fff, kant #e2e2e2), skygge
//   · valgt fane: grå pille bak (mørk #2a2a2a, lys #ececec) som dekker fanen; tekst og ikon i --ink; de andre dempet (--mut);
//     INGEN blå i menyen (ingen farge der blå-kanalen dominerer)
//   · pillen glir med transform på 280 ms ved fanebytte; redusert bevegelse → ingen overgang; ved lasting (også rett på #konto) står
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
      sjekk(m.venstre === 12 && m.hoyre === 12 && m.bunn === Math.max(12, sa) && m.hoyde === 64 && m.radius === '24px', `${T}: svevende, 12 px fra sidene, ${Math.max(12, sa)} px fra bunnen, 64 høy, radius 24`, JSON.stringify(m));
      sjekk(tema === 'dark' ? (m.flate === 'rgba(22, 22, 22, 0.92)' && m.kant === 'rgb(42, 42, 42)' && m.blur) : (m.flate === 'rgb(255, 255, 255)' && m.kant === 'rgb(226, 226, 226)'), `${T}: flate og kant`, `${m.flate} ${m.kant} blur=${m.blur}`);
      sjekk(m.skygge, `${T}: skygge`);
      // De nye ikonene har ulik form (Vekst 18×10, Konto 16×17); Oversikt skal være like stor som de største av dem (18 px i den lengste retningen).
      const lengst = ([w, h]) => Math.max(w, h), nyeMaks = Math.max(...m.ikonStr.slice(1).map(lengst));
      sjekk(m.strek.length === 1 && m.strek[0] === '1.9px' && Math.abs(lengst(m.ikonStr[0]) - nyeMaks) <= 0.5, `${T}: ikonene strek 1,9, Oversikt like stor som de nye (${nyeMaks} px)`, JSON.stringify({ strek: m.strek, ikonStr: m.ikonStr }));
      sjekk(!m.kuttet.length && JSON.stringify(m.navn) === JSON.stringify(['Oversikt', 'Vekst', 'Tjenester', 'Din side', 'Konto']), `${T}: navnene får plass`, JSON.stringify(m));
      sjekk(m.tabStr.every(([w, h]) => w >= 44 && h >= 44), `${T}: hver fane minst 44 × 44 (hele fanen er trykkflaten)`, JSON.stringify(m.tabStr));
      sjekk(/0\.28s/.test(m.overgang) && /transform/.test(m.overgang), `${T}: pillen glir med transform på 280 ms`, m.overgang);
    }
    sjekk(m.pilleDekker && m.pille === (tema === 'dark' ? 'rgb(42, 42, 42)' : 'rgb(236, 236, 236)'), `${id}: pillen står bak valgt fane`, JSON.stringify({ pille: m.pille, dekker: m.pilleDekker }));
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
// ── Redusert bevegelse: ingen overgang ──
{ const d = await apneDashbord(browser, { bredde: 375, hoyde: 812, tema: 'dark', mock: { fdd: null }, ctxOpt: { reducedMotion: 'reduce' } });
  await d.page.waitForTimeout(800);
  const o = await d.page.evaluate(() => getComputedStyle(document.querySelector('.bunn-nav-pille')).transitionDuration + ' / ' + getComputedStyle(document.querySelector('.bunn-nav .tab')).transitionDuration);
  sjekk(/^0s \/ 0s$/.test(o), 'redusert bevegelse: pillen og fargen bytter uten overgang', o);
  await d.ctx.close(); }
// ── Animasjonen: midt i glidningen står pillen mellom fanene ──
{ const d = await apneDashbord(browser, { bredde: 375, hoyde: 812, tema: 'dark', mock: { fdd: null } });
  await d.page.waitForTimeout(1200);
  const m = await d.page.evaluate(() => new Promise(ok => { const pille = document.querySelector('.bunn-nav-pille'), x0 = pille.getBoundingClientRect().left;
    document.querySelector('.bunn-nav .tab[data-panel="abonnement"]').click();
    setTimeout(() => { const midt = pille.getBoundingClientRect().left; setTimeout(() => ok({ x0, midt, slutt: pille.getBoundingClientRect().left }), 400); }, 120); }));
  sjekk(m.midt > m.x0 + 5 && m.midt < m.slutt - 5, 'fanebytte: pillen glir (midt i overgangen mellom fanene)', JSON.stringify(m));
  await d.ctx.close(); }
await lagArk(browser, { tittel: 'Bunnmenyen (valg A) — hver fane valgt, 320 og 375, mørk og lys', bilder, ut: path.join(UT, 'ARK-bunnmeny.png'), kolonner: 5, bredde: 2200,
  merknad: 'TESTDATA — mocket API. Rosa stripe på 375 = iPhone-kanten (emulert, 34 px).' });
await browser.close(); stoppServer();
ferdig();

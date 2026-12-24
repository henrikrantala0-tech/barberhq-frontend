// tools/render/popup-plassering.mjs — alle popup-er i dashbordet står der de skal (20.12.2026).
//   node tools/render/popup-plassering.mjs            (BARE=navn,navn for feilsøking)
// Hver melding, hvert banner og hvert ark vises med ekte trykk der det går (ellers slik koden selv viser den), på 320 × 568 og
// 375 × 812, i mørk og lys. iPhone-kanten emuleres (CDP Emulation.setSafeAreaInsetsOverride: 34 px nederst på 375, 0 på 320 = SE).
// Sjekker (exit 1 ved avvik):
//   · MELDINGER (toast/banner, ikke modale): hele boksen innenfor skjermen, over iPhone-kanten, ikke over bunnmenyen, og ikke over
//     en knapp i fast UI (bunnmenyen, arket i Enkeltdager, statuslinja) — innhold som ruller bak, er lov.
//   · ARK og DIALOGER (modale): hver knapp, lenke og felt i dem kan nås: rullet fram (nærmeste rullbare forelder) ligger den
//     innenfor skjermen, over iPhone-kanten, og et trykk midt på treffer den (ingenting ligger over).
//   · KORT i flyten (varsler, hjemskjerm, momentum): innenfor skjermbredden.
// Skjermbilder → .render-ut/popup-plassering/ + ARK-popup-plassering.png (alle på ett ark).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { apneDashbord, stoppServer } from './fixtures/dashbord-full.mjs';
import { lagArk } from './fixtures/ark.mjs';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const UT = path.resolve(import.meta.dirname, '../../.render-ut/popup-plassering'); fs.mkdirSync(UT, { recursive: true });
const BARE = (process.env.BARE || '').split(',').filter(Boolean);
const fane = (p, id) => p.evaluate(id => { switchPanel(id); scrollTo(0, 0); }, id).then(() => p.waitForTimeout(500));
const aapneAcc = (p, sel) => p.evaluate(s => { const h = document.querySelector(s + ' .acc-head'); if (h && h.getAttribute('aria-expanded') !== 'true') h.click(); }, sel).then(() => p.waitForTimeout(350));
const synlig = (p, sel, ms = 8000) => p.waitForFunction(s => { const e = document.querySelector(s); return e && e.checkVisibility() && e.getBoundingClientRect().height > 0; }, sel, { timeout: ms });
const vist = (p, sel) => p.waitForFunction(s => { const e = document.querySelector(s); return e && e.checkVisibility() && +getComputedStyle(e).opacity > .95 && e.getAnimations().every(a => a.playState !== 'running'); }, sel, { timeout: 8000 });

// type: melding | ark | kort. rot = elementet som måles. foer = gjør klar og vis.
const POPUPER = [
  // ── Meldinger ──
  { navn: 'toast-lenke-kopiert', type: 'melding', rot: '#toast', foer: async p => { await fane(p, 'oversikt'); await p.evaluate(() => showToast('Lenke kopiert')); await vist(p, '#toast'); } },
  { navn: 'toast-i-tjenester', type: 'melding', rot: '#toast', foer: async p => { await fane(p, 'tjenester'); await p.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); showToast('Lagret'); }); await vist(p, '#toast'); } },
  { navn: 'lagt-til-booking', type: 'melding', rot: '#bkLagtTil', foer: async p => { await fane(p, 'oversikt'); await p.evaluate(() => { const t = document.getElementById('bkLagtTil'); t.hidden = false; t.querySelector('strong') && (t.querySelector('strong').textContent = 'Bookingen er lagt til'); }); await vist(p, '#bkLagtTil'); } },
  { navn: 'lagt-til-booking-over-kalender', type: 'melding', rot: '#bkLagtTil', foer: async p => { await fane(p, 'oversikt'); await p.click('#calOpenUpcoming'); await synlig(p, '#calOverlay .cal-block');
      await p.evaluate(() => { const t = document.getElementById('bkLagtTil'); t.classList.add('over-kal'); t.hidden = false; }); await vist(p, '#bkLagtTil'); } },
  { navn: 'enkeltdager-lagret', type: 'melding', rot: '#edToast', foer: async p => { await fane(p, 'tjenester'); await synlig(p, '#edGrid .ed-dag');
      await p.evaluate(() => { const d = [...document.querySelectorAll('#edGrid .ed-dag')].filter(x => !x.disabled && !x.classList.contains('forbi')); (d[10] || d[0]).scrollIntoView({ block: 'center' }); (d[10] || d[0]).click(); });
      await synlig(p, '#edArk'); await p.waitForTimeout(300);
      await p.evaluate(() => { const t = document.getElementById('edToast'); document.getElementById('edToastTekst').textContent = 'Lagret'; document.getElementById('edAngre').hidden = false; t.hidden = false; requestAnimationFrame(() => t.classList.add('inn')); });
      await vist(p, '#edToast'); } },
  { navn: 'story-lagret', type: 'melding', rot: '.pk-toast', foer: async p => { await fane(p, 'vekst'); await p.click('#storyOpen'); await synlig(p, '#storyOverlay'); await p.waitForTimeout(400);
      await p.evaluate(() => { const t = document.createElement('div'); t.className = 'pk-toast'; t.setAttribute('role', 'status');
        t.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6L9 17l-5-5"/></svg><span>Lagret</span>'; document.body.appendChild(t); requestAnimationFrame(() => t.classList.add('inn')); });
      await vist(p, '.pk-toast'); } },
  { navn: 'din-side-klarte-ikke-aa-lagre', type: 'melding', rot: '#dv2Status', foer: async p => { await fane(p, 'design'); await synlig(p, '#dv2Steg button[data-steg]');
      await p.evaluate(() => { const s = document.getElementById('dv2Status'); s.textContent = 'Klarte ikke å lagre. Prøv igjen.'; s.className = 'dv2-status feil'; }); await vist(p, '#dv2Status'); } },
  { navn: 'ny-versjon', type: 'melding', rot: '#nyVersjon', foer: async p => { await fane(p, 'oversikt'); await p.evaluate(() => { document.getElementById('nyVersjon').hidden = false; scrollTo(0, 0); }); await vist(p, '#nyVersjon'); } },
  // ── Ark og dialoger (ekte åpnere, som tools/render/dialoger.mjs) ──
  { navn: 'kalender', type: 'ark', rot: '#calOverlay', foer: async p => { await fane(p, 'oversikt'); await p.click('#calOpenUpcoming'); await synlig(p, '#calOverlay .cal-block'); } },
  { navn: 'bookingdetaljer', type: 'ark', rot: '#bkDetailBackdrop .bk-detail', foer: async p => { await fane(p, 'oversikt'); await p.click('#calOpenUpcoming'); await synlig(p, '#calOverlay .cal-block');
      await p.evaluate(() => { const b = [...document.querySelectorAll('#calOverlay .cal-block')].pop(); b.scrollIntoView({ block: 'center' }); b.click(); }); await synlig(p, '#bkDetailBackdrop .bk-detail'); await p.waitForTimeout(300); } },
  { navn: 'fjern-timen-bekreft', type: 'ark', rot: '#bkDetailBackdrop .bk-detail', foer: async p => { await fane(p, 'oversikt'); await p.click('#calOpenUpcoming'); await synlig(p, '#calOverlay .cal-block');
      await p.evaluate(() => { const b = [...document.querySelectorAll('#calOverlay .cal-block')].pop(); b.scrollIntoView({ block: 'center' }); b.click(); }); await synlig(p, '#bkDetailBackdrop .bk-avlys');
      await p.click('#bkDetailBackdrop .bk-avlys'); await synlig(p, '.bk-avlys-bekreft'); await p.waitForTimeout(300); } },
  { navn: 'timen-er-fjernet', type: 'ark', rot: '#bkDetailBackdrop .bk-detail', foer: async p => { await fane(p, 'oversikt'); await p.click('#calOpenUpcoming'); await synlig(p, '#calOverlay .cal-block');
      await p.evaluate(() => { const b = [...document.querySelectorAll('#calOverlay .cal-block')].pop(); b.scrollIntoView({ block: 'center' }); b.click(); }); await synlig(p, '#bkDetailBackdrop .bk-avlys');
      await p.click('#bkDetailBackdrop .bk-avlys'); await synlig(p, '.bk-avlys-bekreft');
      await p.evaluate(() => { const k = [...document.querySelectorAll('.bk-avlys-bekreft .at-bekr-knapper button')]; (k.find(b => /fjern/i.test(b.textContent)) || k[0]).click(); });
      await synlig(p, '.bk-avlyst-ok'); await p.waitForTimeout(300); } },
  { navn: 'legg-til-booking', type: 'ark', rot: '#bkNyBackdrop', foer: async p => { await fane(p, 'oversikt'); await p.click('#upLeggTil'); await synlig(p, '#bkNyBackdrop'); await p.waitForTimeout(300); } },
  { navn: 'pauser', type: 'ark', rot: '#pauseBackdrop', foer: async p => { await fane(p, 'tjenester'); await p.click('#pauseBtn'); await synlig(p, '#pauseBackdrop'); await p.waitForTimeout(300); } },
  { navn: 'tjenestearket', type: 'ark', rot: '#tjArk', foer: async p => { await fane(p, 'tjenester'); await p.click('.tj-rad .tj-knapp[data-tj="rediger"]'); await synlig(p, '#tjArk'); await p.waitForTimeout(300); } },
  { navn: 'varierer-bekreft', type: 'ark', rot: '#atBekreft', foer: async p => { await fane(p, 'tjenester'); await p.click('#atModus [data-modus="varierer"]'); await synlig(p, '#atBekreft'); await p.waitForTimeout(500); } },
  { navn: 'arbeidstider-varsel', type: 'ark', rot: '#htBekreft', foer: async p => { let n = 0; await fane(p, 'tjenester');   // 12 timer utenfor: lista skal rulle, knappene stå synlige
      await p.route('**/api/dashboard/hours', r => r.request().method() === 'PUT' ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, dry_run: true, berorte: n++ % 2 ? [] : Array.from({ length: 12 }, (_, i) => ({ id: 'x' + i, name: 'Kristoffer Alexander Østensen-Grimstad', service: 'Skinfade', dato: '2027-01-08', start: '2027-01-08T16:30:00Z', end: '2027-01-08T17:00:00Z' })) }) }) : r.fallback());
      await p.click('#saveHours'); await synlig(p, '#htBekreft'); await p.waitForTimeout(400); } },
  { navn: 'enkeltdager-arket', type: 'ark', rot: '#edArk', foer: async p => { await fane(p, 'tjenester'); await synlig(p, '#edGrid .ed-dag');
      await p.evaluate(() => { const d = [...document.querySelectorAll('#edGrid .ed-dag')].filter(x => !x.disabled && !x.classList.contains('forbi')); (d[10] || d[0]).scrollIntoView({ block: 'center' }); (d[10] || d[0]).click(); });
      await synlig(p, '#edArk'); await p.waitForTimeout(400); } },
  { navn: 'meld-fra', type: 'ark', rot: '#meldArk', foer: async p => { await fane(p, 'abonnement'); await p.click('#meldFraApne'); await synlig(p, '#meldArk'); await p.waitForTimeout(300); } },
  { navn: 'anmeldelser', type: 'ark', rot: '#anmBackdrop', foer: async p => { await fane(p, 'vekst'); await p.click('#anmRad'); await synlig(p, '#anmBackdrop'); await p.waitForTimeout(400); } },
  { navn: 'lag-story', type: 'ark', rot: '#storyOverlay', foer: async p => { await fane(p, 'vekst'); await p.click('#storyOpen'); await synlig(p, '#storyOverlay'); await p.waitForTimeout(600); } },
  { navn: 'verving-send', type: 'ark', rot: '#vervModal', foer: async p => { await fane(p, 'vekst'); await aapneAcc(p, '#accVerv'); await synlig(p, '#vervSendList .verv-btn:not([disabled])');
      await p.click('#vervSendList .verv-btn:not([disabled])'); await synlig(p, '#vervModal'); await p.waitForTimeout(300); } },
  // ── Kort i flyten ──
  { navn: 'momentum', type: 'kort', rot: '#momentumCard', foer: async p => { await fane(p, 'vekst'); await synlig(p, '#momentumCard', 4000).catch(() => {}); await p.evaluate(() => { const e = document.getElementById('momentumCard'); if (e) e.scrollIntoView({ block: 'center' }); }); } },
  { navn: 'varsel-kort', type: 'kort', rot: '#varselKort', foer: async p => { await fane(p, 'oversikt'); await p.evaluate(() => { const e = document.getElementById('varselKort'); e.hidden = false; e.scrollIntoView({ block: 'center' }); }); } },
  { navn: 'hjemskjerm-kort', type: 'kort', rot: '#hsKort', foer: async p => { await fane(p, 'oversikt'); await p.evaluate(() => { const e = document.getElementById('hsKort'); e.hidden = false; e.scrollIntoView({ block: 'center' }); }); } },
];

// Målingen, i siden. sa = iPhone-kanten nederst (px).
const MAAL = ({ rot, type, sa }) => {
  const el = document.querySelector(rot); if (!el || !el.checkVisibility()) return { finnes: false };
  const vw = innerWidth, vh = innerHeight, R = e => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
  const navn = e => e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + (e.textContent.trim() ? ' «' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 24) + '»' : '');
  const snitt = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  const r = R(el), avvik = [];
  // Bunnmenyen teller bare når den faktisk er øverst (et overlegg som kalenderen ligger over den).
  const nav = document.querySelector('.bunn-nav'), navR0 = nav && nav.checkVisibility() ? R(nav) : null;
  const navTopp = navR0 && (() => { el.style.visibility = 'hidden'; const h = document.elementFromPoint(Math.round(vw / 2), Math.min(vh - 1, navR0.t + Math.round(navR0.h / 2))); el.style.visibility = ''; return h && nav.contains(h); })();
  const navR = navTopp ? navR0 : null;
  if (type === 'kort') { if (r.l < 0 || r.r > vw) avvik.push(`utenfor skjermbredden (${r.l}–${r.r} av ${vw})`); return { finnes: true, r, avvik }; }
  if (type === 'melding') {
    if (r.l < 0 || r.r > vw || r.t < 0 || r.b > vh) avvik.push(`utenfor skjermen (${JSON.stringify(r)}, vindu ${vw}×${vh})`);
    if (r.b > vh - sa) avvik.push(`under iPhone-kanten (bunn ${r.b} > ${vh - sa})`);
    if (navR && snitt({ ...r, b: r.b - 1 }, navR)) avvik.push(`over bunnmenyen (bunn ${r.b}, menyen fra ${navR.t})`);
    // Knapper i FAST UI (bunnmenyen, arket i Enkeltdager, Din side-statuslinja/baren) som meldingen ligger over.
    el.style.visibility = 'hidden';   // det som ligger UNDER meldingen: er det øverst, eller dekket av et overlegg?
    const fast = [...document.querySelectorAll('button,a[href],input,select,[role=button],[role=tab]')].filter(k => !el.contains(k) && k.checkVisibility() && (() => { const kr = k.getBoundingClientRect(), h = document.elementFromPoint(Math.min(vw - 1, Math.max(0, kr.left + kr.width / 2)), Math.min(vh - 1, Math.max(0, kr.top + kr.height / 2))); return h && k.contains(h); })() && (() => { for (let x = k; x; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'fixed' || p === 'sticky') return true; } return false; })());
    el.style.visibility = '';
    const dekker = fast.filter(k => { const kr = R(k); return kr.w > 0 && snitt(r, kr); }).map(navn);
    if (dekker.length) avvik.push('dekker knapper: ' + dekker.join(', '));
    return { finnes: true, r, avvik };
  }
  return { finnes: true, r, avvik };
};
// Ark: hver kontroll rulles fram og måles for seg.
async function maalArk(page, rot, sa) {
  const n = await page.evaluate(rot => { const d = document.querySelector(rot); if (!d) return 0; const k = [...d.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=checkbox],[role=radio],[role=switch]')].filter(x => x.checkVisibility());
    k.forEach((x, i) => x.setAttribute('data-pp', i)); return k.length; }, rot);
  const avvik = [];
  for (let i = 0; i < n; i++) {
    const m = await page.evaluate(([i, sa]) => { const k = document.querySelector(`[data-pp="${i}"]`); if (!k || !k.checkVisibility()) return null;
      k.scrollIntoView({ block: 'center', inline: 'nearest' }); const r = k.getBoundingClientRect(); if (!r.width || !r.height) return null;   // rull så langt det går (som en bruker), ikke bare til kanten
      const vw = innerWidth, vh = innerHeight, cx = Math.min(Math.max(r.left + r.width / 2, 1), vw - 1), cy = Math.min(Math.max(r.top + r.height / 2, 1), vh - 1);
      const h = document.elementFromPoint(cx, cy), navn = (k.id ? '#' + k.id : k.tagName.toLowerCase() + (typeof k.className === 'string' && k.className.trim() ? '.' + k.className.trim().split(/\s+/)[0] : '')) + (k.textContent.trim() ? ' «' + k.textContent.trim().replace(/\s+/g, ' ').slice(0, 22) + '»' : '');
      const ut = [];
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) ut.push(`${navn} utenfor skjermen (${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)})`);
      else if (r.bottom > vh - sa + 1) ut.push(`${navn} under iPhone-kanten (bunn ${Math.round(r.bottom)} > ${vh - sa})`);
      else if (!h || !(h === k || k.contains(h) || h.contains(k) && h.tagName === 'LABEL' || h.closest('label') === k.closest('label') && k.closest('label'))) ut.push(`${navn} dekket av ${h ? (h.id ? '#' + h.id : h.tagName.toLowerCase() + '.' + (typeof h.className === 'string' ? h.className.split(' ')[0] : '')) : 'ingenting'}`);
      return ut; }, [i, sa]);
    if (m) avvik.push(...m);
  }
  await page.evaluate(() => document.querySelectorAll('[data-pp]').forEach(x => x.removeAttribute('data-pp')));
  return avvik;
}

const browser = await chromium.launch(); const bilder = [];
for (const tema of ['dark', 'light']) for (const [bredde, hoyde, sa] of [[320, 568, 0], [375, 812, 34]]) {
  for (const P of POPUPER) {
    if (BARE.length && !BARE.includes(P.navn)) continue;
    const id = `${P.navn} ${bredde} ${tema === 'dark' ? 'mørk' : 'lys'}`;
    const d = await apneDashbord(browser, { bredde, hoyde, tema, lagring: { 'bhq-varsel-kort': 'ferdig' } });
    const cdp = await d.ctx.newCDPSession(d.page); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: sa, left: 0, right: 0 } });
    try {
      await d.page.waitForTimeout(800); await P.foer(d.page);
      const fil = path.join(UT, `TESTDATA-${P.navn}-${bredde}-${tema}.png`);
      await d.page.screenshot({ path: fil }); bilder.push({ fil, tekst: id });
      const m = await d.page.evaluate(MAAL, { rot: P.rot, type: P.type, sa });
      if (!m.finnes) sjekk(false, `${id}: vises ikke`);
      else { const avvik = P.type === 'ark' ? await maalArk(d.page, P.rot, sa) : m.avvik; sjekk(!avvik.length, `${id}: står riktig`, avvik.join(' · ')); }
    } catch (e) { sjekk(false, `${id}: kunne ikke vises`, String(e.message).split('\n')[0]); }
    // KJENT, backend: story-malene (src/lib/infoStory.js, ledigeTimerStory.js) kaller document.fonts.load(getComputedStyle(ti).font) i iframen;
    // er fonten tom, avvises løftet, og try/catch fanger ikke det. Meldt i rapporten 20.12.2026 — fjern unntaket når backend har rettet.
    const feil = d.feil.filter(f => f !== "Could not resolve '' as a font.");
    sjekk(!feil.length, `${id}: ingen JS-feil`, feil.join(' | '));
    await d.ctx.close();
  }
}
if (bilder.length) await lagArk(browser, { tittel: 'Popup-er i dashbordet — 320 og 375, mørk og lys', bilder, ut: path.join(UT, 'ARK-popup-plassering.png'), kolonner: 8, bredde: 2600 });
await browser.close(); stoppServer();
ferdig();

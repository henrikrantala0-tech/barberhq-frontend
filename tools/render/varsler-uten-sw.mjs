// tools/render/varsler-uten-sw.mjs — dashbordet uten service worker (21.12.2026).
//   node tools/render/varsler-uten-sw.mjs
// Bakgrunn: varsler-koden leste navigator.serviceWorker uten vern. Der service worker er slått av (sandkasse, enkelte nettlesere/
// moduser) finnes egenskapen, men tilgangen KASTER — oppstarten stoppet med en sidefeil, og Konto → Varsler ble aldri tegnet.
// Service worker «av» etterlignes slik nettleseren gjør det: navigator.serviceWorker KASTER SecurityError (init-skript). Playwrights egen
// serviceWorkers:'block' er ikke brukbar her: hovedsiden har fortsatt service worker, og Playwrights skript kaster i sandkassede rammer.
// Notification.permission er «default» (ikke spurt) i begge kjøringene — headless Chromium sier ellers «denied» → «blokkert».
// Sjekker (Chromium, 320/375 × mørk/lys, service worker AV, varsler tilgjengelig fra backend):
//   · ingen sidefeil; · Konto → Varsler vises med «Denne nettleseren kan ikke vise varsler.» og UTEN «Skru på varsler»;
//   · resten av Konto er tegnet (Profil, Abonnement, SMS, Utseende, Hjelp, Logg ut); · varsel-kortet på Oversikt vises ikke;
//   · motprøve med service worker tillatt: «Skru på varsler» står, teksten om nettleseren gjør det ikke. Ingen kall mot prod.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { apneDashbord, stoppServer } from './fixtures/dashbord-full.mjs';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const UT = path.resolve(import.meta.dirname, '../../.render-ut/varsler-uten-sw'); fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const TEKST = 'Denne nettleseren kan ikke vise varsler.';
const les = p => p.evaluate(() => { const v = e => !!e && e.checkVisibility();
  const sek = id => v(document.getElementById(id));
  return { varsler: sek('kontoVarsler'), tekst: [...document.querySelectorAll('#varselAv [data-vs]')].filter(v).map(e => e.textContent.trim()),
    knapp: v(document.getElementById('varselPaa')), kort: v(document.getElementById('varselKort')),
    resten: { profil: sek('kontoKonto'), abonnement: sek('kontoAbonnement'), sms: sek('kontoSms'), utseende: sek('kontoUtseende'), hjelp: sek('kontoHjelp'), loggUt: sek('loggUt') } }; });

const b = await chromium.launch();
for (const [bredde, tema] of [[320, 'dark'], [375, 'light'], [375, 'dark']]) for (const sw of ['block', 'allow']) {
  const T = `${bredde} ${tema === 'dark' ? 'mørk' : 'lys'}, service worker ${sw === 'block' ? 'AV' : 'på'}`;
  const d = await apneDashbord(b, { bredde, hoyde: 812, tema, mock: { fdd: null, story: false }, 
    foerGoto: p => p.addInitScript(av => { const N = function () {}; Object.defineProperty(N, 'permission', { get: () => 'default' }); N.requestPermission = async () => 'default'; window.Notification = N;   // tillatelsen ikke spurt (headless sier ellers «denied»)
      if (av) Object.defineProperty(Navigator.prototype, 'serviceWorker', { configurable: true, get() { throw new DOMException('Service worker is disabled', 'SecurityError'); } }); }, sw === 'block') });
  const p = d.page; await p.waitForTimeout(1500);
  const kortO = await p.evaluate(() => { const k = document.getElementById('varselKort'); return !!k && k.checkVisibility(); });
  await p.evaluate(() => switchPanel('abonnement')); await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = document.getElementById('kontoVarsler'); if (s) s.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300);
  const m = await les(p);
  if (sw === 'block') {
    sjekk(m.varsler && m.tekst.length === 1 && m.tekst[0] === TEKST && !m.knapp, `${T}: Varsler sier «${TEKST}», ingen «Skru på varsler»`, JSON.stringify(m));
    sjekk(!kortO, `${T}: varsel-kortet på Oversikt vises ikke`);
    const fil = path.join(UT, `TESTDATA-varsler-uten-sw-${bredde}-${tema}.png`); await p.screenshot({ path: fil });
  } else sjekk(m.varsler && m.knapp && !m.tekst.includes(TEKST), `${T}: motprøve — «Skru på varsler» står, ingen tekst om nettleseren`, JSON.stringify(m));
  sjekk(Object.values(m.resten).every(Boolean), `${T}: resten av Konto er tegnet`, JSON.stringify(m.resten));
  sjekk(!d.feil.length, `${T}: ingen sidefeil`, d.feil.join(' | '));
  sjekk(d.m.prod === 0, `${T}: ingen kall mot prod`);
  await d.ctx.close();
}
await b.close(); stoppServer();
ferdig();

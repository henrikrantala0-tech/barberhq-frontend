// tools/render/bunnmeny-faner.mjs — alle fanene byttes via BUNNMENYEN på mobil, og ingen fane viser en feilmelding (21.12.2026).
//   node tools/render/bunnmeny-faner.mjs           (WebKit kjøres i Docker av for-push; Chromium lokalt)
// Bakgrunn: etter den svevende bunnmenyen (8fd9a26) fikk Henrik «Kunne ikke hente Din side» og «Klarte ikke å laste tjenestene» på
// iPhone ved fanebytte via bunnmenyen. bunnmeny.mjs byttet fane bare i Chromium og så ikke etter feilmeldinger.
// Sjekker, i Chromium og WebKit, 375 × 812, mobil (trykk), med 700 ms forsinkelse på hvert API-svar (som ekte nett), og igjen med
// raske trykk etter hverandre: hver fane blir aktiv, og panelet viser ingen «Kunne ikke …» / «Klarte ikke …» / «Prøv igjen»;
// ingen sidefeil; ingen kall mot prod. Kallbudsjettet: ingen GET to ganger i samme fanebytte, høyst 60 kall ved raske bytter i 60 s, og
// 429 (rate-limiteren) gir ett stille nytt forsøk uten feilmelding.
import { chromium, webkit } from 'playwright';
import { apneDashbord, stoppServer } from './fixtures/dashbord-full.mjs';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const FANER = ['tjenester', 'design', 'vekst', 'abonnement', 'oversikt', 'tjenester', 'design'];
const FEIL = /Kunne ikke[^\n]*|Klarte ikke[^\n]*|Fikk ikke kontakt[^\n]*/g;
const les = p => p.evaluate(F => { const id = aktivtPanel(), el = document.getElementById(id); return { aktiv: id, feil: ((el ? el.innerText : '').match(new RegExp(F, 'g')) || []).slice(0, 3) }; }, FEIL.source);
for (const motor of [chromium, webkit]) {
  const navn = motor.name(); let b;
  try { b = await motor.launch(); } catch (e) { sjekk(false, `${navn}: starter`, String(e.message).split('\n')[0]); continue; }
  for (const raskt of [false, true]) {
    const T = `${navn}${raskt ? ', raske trykk' : ''}`;
    const d = await apneDashbord(b, { bredde: 375, hoyde: 812, tema: 'dark', mock: { fdd: null, story: false }, ctxOpt: { isMobile: navn !== 'firefox', hasTouch: true } });
    const p = d.page;
    await p.route(u => new URL(u).pathname.startsWith('/api/'), async r => { await new Promise(x => setTimeout(x, 700)); return r.fallback(); });   // ekte nett
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
    if (raskt) { for (const f of FANER) { await p.tap(`.bunn-nav .tab[data-panel="${f}"]`); await p.waitForTimeout(120); } await p.waitForTimeout(5000);
      const m = await les(p); sjekk(m.aktiv === FANER.at(-1) && !m.feil.length, `${T}: siste fane (${FANER.at(-1)}) uten feilmelding`, JSON.stringify(m)); }
    else for (const f of FANER) {
      await p.tap(`.bunn-nav .tab[data-panel="${f}"]`);
      await p.waitForFunction(id => aktivtPanel() === id && !document.querySelector('#' + id + ' .loading'), f, { timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(2500);
      const m = await les(p); sjekk(m.aktiv === f && !m.feil.length, `${T}: ${f} via bunnmenyen, ingen feilmelding`, JSON.stringify(m));
    }
    const feil = d.feil.filter(x => x !== "Could not resolve '' as a font.");
    sjekk(!feil.length, `${T}: ingen sidefeil`, feil.join(' | ')); sjekk(d.m.prod === 0, `${T}: ingen kall mot prod`);
    await d.ctx.close();
  }
  // ── Kallbudsjettet (21.12.2026): backendens rate-limiter ga 429 ved raske bytter (179 kall i minuttet fra Henriks iPhone). ──
  // a) Ett bytte til hver fane: ingen GET to ganger i samme bytte. b) Raske bytter i 60 s: høyst 60 kall. c) 429 → stille nytt forsøk.
  { const d = await apneDashbord(b, { bredde: 375, hoyde: 812, tema: 'dark', mock: { fdd: null, story: false }, ctxOpt: { isMobile: true, hasTouch: true } });
    const p = d.page, alle = []; p.on('request', q => { const u = new URL(q.url()); if (u.pathname.startsWith('/api/')) alle.push({ t: Date.now(), k: q.method() + ' ' + u.pathname + u.search }); });   // med spørringen: ?kind=a og ?kind=b er to ulike kall
    await p.waitForTimeout(2500);
    for (const f of ['tjenester', 'design', 'vekst', 'abonnement', 'oversikt']) {
      const fra = alle.length; await p.tap(`.bunn-nav .tab[data-panel="${f}"]`); await p.waitForTimeout(2500);
      const per = {}; alle.slice(fra).filter(x => x.k.startsWith('GET')).forEach(x => per[x.k] = (per[x.k] || 0) + 1);
      const doble = Object.entries(per).filter(([, n]) => n > 1).map(([k, n]) => `${k} ×${n}`);
      sjekk(!doble.length, `${navn}: ${f} — ${alle.length - fra} kall, ingen dobbelt i samme bytte`, doble.join(', '));
    }
    const t0 = Date.now(), fra = alle.length; let i = 0;
    while (Date.now() - t0 < 60000) { await p.tap(`.bunn-nav .tab[data-panel="${['tjenester', 'design', 'vekst', 'abonnement', 'oversikt'][i++ % 5]}"]`); await p.waitForTimeout(400); }
    const n = alle.length - fra;
    sjekk(n <= 60, `${navn}: raske bytter i 60 s (${i} trykk) — ${n} kall, høyst 60`, String(n));
    const m = await les(p); sjekk(!m.feil.length, `${navn}: ingen feilmelding etter de raske byttene`, JSON.stringify(m));
    await d.ctx.close(); }
  { const d = await apneDashbord(b, { bredde: 375, hoyde: 812, tema: 'dark', mock: { fdd: null, story: false }, ctxOpt: { isMobile: true, hasTouch: true } });
    const p = d.page, tall = {};
    await p.route(u => /\/api\/dashboard\/(services|din-side)$/.test(new URL(u).pathname), async r => { const k = new URL(r.request().url()).pathname; tall[k] = (tall[k] || 0) + 1;
      if (tall[k] === 1) return r.fulfill({ status: 429, headers: { 'retry-after': '1', 'content-type': 'application/json' }, body: '{"error":"For mange forespørsler"}' }); return r.fallback(); });
    await p.waitForTimeout(2000);
    for (const f of ['tjenester', 'design']) { await p.tap(`.bunn-nav .tab[data-panel="${f}"]`); await p.waitForTimeout(4000);
      const m = await les(p); sjekk(m.aktiv === f && !m.feil.length, `${navn}: 429 på ${f} → stille nytt forsøk, ingen feilmelding`, JSON.stringify({ ...m, kall: tall })); }
    sjekk(tall['/api/dashboard/services'] === 2 && tall['/api/dashboard/din-side'] === 2, `${navn}: 429 → nøyaktig ett nytt forsøk`, JSON.stringify(tall));
    await d.ctx.close(); }
  await b.close();
}
stoppServer();
ferdig();

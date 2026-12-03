// tools/render/konto-mobil.mjs — Konto-fanen: ny rekkefølge, gammelt utseende (Henrik 03.12.2026).
//
//   node tools/render/konto-mobil.mjs
//
// Rekkefølge Profil → Abonnement → SMS-påminnelser → Utseende → Hjelp → Logg ut → logo, ingen undertittel. Utseendet er den gamle
// Konto-fanen (HEAD d58fee6): Gratis = plan-linja «Du er på Gratis · 0 kr/mnd» + Vekst-kortet som SVEVER med blå glød og viser
// tabellen Nå | Vekst direkte (låst 27.11; ingen «Sammenlign»-rad); Vekst aktiv står stille. SMS = det gamle kortet: «0 SMS igjen»,
// boblen, pakkene med «Spar», valgt pakke, «Kjøp 250 SMS · 279 kr» (fra sms_pakker — også bevist med andre priser), ingen
// «Kjøp SMS»-knapp foran; «Sendt denne måneden» nederst. INGEN nye knappestiler: Lys/Mørk og arkets faner = .ovs-seg (Oversikts
// periodevelger, ingen ramme rundt valgt), Send/«Oppdater betaling»/Lagre = .btn, × = .lukk-x (uten boks), Logg ut = rolig rød
// rad; blått bare på «Oppgrader til Vekst» og SMS-kjøpet. Navn/Passord: hele raden åpner i raden, E-post uten pil; felt 16 px.
// Tilstandene tegnes av kontoTilstand; lenker inn (aapneKontoSeksjon) virker.
// Bilder: .render-ut/konto-mobil/ (TESTDATA — Grand Barber er testdata), 320 / 375 / 1280. Alt /api/** mockes; exit 1 ved feil.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { gratis, prove, vekst, pastDue, dagerFraNaa, SMS_PAKKER } from './fixtures/billing.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT  = path.resolve(import.meta.dirname, '../../.render-ut/konto-mobil');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

const ANDRE_PRISER = [{ antall: 100, pris_kr: 139, per_sms_kr: 1.39 }, { antall: 250, pris_kr: 299, per_sms_kr: 1.2 }, { antall: 500, pris_kr: 525, per_sms_kr: 1.05 }];
const SCEN = {
  'gratis-0':   () => gratis({ sms_saldo: 0 }),
  'gratis-120': () => gratis({ sms_saldo: 120, sms_paaminnelse_enabled: true, sms_paaminnelser_sendes: true }),
  'andre-priser': () => gratis({ sms_saldo: 0, sms_pakker: ANDRE_PRISER }),
  'gratis-180': () => gratis({ sms_saldo: 180, sms_paaminnelse_enabled: true, sms_paaminnelser_sendes: true }),   // kjøpte SMS igjen
  'vekst':      () => vekst(),
  'vekst-hentetfeil': () => vekst(),   // /attribution svarer 500 → «Kunne ikke hente tallene akkurat nå.»
  'vekst-137':  () => vekst(),         // 137 sendt denne måneden (> 100 inkludert)
  'prove':      () => prove(),
  'oppsagt':    () => vekst({ cancel_at_period_end: true, current_period_end: dagerFraNaa(12) }),
  'feilet':     () => pastDue(),
};
const TILSTAND = { 'gratis-0': 1, 'gratis-120': 1, 'andre-priser': 1, 'gratis-180': 1, vekst: 3, 'vekst-hentetfeil': 3, 'vekst-137': 3, prove: 2, oppsagt: 4, feilet: 5 };
// «Hentet inn» i formen dashbordet leser (api.attribution → hentetInn.total / rebooking / vinnTilbake / vervet)
const HENTET = { hentetInn: { total: { count: 9, revenue: 4150 }, rebooking: { count: 5, revenue: 2250, aktivert: true }, vinnTilbake: { count: 2, revenue: 900 }, vervet: { count: 2, revenue: 1000 } } };
const SENDT = s => s === 'vekst-137' ? 137 : 37;

const browser = await chromium.launch();
let feil = 0;
const ok = (c, t, d = '') => { console.log((c ? '  ok   ' : '  FEIL ') + t + (c || !d ? '' : '  ' + String(d).slice(0, 400))); if (!c) feil++; };

async function side(bredde, scen, tema = 'dark') {
  const mob = bredde < 720;
  const ctx = await browser.newContext({ viewport: { width: bredde, height: mob ? 812 : 900 }, deviceScaleFactor: 2, isMobile: mob, hasTouch: mob, reducedMotion: 'no-preference' });
  await ctx.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (_) {} }, tema);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  const logg = { feedback: [], ut: [] };
  await page.route('**/*', route => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
    if (u.hostname === 'localhost' && !p.startsWith('/api/')) return route.continue();
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
    if (!p.startsWith('/api/')) { if (u.hostname === 'api.trybarberhq.com') return route.fulfill({ path: path.join(ROOT, decodeURIComponent(p)) }); logg.ut.push(req.url()); return route.abort(); }
    const J = (o, st = 200) => route.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/dashboard/billing/status') return J(SCEN[scen]());
    if (p === '/api/dashboard/profile' && m === 'GET') return J({ hasPassword: true, name: 'Grand Barber', shop: 'Grand Barber', email: 'post@grandbarber.no', slug: 'grand-barber', address: '', tagline: '', bio: '' });
    if (p === '/api/dashboard/sms-logg') return J({ omfang: 'kun_leveranser', har_mer: false, forbruk: { sendt_maaned: SENDT(scen) },
      logg: [{ kind: 'paaminnelse', kind_label: 'Påminnelse', kunde: 'Ola Nordmann', nummer: '+47 912 34 567', sent_at: new Date(Date.now() - 2 * 36e5).toISOString() }] });
    if (p === '/api/dashboard/services') return J({ hoved: [{ id: 1, name: 'Klipp', price: 350, min: 30 }], tillegg: [] });
    if (p === '/api/dashboard/settings') return J({ sms_paaminnelse_enabled: true, sms_rebooking_enabled: false, rebooking_interval_days: 35 });
    if (p === '/api/dashboard/attribution') return scen === 'vekst-hentetfeil' ? J({ error: 'feil' }, 500) : J(HENTET);
    if (p === '/api/dashboard/loyalty') return J({ enabled: true, totals: {} });
    if (p === '/api/feedback') { logg.feedback.push(JSON.parse(req.postData() || '{}')); return J({ ok: true }); }
    if (m !== 'GET') return J({ ok: true });
    return J(/images|bookings|recent|referrals|winback|customers/.test(p) ? [] : {});
  });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => switchPanel('abonnement')); await page.waitForTimeout(1000);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
  return { ctx, page, errs, logg, mob };
}
const vis = (page, sel) => page.$eval(sel, e => !e.closest('[hidden]') && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden').catch(() => false);
async function helSide(page, fil) {   // hele fanen; svevet fryses i midtstilling så bildet ikke tas midt i bevegelsen
  const w = page.viewportSize().width, h0 = page.viewportSize().height;
  await page.addStyleTag({ content: '.bunn-nav{visibility:hidden!important} .ab-salg{animation-play-state:paused!important;animation-delay:-3s!important}' });
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, fil) });
  await page.setViewportSize({ width: w, height: h0 }); await page.addStyleTag({ content: '.bunn-nav{visibility:visible!important} .ab-salg{animation-play-state:running!important}' }); await page.waitForTimeout(100);
}
// Lest én gang i siden: komponentenes referanseverdier (en eksisterende .btn og Oversikts periodevelger)
const REF = () => { const lag = (tag, kl, attr) => { const e = document.createElement(tag); e.className = kl; if (attr) e.setAttribute(attr[0], attr[1]); document.getElementById('kontoSider').appendChild(e); return e; };
  const b = lag('button', 'btn'), seg = lag('div', 'ovs-seg'), sb = document.createElement('button'); sb.className = 'ovs-seg-btn'; sb.setAttribute('aria-selected', 'true'); seg.appendChild(sb);
  const bs = getComputedStyle(b), ss = getComputedStyle(sb), gs = getComputedStyle(seg);
  const r = { btn: [bs.backgroundColor, bs.color, bs.borderTopLeftRadius, bs.fontSize].join(' '), segBtn: [ss.backgroundColor, ss.color, ss.borderTopLeftRadius, ss.boxShadow, ss.borderTopWidth].join(' '), seg: [gs.borderTopColor, gs.borderTopLeftRadius].join(' ') };
  b.remove(); seg.remove(); return r; };

for (const bredde of [320, 375, 1280]) for (const scen of Object.keys(SCEN)) {
  if (bredde === 1280 && !['gratis-0', 'vekst', 'feilet'].includes(scen)) continue;
  const id = `${bredde} ${scen}`; console.log('\n' + id);
  const { ctx, page, errs, logg, mob } = await side(bredde, scen);
  const ref = await page.evaluate(REF);
  const m = await page.evaluate(() => {
    const syn = e => !!e && !e.closest('[hidden]') && e.getBoundingClientRect().height > 0;
    const sider = document.getElementById('kontoSider'), r = e => e.getBoundingClientRect();
    const sek = [...sider.children].filter(syn).map(e => e.id || e.className);
    const rader = [...document.querySelectorAll('#kontoSider .kt-trykk, #kontoSider .kt-fold, #kontoSider .kt-lenke, #loggUt')].filter(syn).map(e => {
      const ramme = e.closest('.kt-kort') || sider; return { n: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 22), h: Math.round(r(e).height), helBredde: Math.abs(r(e).width - ramme.clientWidth) <= 1 }; });
    const blaa = [...document.querySelectorAll('#abonnement button, #meldArk button')].filter(syn).filter(b => { const c = getComputedStyle(b).backgroundColor.match(/\d+/g); return c && +c[2] > 180 && +c[2] - +c[0] > 80; }).map(b => b.id || b.className);
    const salg = getComputedStyle(document.getElementById('kontoVekst')), kort = getComputedStyle(document.getElementById('abKort'));
    return { sek, titler: [...document.querySelectorAll('#kontoSider .kt-h')].filter(syn).map(h => h.textContent.trim()),
      undertittel: /Abonnement, publisering og innstillinger/.test(document.getElementById('abonnement').textContent), rader, blaa,
      brutt: [...document.querySelectorAll('#kontoSider .kt-etikett')].filter(syn).filter(e => r(e).height > 30).map(e => e.textContent.trim()),
      pil: { navn: !!document.querySelector('#radNavn .kt-pil'), pw: !!document.querySelector('#radPassord .kt-pil'), epost: !!document.getElementById('kontoEpost').parentElement.querySelector('.kt-pil') },
      tilstand: kontoTilstand(_billing).id, plan: syn(document.getElementById('abPlan')) ? document.getElementById('abPlan').textContent : null,
      salgSyn: syn(document.getElementById('kontoVekst')), salgAnim: salg.animationName, salgGlod: /rgba\(77, 139, 255/.test(salg.boxShadow),
      tabell: [...document.querySelectorAll('#kontoVekst .ab-tr:not(.ab-th)')].filter(syn).length, sml: !!document.getElementById('abSmlFold'),
      kortSyn: syn(document.getElementById('abKort')), kortAnim: kort.animationName,
      // Lik luft over og under innholdet i det synlige abonnementskortet (punkt 4); full bredde som kortene ellers (punkt 6)
      luft: (() => { const k = syn(document.getElementById('abKort')) ? document.getElementById('abKort') : document.getElementById('kontoVekst'); if (!syn(k)) return null;
        const barn = [...k.children].filter(e => syn(e) && getComputedStyle(e).display !== 'none'); if (!barn.length) return null;
        // synlig bunn: for knapper med ramme på ::before (.kl-story) er det rammen som teller, ikke 44 px-trykkflaten
        const synBunn = e => { const ks = e.querySelector('.kl-story'); if (ks && syn(ks)) { const f = getComputedStyle(ks, '::before'); return r(ks).bottom - parseFloat(f.bottom); } return r(e).bottom; };
        const kr = r(k); const over = Math.round(r(barn[0]).top - kr.top), under = Math.round(kr.bottom - Math.max(...barn.map(synBunn)));
        return { over, under, kort: k.id }; })(),
      bredde: (() => { const k = [document.getElementById('abKort'), document.getElementById('kontoVekst')].find(syn), ref = document.querySelector('#kontoKonto .kt-kort'); return k ? Math.round(r(k).width) - Math.round(r(ref).width) : null; })(),
      hentet: syn(document.getElementById('abHentet')) ? { sum: syn(document.getElementById('abHentetSum')) ? document.getElementById('abHentetSum').textContent.replace(/ /g, ' ') : null,
        // krFmt bruker hardt mellomrom i beløpene
        feil: syn(document.getElementById('abHentetFeil')), rader: [...document.querySelectorAll('#abRader .ab-rad')].map(x => x.innerText.replace(/[\s ]+/g, ' ').trim()) } : null,
      administrer: syn(document.getElementById('manageSub')) ? document.getElementById('manageSub').className : null,
      // «Administrer abonnement»: rammens venstre kant flukter med teksten over (innholdspolstringen i kortet)
      administrerFlukt: syn(document.getElementById('manageSub')) ? (() => { const k = document.getElementById('manageSub'), f = getComputedStyle(k, '::before');
        const ramme = r(k).left + parseFloat(f.left), tekst = r(document.getElementById('abBunn')).left; return Math.round(ramme - tekst); })() : null,
      aksjon: (() => { const k = document.getElementById('kontoAksjon'); if (!syn(k)) return null; const s = getComputedStyle(k); return { t: k.textContent.trim(), kl: k.className, stil: [s.backgroundColor, s.color, s.borderTopLeftRadius, s.fontSize].join(' ') }; })(),
      sms: { gratis: syn(document.getElementById('smsGratis')), saldo: syn(document.getElementById('smsSaldoRad')) ? document.getElementById('smsSaldoRad').innerText.replace(/\s+/g, ' ').trim() : null,   // synlig tekst (skjult «Lav saldo» ikke med)
        boble: syn(document.getElementById('smsEksempel')), fliser: [...document.querySelectorAll('#smsFliser .sms-flis')].filter(syn).map(f => f.getAttribute('aria-checked') + ':' + f.dataset.smsAntall + '/' + f.dataset.smsPris),
        spar: [...document.querySelectorAll('#smsFliser .sms-flis-spar')].filter(syn).length, kjop: syn(document.getElementById('smsKjop')) ? document.getElementById('smsKjop').textContent.replace(/\s+/g, ' ').trim() : null,
        noshow: document.getElementById('smsNoshow').textContent, fot: syn(document.getElementById('smsFot')), kjopKnappForan: !!document.getElementById('smsVisKjop'),
        logg: document.getElementById('smsMaanedTall').textContent, loggSist: document.getElementById('smsLoggFold').parentElement.lastElementChild.id === 'smsLoggBody' },
      tema: (() => { const g = document.getElementById('themeGrid'), v = g.querySelector('[aria-checked="true"]'), s = getComputedStyle(v);
        return { kl: g.className, knapper: [...g.querySelectorAll('button')].every(b => b.classList.contains('ovs-seg-btn')), valgt: [s.backgroundColor, s.color, s.borderTopLeftRadius, s.boxShadow, s.borderTopWidth].join(' ') }; })(),
      loggUt: (() => { const b = document.getElementById('loggUt'), s = getComputedStyle(b), d = document.createElement('div'); d.style.color = 'var(--bad)'; document.body.appendChild(d); const bad = getComputedStyle(d).color; d.remove();
        return { rod: s.color === bad, boks: s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.borderTopWidth !== '0px' || !!b.closest('.kt-kort'), etterHjelp: b.previousElementSibling && b.previousElementSibling.id === 'kontoHjelp' }; })(),
      logo: !!document.querySelector('#abonnement .konto-brand .kb-logo'),
      ow: document.documentElement.scrollWidth - innerWidth };
  });
  ok(JSON.stringify(m.sek.slice(0, 5)) === '["kontoKonto","kontoAbonnement","kontoSms","kontoUtseende","kontoHjelp"]' && m.sek[5] === 'loggUt' && m.logo, `rekkefølge ${m.sek.join(' → ')} → logo`, JSON.stringify(m.sek));
  ok(JSON.stringify(m.titler) === '["Profil","Abonnement","SMS-påminnelser","Utseende","Hjelp"]' && !m.undertittel, 'overskrifter, ingen undertittel', JSON.stringify(m.titler));
  ok(m.rader.every(x => x.h >= 44 && x.helBredde), `hele raden er trykkflaten (≥ 44 px): ${m.rader.map(x => x.n + ' ' + x.h).join(' · ')}`, JSON.stringify(m.rader.filter(x => x.h < 44 || !x.helBredde)));
  ok(m.brutt.length === 0, 'ingen radnavn brekker', JSON.stringify(m.brutt));
  ok(m.pil.navn && m.pil.pw && !m.pil.epost, 'pil på Navn og Passord, ikke på E-post', JSON.stringify(m.pil));
  ok(m.tilstand === TILSTAND[scen], `tilstand ${m.tilstand} fra kontoTilstand`);
  ok(m.ow <= 0, 'ingen vannrett overflow', m.ow);
  // Knapper: ingen nye stiler
  ok(m.tema.kl.includes('ovs-seg') && m.tema.knapper && m.tema.valgt === ref.segBtn.replace(/ 0px$/, ' 0px'), 'Lys/Mørk = periodevelgeren (.ovs-seg), ingen ramme rundt valgt', JSON.stringify([m.tema, ref.segBtn]));
  ok(m.loggUt.rod && !m.loggUt.boks && m.loggUt.etterHjelp, 'Logg ut: rolig rød rad, ingen boks, etter Hjelp', JSON.stringify(m.loggUt));
  const blaaLov = TILSTAND[scen] === 1 ? ['kontoOppBtn', 'smsKjop'] : [];
  ok(m.blaa.every(x => blaaLov.includes(x)), `blått bare på ${blaaLov.join(' og ') || '(ingen i denne tilstanden)'}`, JSON.stringify(m.blaa));
  if (TILSTAND[scen] === 1) {
    ok(m.plan === 'Du er på Gratis · 0 kr/mnd' && m.salgSyn && !m.kortSyn, 'plan-linja over Vekst-kortet', JSON.stringify([m.plan, m.salgSyn, m.kortSyn]));
    ok(m.salgAnim === 'abSveve' && m.salgGlod, 'Vekst-kortet svever med blå glød (låst 27.11)', JSON.stringify([m.salgAnim, m.salgGlod]));
    ok(m.tabell === 7 && !m.sml, 'tabellen Nå | Vekst vises direkte (7 rader), ingen «Sammenlign»-rad', JSON.stringify([m.tabell, m.sml]));
    const forv = scen === 'andre-priser' ? ['false:100/139', 'true:250/299', 'false:500/525'] : SMS_PAKKER.map((p, i) => `${i === 1}:${p.antall}/${p.pris_kr}`);
    const p = scen === 'andre-priser' ? ANDRE_PRISER : SMS_PAKKER;
    ok(m.sms.gratis && m.sms.boble && JSON.stringify(m.sms.fliser) === JSON.stringify(forv) && m.sms.spar === 2 && m.sms.kjop === `Kjøp ${p[1].antall} SMS · ${p[1].pris_kr} kr`
      && m.sms.noshow === `Én no-show koster mer enn ${p[0].antall} SMS.` && m.sms.fot && !m.sms.kjopKnappForan,
      `SMS: boble, pakkene fra sms_pakker med «Spar», midterste valgt, «${m.sms.kjop}», ingen «Kjøp SMS» foran`, JSON.stringify(m.sms));
    ok(scen !== 'gratis-0' || m.sms.saldo === '0 SMS igjen', '«0 SMS igjen»', m.sms.saldo);
  } else {
    ok(m.kortSyn && !m.salgSyn && m.kortAnim === 'none', 'statuskortet står stille, intet salgskort', JSON.stringify([m.kortSyn, m.salgSyn, m.kortAnim]));
    ok(!m.sms.gratis, 'ingen pakkebutikk på Vekst/prøve', JSON.stringify(m.sms));
  }
  ok(m.sms.logg === `${SENDT(scen)} SMS` && m.sms.loggSist, `«Sendt denne måneden» = ${SENDT(scen)} SMS, nederst i SMS-kortet`, JSON.stringify(m.sms));
  ok(m.luft && Math.abs(m.luft.over - m.luft.under) <= 2, `lik luft over og under innholdet i ${m.luft && m.luft.kort} (${m.luft && m.luft.over} / ${m.luft && m.luft.under} px)`, JSON.stringify(m.luft));
  ok(m.bredde !== null && Math.abs(m.bredde) <= 1, `abonnementskortet i full bredde som kortene ellers (avvik ${m.bredde} px)`, m.bredde);
  if (TILSTAND[scen] === 3) {
    if (scen === 'vekst-hentetfeil') ok(m.hentet && m.hentet.feil && !m.hentet.sum, '«Hentet inn»: feiltilstanden «Kunne ikke hente tallene akkurat nå.»', JSON.stringify(m.hentet));
    else ok(m.hentet && m.hentet.sum === '4 150 kr' && m.hentet.rader.length === 4 && /Rebooking 2 250 kr/.test(m.hentet.rader[0]), `«Hentet inn»: ${m.hentet && m.hentet.sum}, ${m.hentet && m.hentet.rader.join(' · ')}`, JSON.stringify(m.hentet));
    ok(m.administrer === 'kl-story', '«Administrer abonnement» = knappen med tynn ramme (.kl-story, som «Lag story»)', m.administrer);
    ok(m.administrerFlukt === 0, `«Administrer abonnement»: rammen flukter med teksten over (avvik ${m.administrerFlukt} px)`, m.administrerFlukt);
  }
  // «Sendt denne måneden» folder ut loggen som før: nedoverpil lukket, opp når åpen, lista vises
  { const f = await page.evaluate(async () => { const b = document.getElementById('smsLoggFold'), pil = () => new DOMMatrix(getComputedStyle(b.querySelector('.kt-pil')).transform);
      const lukket = pil(); b.click(); await new Promise(r => setTimeout(r, 250)); const aapen = pil();
      const liste = !document.getElementById('smsLoggBody').hidden && document.querySelectorAll('#smsLoggList .sms-row').length; b.click(); await new Promise(r => setTimeout(r, 150));
      return { ned: Math.round(lukket.b) === 1, opp: Math.round(aapen.b) === -1, liste, lukketIgjen: document.getElementById('smsLoggBody').hidden }; });
    ok(f.ned && f.opp && f.liste === 1 && f.lukketIgjen, '«Sendt denne måneden»: nedoverpil, folder ut leveranseloggen (pila opp), lukkes igjen', JSON.stringify(f)); }
  if (scen === 'feilet') ok(m.aksjon && m.aksjon.kl === 'btn' && m.aksjon.stil === ref.btn, `«${m.aksjon && m.aksjon.t}» = standard .btn`, JSON.stringify([m.aksjon, ref.btn]));

  if (['gratis-0', 'gratis-180', 'vekst', 'vekst-hentetfeil', 'vekst-137', 'feilet'].includes(scen)) await helSide(page, `TESTDATA-${scen}-${bredde}.png`);

  if (scen === 'gratis-0') {
    // Passord åpnes i raden; nytt trykk lukker og tømmer
    await page.click('#radPassord [data-endre]'); await page.waitForTimeout(200);
    const pw = await page.evaluate(() => ({ aapen: !document.getElementById('radPassordRed').hidden, felt: ['pw-current', 'pw-new', 'pw-repeat'].map(i => getComputedStyle(document.getElementById(i)).fontSize),
      lagre: document.getElementById('savePw').className }));
    ok(pw.aapen && pw.felt.every(f => f === '16px') && pw.lagre === 'btn', 'passord åpnes i raden (felt 16 px), Lagre = .btn', JSON.stringify(pw));
    await page.fill('#pw-new', 'abcdefghi'); await page.click('#radPassord [data-endre]'); await page.waitForTimeout(150);
    ok(!(await vis(page, '#radPassordRed')) && await page.$eval('#pw-new', e => e.value) === '', 'nytt trykk på raden lukker og tømmer');
    // «Meld fra»
    await page.click('#meldFraApne'); await page.waitForTimeout(300);
    const a = await page.evaluate(() => { const x = document.getElementById('meldLukk'), xs = getComputedStyle(x), v = document.querySelector('#meldValg [aria-selected="true"]'), vs = getComputedStyle(v), send = document.getElementById('fbSend-konto-support'), ss = getComputedStyle(send);
      return { aapen: !document.getElementById('meldArk').hidden, valgt: v.textContent, seg: document.getElementById('meldValg').className, segBtn: [vs.backgroundColor, vs.color, vs.borderTopLeftRadius, vs.boxShadow, vs.borderTopWidth].join(' '),
        x: { kl: x.className, bg: xs.backgroundColor, ramme: xs.borderTopWidth, svg: !!x.querySelector('svg') }, send: { kl: send.className, stil: [ss.backgroundColor, ss.color, ss.borderTopLeftRadius, ss.fontSize].join(' ') },
        felt: getComputedStyle(document.getElementById('fbBox-konto-support')).fontSize }; });
    ok(a.aapen && a.valgt === 'Noe virker ikke' && a.seg.includes('ovs-seg') && a.segBtn === ref.segBtn, '«Meld fra»: faner = periodevelgeren, «Noe virker ikke» valgt', JSON.stringify([a, ref.segBtn]));
    ok(a.x.kl.includes('lukk-x') && a.x.bg === 'rgba(0, 0, 0, 0)' && a.x.ramme === '0px' && a.x.svg, '× uten boks (.lukk-x)', JSON.stringify(a.x));
    ok(a.send.kl === 'btn' && a.send.stil === ref.btn && a.felt === '16px', '«Send» = standard .btn, felt 16 px', JSON.stringify([a.send, ref.btn]));
    await page.screenshot({ path: path.join(OUT, `TESTDATA-meld-fra-${bredde}.png`) });
    await page.fill('#fbBox-konto-support', 'Kalenderen henger'); await page.click('#fbSend-konto-support'); await page.waitForTimeout(400);
    await page.click('#meldTabIde'); await page.waitForTimeout(150);
    await page.fill('#fbBox-konto-ide', 'Mørk modus på siden'); await page.click('#fbSend-konto-ide'); await page.waitForTimeout(400);
    ok(logg.feedback.length === 2 && logg.feedback[0].type === 'support' && logg.feedback[1].type === 'idea', 'sender type:support og type:idea til /api/feedback', JSON.stringify(logg.feedback));
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    ok(!(await vis(page, '#meldArk')), 'Escape lukker arket');
    // Lenker inn
    await page.evaluate(() => { switchPanel('oversikt'); scrollTo(0, 0); }); await page.waitForTimeout(300);
    await page.evaluate(() => aapneKontoSeksjon('kontoVekst')); await page.waitForTimeout(900);
    const t = await page.$eval('#kontoVekst', e => Math.round(e.getBoundingClientRect().top));
    ok(t >= 0 && t < 220, `aapneKontoSeksjon(kontoVekst) → scrollet til Vekst-kortet (top ${t})`);
  }
  ok(errs.length === 0, 'ingen pageerror', errs.join(' | '));
  ok(logg.ut.length === 0, 'ingen kall utenfor localhost/mock', logg.ut.join(' | '));
  await ctx.close();
}
// Lys modus: Gratis 0 SMS og aktiv Vekst (320/375)
for (const bredde of [320, 375]) for (const scen of ['gratis-0', 'vekst']) {
  console.log(`\n${bredde} ${scen} lys`);
  const { ctx, page, errs } = await side(bredde, scen, 'light');
  ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'light', 'lys modus aktiv');
  await helSide(page, `TESTDATA-${scen}-${bredde}-lys.png`);
  ok(errs.length === 0, 'ingen pageerror', errs.join(' | '));
  await ctx.close();
}
await browser.close(); server.close();
console.log(feil ? `\n${feil} FEIL` : '\nalt ok — bilder i ' + OUT);
process.exit(feil ? 1 : 0);

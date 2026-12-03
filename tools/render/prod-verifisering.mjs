// tools/render/prod-verifisering.mjs — sjekk av PROD etter deploy (trybarberhq.com/no/dashboard.html) på 375 px med testdata.
//
//   node tools/render/prod-verifisering.mjs
//
// Siden lastes fra prod (Netlify, statiske filer), men ALLE API-kall (/api/**, api.trybarberhq.com) besvares av
// fixtures/dinside-v2.mjs med prodSide:true — også stier Netlify proxyer til backend (/book/_/datovelger.* fra backend-repoet,
// /images/*). Grønn bare når ingenting uventet ble stoppet (m.prod = 0) OG ingen svar kom fra API-serveren (serverAddr).
// Dekker: Konto (Gratis 0 SMS + aktiv Vekst), Din side-toppen med direkte trykk på hvert steg (live og oppsett), krysset
// (.lukk-x) i «Meld fra» og Pauser. Bilder: .render-ut/prod-verifisering/ (TESTDATA). Skriver aldri mot prod.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { installerDinSideMock } from './fixtures/dinside-v2.mjs';
import { v2 } from './fixtures/billing.mjs';
const URL_ = 'https://trybarberhq.com/no/dashboard.html';
const OUT = path.resolve(import.meta.dirname, '../../.render-ut/prod-verifisering');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(); let feil = 0; const apiEkte = [];
const ok = (c, t, d = '') => { console.log((c ? '  ok   ' : '  FEIL ') + t + (c || !d ? '' : '  ' + String(d).slice(0, 300))); if (!c) feil++; };
const HENTET = { hentetInn: { total: { count: 9, revenue: 4150 }, rebooking: { count: 5, revenue: 2250, aktivert: true }, vinnTilbake: { count: 2, revenue: 900 }, vervet: { count: 2, revenue: 1000 } } };
async function side(billing, hash) {
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('bhq-theme', 'dark'); } catch (_) {} });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); 
  // Ekte svar fra API-et (serverAddr finnes bare når svaret kom fra nettet, ikke fra route.fulfill)
  page.on('response', async r => { const u = new URL(r.url()); if ((u.hostname === 'api.trybarberhq.com' || u.pathname.startsWith('/api/')) && await r.serverAddr().catch(() => null)) apiEkte.push(r.request().method() + ' ' + r.url()); });
  const m = await installerDinSideMock(page, { billing, prodSide: true });   // /api/** og api.trybarberhq.com mockes; sidens statiske filer fra prod er forventet
  await page.route(u => { const x = new URL(u); return x.pathname === '/api/dashboard/attribution' || x.pathname === '/api/dashboard/sms-logg' || x.pathname === '/api/dashboard/loyalty'; }, r => {
    const p = new URL(r.request().url()).pathname; const J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p.endsWith('attribution')) return J(HENTET); if (p.endsWith('loyalty')) return J({ enabled: true, totals: {} });
    return J({ omfang: 'kun_leveranser', har_mer: false, forbruk: { sendt_maaned: 37 }, logg: [{ kind: 'paaminnelse', kind_label: 'Påminnelse', kunde: 'Ola Nordmann', nummer: '+47 912 34 567', sent_at: new Date(Date.now() - 72e5).toISOString() }] }); });
  await page.goto(URL_ + '?pv=' + Date.now() + hash, { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
  return { ctx, page, errs, m };
}
const helSide = async (page, fil) => { const h = await page.evaluate(() => document.documentElement.scrollHeight); await page.addStyleTag({ content: '.bunn-nav{visibility:hidden!important} .ab-salg{animation-play-state:paused!important;animation-delay:-3s!important}' });
  await page.setViewportSize({ width: 375, height: h }); await page.waitForTimeout(250); await page.screenshot({ path: path.join(OUT, fil) }); await page.setViewportSize({ width: 375, height: 812 }); };

// 1. Konto — Gratis 0 SMS
console.log('\nKonto Gratis (375)');
{ const { ctx, page, errs, m } = await side(v2({ sms_saldo: 0, effective_plan_grunn: 'gratis' }), '');
  await page.evaluate(() => switchPanel('abonnement')); await page.waitForTimeout(900);
  const k = await page.evaluate(() => { const syn = e => e && !e.closest('[hidden]') && e.getBoundingClientRect().height > 0;
    return { rekke: [...document.getElementById('kontoSider').children].filter(syn).map(e => e.id), plan: document.getElementById('abPlan').textContent,
      sveve: getComputedStyle(document.getElementById('kontoVekst')).animationName, tabell: [...document.querySelectorAll('#kontoVekst .ab-tr:not(.ab-th)')].length,
      spar: [...document.querySelectorAll('#smsFliser .sms-flis-spar')].map(s => s.textContent.replace(/\u00a0/g, ' ')), kjop: document.getElementById('smsKjop').textContent.trim(),
      tema: document.getElementById('themeGrid').className, logg: document.getElementById('loggUt').className }; });
  ok(JSON.stringify(k.rekke) === '["kontoKonto","kontoAbonnement","kontoSms","kontoUtseende","kontoHjelp","loggUt"]', `rekkefølge ${k.rekke.join(' → ')}`, JSON.stringify(k.rekke));
  ok(k.plan === 'Du er på Gratis · 0 kr/mnd' && k.sveve === 'abSveve' && k.tabell === 7, 'plan-linja, svevende Vekst-kort, tabellen synlig (7 rader)', JSON.stringify(k));
  ok(JSON.stringify(k.spar) === '["Spar 13 %","Spar 23 %"]' && k.kjop === 'Kjøp 250 SMS · 279 kr', `SMS: ${k.spar.join(', ')} · «${k.kjop}»`, JSON.stringify(k));
  ok(/ovs-seg/.test(k.tema) && k.logg === 'kt-loggut', 'Lys/Mørk = periodevelgeren, Logg ut som rød rad');
  await helSide(page, 'TESTDATA-prod-konto-gratis-375.png');
  // Krysset i et ark: «Meld fra»
  await page.evaluate(() => scrollTo(0, 0)); await page.click('#meldFraApne'); await page.waitForTimeout(400);
  const x = await page.evaluate(() => { const e = document.getElementById('meldLukk'), s = getComputedStyle(e), r = e.getBoundingClientRect(); return { kl: e.className, bg: s.backgroundColor, ramme: s.borderTopWidth, w: Math.round(r.width), svg: !!e.querySelector('svg') }; });
  ok(/lukk-x/.test(x.kl) && x.bg === 'rgba(0, 0, 0, 0)' && x.ramme === '0px' && x.w === 44 && x.svg, '«Meld fra»: krysset er .lukk-x uten boks, 44 px', JSON.stringify(x));
  await page.screenshot({ path: path.join(OUT, 'TESTDATA-prod-meld-fra-375.png') });
  await page.click('#meldLukk'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.getElementById('meldArk').hidden), 'krysset lukker arket');
  // Ett ark til: Pauser
  await page.evaluate(() => { switchPanel('tjenester'); openPauseModal(); }); await page.waitForTimeout(400);
  const px = await page.evaluate(() => { const e = document.getElementById('pauseClose'), s = getComputedStyle(e); return { kl: e.className, bg: s.backgroundColor, svg: !!e.querySelector('svg') }; });
  ok(/lukk-x/.test(px.kl) && px.bg === 'rgba(0, 0, 0, 0)' && px.svg, 'Pauser: krysset er .lukk-x uten boks', JSON.stringify(px));
  await page.screenshot({ path: path.join(OUT, 'TESTDATA-prod-pauser-375.png') });
  ok(errs.length === 0 && m.prod === 0, 'ingen pageerror, ingenting uventet stoppet', errs.concat(m.stoppet).join(' | '));
  await ctx.close(); }

// 2. Konto — aktiv Vekst
console.log('\nKonto aktiv Vekst (375)');
{ const { ctx, page, errs, m } = await side(v2({ subscription_status: 'active', plan: 'vekst', effective_plan: 'vekst', effective_plan_grunn: 'subscription', sms_pakke_kan_kjopes: false }), '');
  await page.evaluate(() => switchPanel('abonnement')); await page.waitForTimeout(1200);
  const k = await page.evaluate(() => { const syn = e => e && !e.closest('[hidden]') && e.getBoundingClientRect().height > 0, ms = document.getElementById('manageSub');
    return { status: document.getElementById('kontoStatus').textContent.trim(), sum: (document.getElementById('abHentetSum').textContent || '').replace(/\u00a0/g, ' '), kortAnim: getComputedStyle(document.getElementById('abKort')).animationName,
      adm: syn(ms) ? ms.className : null, flukt: syn(ms) ? Math.round(ms.getBoundingClientRect().left + parseFloat(getComputedStyle(ms, '::before').left) - document.getElementById('abBunn').getBoundingClientRect().left) : null,
      pakker: syn(document.getElementById('smsGratis')), sendt: document.getElementById('smsMaanedTall').textContent }; });
  ok(/Vekst er aktivt/.test(k.status) && k.sum === '4 150 kr' && k.kortAnim === 'none', `«${k.status}», Hentet inn ${k.sum}, kortet står stille`, JSON.stringify(k));
  ok(k.adm === 'kl-story' && k.flukt === 0 && !k.pakker && k.sendt === '37 SMS', '«Administrer abonnement» = .kl-story og flukter, ingen pakker, «Sendt denne måneden» 37 SMS', JSON.stringify(k));
  await page.click('#smsLoggFold'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => !document.getElementById('smsLoggBody').hidden && document.querySelectorAll('#smsLoggList .sms-row').length === 1), '«Sendt denne måneden» folder ut loggen');
  await page.click('#smsLoggFold'); await page.waitForTimeout(150);
  await helSide(page, 'TESTDATA-prod-konto-vekst-375.png');
  ok(errs.length === 0 && m.prod === 0, 'ingen pageerror, ingenting uventet stoppet', errs.concat(m.stoppet).join(' | '));
  await ctx.close(); }

// 3. Din side-toppen — live og oppsett, trykk på hvert steg
for (const [navn, bill] of [['live', v2()], ['oppsett', v2({ page_status: 'forhandsvist', publisert_at: null })]]) {
  console.log(`\nDin side ${navn} (375)`);
  const { ctx, page, errs, m } = await side(bill, '#dinside');
  await page.waitForSelector('#dv2Grid:not([hidden])', { timeout: 10000 }).catch(() => {});
  const t = await page.evaluate(() => { const ti = document.getElementById('dv2Tittel'), k = document.getElementById('dv2SeSiden'); return { tittel: ti.textContent, px: getComputedStyle(ti).fontSize, knapp: k.textContent.trim(), oye: !!k.querySelector('use[href="ikoner.svg#oye"]'), fokus: document.body.classList.contains('fokus') }; });
  ok(t.px === '22px' && t.knapp === 'Se siden' && t.oye && t.fokus === (navn === 'oppsett') && t.tittel === (navn === 'oppsett' ? 'Sett opp siden din' : 'Din side'), `tittel «${t.tittel}» 22 px, «Se siden» med øye`, JSON.stringify(t));
  await page.screenshot({ path: path.join(OUT, `TESTDATA-prod-dinside-${navn}-375.png`), clip: { x: 0, y: 0, width: 375, height: 520 } });
  const res = [];
  for (const i of [3, 1, 2, 0]) { await page.tap(`#dv2Steg [data-steg="${i}"]`); await page.waitForTimeout(300);
    res.push(await page.evaluate(i => document.querySelector('#dv2Steg [aria-selected="true"]').dataset.steg === String(i) && [...document.querySelectorAll('.dv2-sek')].filter(s => !s.hidden).map(s => s.dataset.sek).join() === String(i), i)); }
  ok(res.every(Boolean), 'trykk direkte på Kontakt → Utseende → Bilder → Profil: riktig steg hver gang', JSON.stringify(res));
  await page.tap('#dv2SeSiden'); await page.waitForTimeout(800);
  ok(await page.evaluate(() => document.getElementById('dv2Pv').classList.contains('apen')), '«Se siden» åpner forhåndsvisningen');
  ok(errs.length === 0 && m.prod === 0, 'ingen pageerror, ingenting uventet stoppet', errs.concat(m.stoppet).join(' | '));
  await ctx.close();
}
await b.close();
ok(apiEkte.length === 0, `ingen svar fra prod-API-et (${apiEkte.length})`, apiEkte.join(' | '));
console.log(feil ? `\n${feil} FEIL` : '\nalt ok — bilder i ' + OUT);
process.exit(feil ? 1 : 0);

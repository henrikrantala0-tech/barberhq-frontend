// tools/render/lojalitetsprogram.mjs — Lojalitetsprogram-trekkspillet i Vekst-fanen.
// To deler: DELTAKERLISTE (participants, klare først) + «LEGG TIL KUNDE» (kandidater = eligible fra
// /loyalty, med completed_count; ingen «legg til alle»). Stubber GET /loyalty i tilstander:
//   av        = { enabled:false }                         → én setning + «Slå på»-knapp, ingen «legg til»
//   paa_tom   = enabled, ingen deltakere                  → totaler 0/0/0 + «du velger selv» + kandidater
//   paa_liste = enabled, blandet deltakerliste            → totaler + deltakere (klare øverst) + kandidater
// Billing = vekst (IKKE basis) → ingen skjold her; Basis-skjoldet testes i skjold.mjs (steg 4).
// Rendrer @320 i BÅDE mørk og lys som VIEWPORT-SLICES (320×720), scroll hele veien ned i kortet,
// nummererte segmenter (loyal-<variant>-<tema>-01.png, -02, …). Måler oversiktstilstand + JS-feil.
// Dommene går gjennom fixtures/sjekk.mjs: en NEI gir exit 1. Før 03.12.2026 skrev skriptet bare «skal være …» og ga
// alltid exit 0 — og flere av forventningene var gått ut på dato (4 kandidater vist; skjold på Gratis).
//
//   node tools/render/lojalitetsprogram.mjs
//
// Skjermbilder → .render-ut/loyal-*.png (gitignorert). Åpne: powershell -File tools/render/vis.ps1 loyal-*

import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT  = path.resolve(import.meta.dirname, '../../.render-ut');
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); r.end('404'); return; }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    r.end(b);
  });
});
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

const PROFILE = { slug:'grand-barber', email:'g@b.no', hasPassword:true,
  name:'Henrik', shop:'Grand Barber', address:'', tagline:'', bio:'', booking_horizon_days:28 };
// Vekst (kontroll) — ikke basis, så INGEN skjold på Vekst-flatene.
const BILLING = { subscription_status:'trialing', page_status:'live',
  plan:null, effective_plan:'vekst', effective_plan_grunn:'trial_vindu',
  trial_days_left:30, nedtaking_dager_igjen:37, myk_periode:false, needs_attention:false, attention_grunn:null };

// eligible = kandidatkilden fra /loyalty (backend ekskluderer deltakerne). completed_count skiller
// stamkunde (Nina 15) fra engangskunde (Lars 1). last_visit gir ferskhet.
const daysAgo = n => new Date(Date.now()-n*86400000).toISOString();
const ELIGIBLE = [
  { customer_id:6,  name:'Sara Ali',      phone:'99001122', last_visit:daysAgo(2),  completed_count:8 },
  { customer_id:7,  name:'Petter Hansen', phone:'93344556', last_visit:daysAgo(9),  completed_count:3 },
  { customer_id:8,  name:'Nina Dahl',     phone:'47788990', last_visit:daysAgo(20), completed_count:15 },
  { customer_id:9,  name:'Lars Vik',      phone:'',         last_visit:daysAgo(1),  completed_count:1 },
  { customer_id:11, name:'Ola Berg',      phone:'40506070', last_visit:daysAgo(35), completed_count:6 },
];

const LOYAL = {
  // Av MED uthentede belønninger (2 kan hente): viser advarsels-linja over «Slå på». En helt fersk,
  // aldri-påslått konto ville hatt ready:0 og ingen linje. totals er populert også når enabled:false.
  av:        { enabled:false, threshold:10, pct:100, count_history:false, participants:[], eligible:[],
               totals:{ in_progress:0, ready:2, redeemed_month:0, participants:2, eligible:0 } },
  paa_tom:   { enabled:true, threshold:10, pct:100, count_history:false, activated_at:'2026-09-01T10:00:00Z',
               participants:[], eligible:ELIGIBLE,
               totals:{ in_progress:0, ready:0, redeemed_month:0, participants:0, eligible:ELIGIBLE.length } },
  // Ren liste: KUN Amir er kan-hente (10/10, ved terskel). reward_ready uavhengig av stamps.
  paa_liste: { enabled:true, threshold:10, pct:100, count_history:false, activated_at:'2026-08-01T10:00:00Z',
               participants:[
                 { customer_id:1, name:'Amir Haddad',   phone:'99887766', opt_in_at:'2026-08-02', stamps:10, reward_ready:true },
                 { customer_id:2, name:'Kari Nordmann',  phone:'91234567', opt_in_at:'2026-08-03', stamps:8,  reward_ready:false },
                 { customer_id:3, name:'Ola Nordmann',   phone:'40011223', opt_in_at:'2026-08-05', stamps:7,  reward_ready:false },
                 { customer_id:4, name:'Emily Johnson',  phone:'46655443', opt_in_at:'2026-08-06', stamps:4,  reward_ready:false },
                 { customer_id:5, name:'Jonas Berg',     phone:'',         opt_in_at:'2026-08-07', stamps:2,  reward_ready:false },
               ], eligible:ELIGIBLE.slice(0,4),
               totals:{ in_progress:12, ready:1, redeemed_month:3, participants:5, eligible:4 } },
  // Post-innløsning + ubrukt-belønning-fra-forrige-runde. Demonstrerer BÅDE sortering (kan-hente
  // alltid øverst, selv med færre klipp) OG notat-linja: Mikkel 3/10 har ubrukt belønning → Kan
  // hente + linje, og sorteres OVER Ola 6/10. Kari 0/10 = nettopp innløst, ny runde. pct:50.
  paa_innlost:{ enabled:true, threshold:10, pct:50, count_history:true, activated_at:'2026-07-01T10:00:00Z',
               participants:[
                 { customer_id:1,  name:'Amir Haddad',   phone:'99887766', opt_in_at:'2026-07-02', stamps:10, reward_ready:true },
                 { customer_id:10, name:'Mikkel Olsen',   phone:'92223344', opt_in_at:'2026-07-03', stamps:3,  reward_ready:true },
                 { customer_id:3,  name:'Ola Nordmann',   phone:'40011223', opt_in_at:'2026-07-04', stamps:6,  reward_ready:false },
                 { customer_id:2,  name:'Kari Nordmann',  phone:'91234567', opt_in_at:'2026-07-05', stamps:0,  reward_ready:false },
               ], eligible:ELIGIBLE.slice(0,4),
               totals:{ in_progress:9, ready:2, redeemed_month:4, participants:4, eligible:4 } },
};
function router(variant) {
  return route => {
    const req = route.request(); const p = new URL(req.url()).pathname;
    const json = (obj, status=200) => route.fulfill({ status, contentType:'application/json', body:JSON.stringify(obj) });
    if (p === '/api/dashboard/profile')          return json(PROFILE);
    if (p === '/api/dashboard/billing/status')   return json(BILLING);
    if (p === '/api/dashboard/loyalty')          return json(LOYAL[variant]);
    if (/^\/api\/dashboard\/customers\/\d+\/loyalty$/.test(p) && req.method()==='PUT')
      return json({ customer_id:0, opt_in:true, opt_in_at:'2026-09-07T10:00:00Z', has_unused_reward:false });
    if (p === '/api/dashboard/attribution')      return json({ period:'maaned', rebooking:{count:0,revenue:0}, vervet:{count:0,revenue:0}, recovery:{count:0,revenue:0}, total:{count:0,revenue:0} });
    if (p === '/api/dashboard/momentum')         return json({ show:false });
    // /customers/recent brukes ikke lenger av lojalitet (kandidater = eligible fra /loyalty).
    // Verving kaller den fortsatt ved Vekst-last → tom liste holder den feilfri.
    const listeAktig = /images|bookings|recent|services|hours|winback|referrals|rebooking|sms-logg/.test(p);
    return json(listeAktig ? [] : {});
  };
}

const MAAL = `() => {
  const el = document.querySelector('#loyalOversikt');
  const totals = [...document.querySelectorAll('#loyalOversikt .kl-tot')].map(t =>
    (t.querySelector('.v')?.textContent||'') + ' ' + (t.querySelector('.l')?.textContent||''));
  const rows = [...document.querySelectorAll('#loyalOversikt .kl-drow')].map(r =>
    (r.querySelector('.wb-name')?.textContent||'') + ' | ' +
    (r.querySelector('.kl-count')?.textContent||'') +
    (r.querySelector('.rpill.ok') ? ' | KLAR' : ''));
  const leggWrap = document.querySelector('#loyalLeggTilWrap');
  const leggRader = [...document.querySelectorAll('#loyalLeggTil .wb-row .wb-name')].map(n => n.textContent);
  const leggMeta = [...document.querySelectorAll('#loyalLeggTil .wb-row .wb-meta')].map(n => n.textContent.trim());
  const sett = document.querySelector('#loyalSett');
  const pctSel = document.querySelector('#loyalPct');
  return {
    empty: el?.querySelector('.wb-empty')?.textContent || '',
    slaaPaa: !!document.querySelector('#loyalSlaaPaa'),
    fjernN: document.querySelectorAll('#loyalOversikt .kl-remove').length,
    totals, rows,
    settVis: sett ? !sett.hidden : false,
    terskel: document.querySelector('#loyalThreshold')?.value || '',
    pctTekst: (pctSel && pctSel.selectedIndex>=0) ? pctSel.options[pctSel.selectedIndex].textContent : '',
    leggVis: leggWrap ? !leggWrap.hidden : false,
    leggRader, leggMeta,
    mer: (() => { const b = document.querySelector('#loyalLeggTilMore'); return b && !b.hidden ? b.textContent.trim() : ''; })(),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  };
}`;

// Viewport-slices: fast 320×720, scroll HELE veien ned i kortet, nummererte segmenter (01,02,…).
// Faste barer (topp-nav sticky, bunn-nav, hjelpe-pill) nøytraliseres så de ikke dekker hver slice.
const VIEW_H = 720, STEP = 680;   // 40px overlapp mellom slices så ingenting faller mellom to bilder
const SKJUL_BARER = `nav.nav{position:static!important} .bunn-nav{display:none!important} .sjekk-pill-wrap{display:none!important}`;
// Rydd gamle loyal-*.png (både gamle element-shots og forrige slice-runde) så bare denne runden ligger igjen.
for (const f of fs.readdirSync(OUT)) { if (/^loyal-.*\.png$/.test(f)) { try { fs.rmSync(path.join(OUT, f)); } catch(e){} } }

const browser = await chromium.launch();
const rad = [];
for (const variant of ['av','paa_tom','paa_liste','paa_innlost']) {
  for (const tema of ['dark','light']) {
    const page = await browser.newPage({ viewport:{ width:320, height:VIEW_H }, deviceScaleFactor:2 });
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch(e){} }, tema);
    await page.route('**/api/**', router(variant));
    await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil:'networkidle' });
    await page.addStyleTag({ content: SKJUL_BARER });
    await page.evaluate(() => switchPanel('vekst'));
    await page.waitForTimeout(1000);
    await page.evaluate(() => { const h=document.querySelector('#accLoyal .acc-head'); if(h && h.getAttribute('aria-expanded')!=='true') h.click(); });
    await page.waitForTimeout(350);
    const m = await page.evaluate(eval(MAAL));
    const box = await page.evaluate(() => {
      const el=document.querySelector('#accLoyal'); const r=el.getBoundingClientRect();
      return { top:r.top+window.scrollY, height:r.height, pageH:document.documentElement.scrollHeight };
    });
    const segs = Math.max(1, Math.ceil(box.height / STEP));
    for (let i=0;i<segs;i++){
      let y = box.top + i*STEP;
      y = Math.min(y, Math.max(0, box.pageH - VIEW_H));   // aldri scroll forbi sidebunn
      await page.evaluate(sy => window.scrollTo(0, sy), y);
      await page.waitForTimeout(140);
      const nn = String(i+1).padStart(2,'0');
      await page.screenshot({ path:`${OUT}/loyal-${variant}-${tema}-${nn}.png`, fullPage:false });
    }
    rad.push({ variant, tema, segs, sett:m.settVis, terskel:m.terskel, belonn:m.pctTekst,
      delt:m.rows.length, fjern:m.fjernN, leggVis:m.leggVis, kand:m.leggRader.length, mer:m.mer, leggMeta:m.leggMeta,
      slaaPaa:m.slaaPaa, overflow:m.overflow, jsfeil: errs.length ? errs.join('; ') : 'ingen' });
    await page.close();
  }
}
console.table(rad);
const hvor = r => `${r.variant}/${r.tema}`, alle = v => rad.filter(r => r.variant === v);
const avvik = (rader, f, d) => rader.filter(r => !f(r)).map(r => `${hvor(r)}: ${d(r)}`).join(' | ');
sjekk(rad.every(r => r.jsfeil === 'ingen'), '\nOversikt: ingen JS-feil', avvik(rad, r => r.jsfeil === 'ingen', r => r.jsfeil));
sjekk(rad.every(r => r.overflow === 0), 'Oversikt: ingen overflow @320', avvik(rad, r => r.overflow === 0, r => r.overflow));
sjekk(alle('av').every(r => !r.leggVis && r.slaaPaa && !r.sett && r.delt === 0), 'av: «Slå på», ingen innstillinger, ingen «legg til», ingen deltakere',
  avvik(alle('av'), r => !r.leggVis && r.slaaPaa && !r.sett && r.delt === 0, r => JSON.stringify({ leggVis: r.leggVis, slaaPaa: r.slaaPaa, sett: r.sett, delt: r.delt })));
// Kandidater = eligible fra /loyalty (backend-filtrert). LOYAL_FORST = 3 vises, resten bak «Vis flere (N)».
sjekk(alle('paa_tom').every(r => r.kand === 3 && r.mer === 'Vis flere (2)' && r.delt === 0), 'paa_tom (5 kandidater): 3 vist + «Vis flere (2)», ingen deltakere',
  avvik(alle('paa_tom'), r => r.kand === 3 && r.mer === 'Vis flere (2)' && r.delt === 0, r => `${r.kand} vist, «${r.mer}», ${r.delt} deltakere`));
sjekk(alle('paa_liste').every(r => r.kand === 3 && r.mer === 'Vis flere (1)' && r.delt === 5 && r.fjern === 5), 'paa_liste (4 kandidater, 5 deltakere): 3 vist + «Vis flere (1)», 5 rader med fjern-knapp',
  avvik(alle('paa_liste'), r => r.kand === 3 && r.mer === 'Vis flere (1)' && r.delt === 5 && r.fjern === 5, r => `${r.kand} vist, «${r.mer}», ${r.delt}/${r.fjern}`));
sjekk(alle('paa_innlost').every(r => r.delt === 4 && r.fjern === 4), 'paa_innlost: 4 deltakere med fjern-knapp', avvik(alle('paa_innlost'), r => r.delt === 4 && r.fjern === 4, r => `${r.delt}/${r.fjern}`));
sjekk(rad.filter(r => r.kand).every(r => r.leggMeta.length === r.kand && r.leggMeta.every(t => /^\d+ besøk · /.test(t))), 'kandidat-meta: «N besøk · …» (completed_count + ferskhet) på hver kandidat',
  avvik(rad.filter(r => r.kand), r => r.leggMeta.every(t => /^\d+ besøk · /.test(t)), r => JSON.stringify(r.leggMeta)));
sjekk(alle('paa_innlost').every(r => r.belonn === '50 % rabatt') && alle('paa_liste').every(r => r.belonn === 'Gratis klipp'), 'belønning: pct 50 → «50 % rabatt», pct 100 → «Gratis klipp»',
  avvik(alle('paa_innlost').concat(alle('paa_liste')), r => r.belonn === (r.variant === 'paa_innlost' ? '50 % rabatt' : 'Gratis klipp'), r => r.belonn));

// Rekkefølge-sjekk: kan-hente øverst, så flest stamps. paa_innlost viser 10/10 (Kan hente) øverst
// og 0/10 (fersk runde etter innløsning) nederst i samme liste.
for (const variant of ['paa_liste','paa_innlost']) {
  const page = await browser.newPage({ viewport:{ width:375, height:1200 }, deviceScaleFactor:2 });
  await page.route('**/api/**', router(variant));
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil:'networkidle' });
  await page.evaluate(() => switchPanel('vekst'));
  await page.waitForTimeout(900);
  await page.evaluate(() => { const h=document.querySelector('#accLoyal .acc-head'); if(h) h.click(); });
  await page.waitForTimeout(300);
  const rows = await page.evaluate(() => [...document.querySelectorAll('#loyalOversikt .kl-drow')].map(r => ({
    navn:r.querySelector('.wb-name')?.textContent, teller:r.querySelector('.kl-count')?.textContent,
    klar:!!r.querySelector('.rpill.ok'), note:r.querySelector('.kl-note')?.textContent||'' })));
  console.log(`\n=== Rekkefølge (${variant}) — kan-hente først, så flest klipp ===`);
  rows.forEach((r,i)=>console.log(`  ${i+1}. ${r.navn}  ${r.teller}  ${r.klar?'[Kan hente]':''} ${r.note?('· '+r.note):''}`));
  const klipp = r => parseInt(r.teller, 10);
  const sortert = rows.every((r, i) => i === 0 || (rows[i-1].klar && !r.klar) || (rows[i-1].klar === r.klar && klipp(rows[i-1]) >= klipp(r)));
  const forventet = variant === 'paa_liste' ? 'Amir Haddad,Kari Nordmann,Ola Nordmann,Emily Johnson,Jonas Berg' : 'Amir Haddad,Mikkel Olsen,Ola Nordmann,Kari Nordmann';
  sjekk(sortert && rows.map(r => r.navn).join() === forventet, `${variant}: kan-hente øverst, så flest klipp`, rows.map(r => `${r.navn} ${r.teller}${r.klar ? ' KLAR' : ''}`).join(' · '));
  if (variant === 'paa_innlost') { const mk = rows.find(r => r.navn === 'Mikkel Olsen');
    sjekk(mk && mk.klar && mk.note === 'Ubrukt belønning fra forrige runde', 'paa_innlost: Mikkel 3/10 med ubrukt belønning → «Kan hente» + «Ubrukt belønning fra forrige runde»', JSON.stringify(mk)); }
  await page.close();
}

// ── Innstillinger med selectene «åpne» ──────────────────────────────────────────────────────────
// Native <select>-dropdown kan ikke screenshotes åpen i Playwright (OS-tegnet). size=antall
// alternativer gjør den til en listbox der ALLE alternativene vises inline. 320, mørk.
{
  const page = await browser.newPage({ viewport:{ width:320, height:1400 }, deviceScaleFactor:2 });
  const errs=[]; page.on('pageerror',e=>errs.push(e.message));
  await apnAccLoyal(page,'paa_liste','dark');
  const antT = await page.evaluate(()=>document.querySelector('#loyalThreshold').options.length);
  const pctInfo = await page.evaluate(()=>{ const s=document.querySelector('#loyalPct');
    return { labels:[...s.options].map(o=>o.textContent), valgt:s.options[s.selectedIndex]?.textContent }; });
  // LUKKET tilstand FØRST — slik barbereren faktisk ser den (vanlig <select>, ingen size satt).
  // De åpne listbox-variantene under er KUN render-triks for å vise alle alternativene i ett bilde.
  await page.locator('#loyalSett').screenshot({ path:`${OUT}/loyal-innst-lukket-dark.png` });
  await page.evaluate(()=>{ const s=document.querySelector('#loyalThreshold'); s.size=s.options.length; });
  await page.waitForTimeout(150);
  await page.locator('#loyalSett').screenshot({ path:`${OUT}/loyal-terskelvalg-dark.png` });
  await page.evaluate(()=>{ document.querySelector('#loyalThreshold').size=0; const s=document.querySelector('#loyalPct'); s.size=s.options.length; });
  await page.waitForTimeout(150);
  await page.locator('#loyalSett').screenshot({ path:`${OUT}/loyal-belonningvalg-dark.png` });
  console.log(`\n=== Select-alternativer (åpne) ===`);
  console.log(`  terskel=${antT} (5–20 ⇒ 16)`);
  console.log(`  belønning (skal være 4: 25/50/75/Gratis klipp): ${JSON.stringify(pctInfo.labels)} · default valgt="${pctInfo.valgt}"`);
  console.log(`  LUKKET (som barbereren ser den): ${OUT}\\loyal-innst-lukket-dark.png`);
  console.log(`  ${OUT}\\loyal-terskelvalg-dark.png`);
  console.log(`  ${OUT}\\loyal-belonningvalg-dark.png`);
  sjekk(antT === 16, 'terskel-valget har 16 alternativer (5–20)', antT);
  sjekk(pctInfo.labels.join() === '25 % rabatt,50 % rabatt,75 % rabatt,Gratis klipp' && pctInfo.valgt === 'Gratis klipp', 'belønning: 25/50/75 % + «Gratis klipp», «Gratis klipp» valgt ved pct 100', JSON.stringify(pctInfo));
  sjekk(!errs.length, 'select-ene: ingen JS-feil', errs.join(' | '));
  await page.close();
}
// Lagret verdi UTENFOR de fire (pct:30) → skal vises som EGET alternativ, ikke snappet til nærmeste.
{
  const page = await browser.newPage({ viewport:{ width:320, height:900 }, deviceScaleFactor:2 });
  const errs=[]; page.on('pageerror',e=>errs.push(e.message));
  await page.addInitScript(()=>{ try{localStorage.setItem('bhq-theme','dark');}catch(e){} });
  await page.route('**/api/**', route=>{
    const p=new URL(route.request().url()).pathname;
    const j=o=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)});
    if(p==='/api/dashboard/profile')return j(PROFILE);
    if(p==='/api/dashboard/billing/status')return j(BILLING);
    if(p==='/api/dashboard/loyalty')return j({enabled:true,threshold:10,pct:30,count_history:false,participants:[],eligible:[],totals:{in_progress:0,ready:0,redeemed_month:0,participants:0,eligible:0}});
    return j(/images|bookings|recent|services|hours|winback|referrals|rebooking|sms-logg|stats|attribution|momentum/.test(p)?[]:{});
  });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`,{waitUntil:'networkidle'});
  await page.evaluate(()=>switchPanel('vekst')); await page.waitForTimeout(900);
  await page.evaluate(()=>{const h=document.querySelector('#accLoyal .acc-head'); if(h)h.click();}); await page.waitForTimeout(250);
  const info = await page.evaluate(()=>{ const s=document.querySelector('#loyalPct');
    return { labels:[...s.options].map(o=>o.textContent), valgt:s.options[s.selectedIndex]?.textContent }; });
  console.log(`  lagret utenfor settet (pct:30): ${JSON.stringify(info.labels)} · valgt="${info.valgt}" (skal ha «30 % rabatt» som eget, valgt) | JS-feil:${errs.length}`);
  sjekk(info.labels.includes('30 % rabatt') && info.valgt === '30 % rabatt' && info.labels.length === 5 && !errs.length, 'lagret pct 30 (utenfor settet): eget alternativ «30 % rabatt», valgt — ikke snappet til nærmeste',
    JSON.stringify({ ...info, errs }));
  await page.close();
}

// ── Interaktive tilstander: Fjern-bekreftelse + av-bryter-advarsel (320, begge temaer) ──────────
async function apnAccLoyal(page, variant, tema){
  await page.addInitScript(t=>{try{localStorage.setItem('bhq-theme',t);}catch(e){}},tema);
  await page.route('**/api/**', router(variant));
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, {waitUntil:'networkidle'});
  await page.addStyleTag({content:SKJUL_BARER});
  await page.evaluate(()=>switchPanel('vekst'));
  await page.waitForTimeout(900);
  await page.evaluate(()=>{const h=document.querySelector('#accLoyal .acc-head'); if(h)h.click();});
  await page.waitForTimeout(300);
}
// De tre bekreftelses-boksene, 320 + desktop (1280), begge temaer. Element-screenshot av selve
// boksen så knappene er lesbare på begge bredder. Måler også knappe-klasser/bakgrunn for å bekrefte
// at endrings-bekreftelsen bruker .btn/.btn-outline (ikke ustylte systemknapper).
console.log('\n=== Interaktive tilstander (knappestiler) ===');
for (const bredde of [320,1280]) {
  for (const tema of ['dark','light']) {
    // Fjern-bekreftelse
    {
      const page = await browser.newPage({ viewport:{width:bredde,height:900}, deviceScaleFactor:2 });
      const errs=[]; page.on('pageerror',e=>errs.push(e.message));
      await apnAccLoyal(page,'paa_liste',tema);
      await page.evaluate(()=>{ document.querySelector('#loyalOversikt .kl-drow .kl-remove')?.click(); });
      await page.waitForTimeout(200);
      const knp = await page.evaluate(()=>[...document.querySelectorAll('#loyalOversikt .kl-drow .kl-act button')].map(b=>({t:b.textContent,cls:b.className})));
      await page.locator('#loyalOversikt .kl-drow').first().screenshot({path:`${OUT}/loyal-zfjern-${tema}-${bredde}.png`});
      console.log(`  Fjern (${tema}/${bredde}): ${JSON.stringify(knp)} | JS-feil:${errs.length}`);
      sjekk(knp.map(k => k.t).join() === 'Fjern,Avbryt' && !errs.length, `Fjern-bekreftelse (${tema}/${bredde}): «Fjern» + «Avbryt» under raden`, JSON.stringify({ knp, errs }));
      await page.close();
    }
    // Av-bryter-advarsel
    {
      const page = await browser.newPage({ viewport:{width:bredde,height:900}, deviceScaleFactor:2 });
      const errs=[]; page.on('pageerror',e=>errs.push(e.message));
      await apnAccLoyal(page,'paa_liste',tema);
      await page.evaluate(()=>{ const t=document.querySelector('#tog-loyal'); t.checked=false; t.dispatchEvent(new Event('change',{bubbles:true})); });
      await page.waitForTimeout(200);
      const knp = await page.evaluate(()=>[...document.querySelectorAll('#loyalOffWarn button')].map(b=>({t:b.textContent,cls:b.className})));
      await page.locator('#loyalOffWarn').screenshot({path:`${OUT}/loyal-zavvarsel-${tema}-${bredde}.png`});
      console.log(`  Av-advarsel (${tema}/${bredde}): ${JSON.stringify(knp)} | JS-feil:${errs.length}`);
      sjekk(knp.map(k => k.t).join() === 'Slå av likevel,Avbryt' && !errs.length, `Av-advarsel (${tema}/${bredde}): «Slå av likevel» + «Avbryt»`, JSON.stringify({ knp, errs }));
      await page.close();
    }
    // Endrings-bekreftelse (den som var ustylt) — skal nå ha .btn (Lagre) + .btn-outline (Avbryt).
    {
      const page = await browser.newPage({ viewport:{width:bredde,height:900}, deviceScaleFactor:2 });
      const errs=[]; page.on('pageerror',e=>errs.push(e.message));
      await apnAccLoyal(page,'paa_liste',tema);
      await page.evaluate(()=>{ const s=document.querySelector('#loyalPct'); s.value='50'; s.dispatchEvent(new Event('change',{bubbles:true})); });
      await page.waitForTimeout(200);
      const knp = await page.evaluate(()=>[...document.querySelectorAll('#loyalSaveWarn button')].map(b=>({t:b.textContent,cls:b.className,bg:getComputedStyle(b).backgroundColor})));
      await page.locator('#loyalSaveWarn').screenshot({path:`${OUT}/loyal-zendring-${tema}-${bredde}.png`});
      console.log(`  Endring (${tema}/${bredde}): ${JSON.stringify(knp)} | JS-feil:${errs.length}`);
      const [lagre, avbryt] = knp;
      sjekk(lagre && lagre.t === 'Lagre' && /(^| )btn( |$)/.test(lagre.cls) && lagre.bg !== 'rgba(0, 0, 0, 0)' && avbryt && avbryt.t === 'Avbryt' && /btn-outline/.test(avbryt.cls) && !errs.length,
        `Endrings-bekreftelse (${tema}/${bredde}): «Lagre» = .btn (fylt), «Avbryt» = .btn-outline`, JSON.stringify({ knp, errs }));
      await page.close();
    }
  }
}

// ── Innstillings-seksjonen (rydding): etikett-kontrast, rad-avstand, stabling <400, hjelpetekst ──
// Screenshotter #loyalSett @320 og 375, mørk og lys. Måler at etiketten = overskriftsfargen (--ink).
console.log('\n=== Innstillinger (rydding) ===');
for (const tema of ['dark','light']) {
  for (const bredde of [320,375]) {
    const page = await browser.newPage({ viewport:{ width:bredde, height:1000 }, deviceScaleFactor:2 });
    const errs=[]; page.on('pageerror',e=>errs.push(e.message));
    await apnAccLoyal(page,'paa_liste',tema);
    const alle = await page.evaluate(()=> [...document.querySelectorAll('#loyalSett .seg-lead')].map(el=>({
      t: el.textContent.trim().slice(0,22), farge: getComputedStyle(el).color, tag: el.tagName })));
    console.log(`  [${tema}/${bredde}] etiketter:`, alle.map(a=>`${a.tag}"${a.t}"=${a.farge}`).join('  '));
    const c = await page.evaluate(()=>{
      const leads=[...document.querySelectorAll('#loyalSett .seg-line')];
      // Vertikal avstand mellom radene: topp-til-topp for de fire seg-line-radene.
      const tops=leads.map(el=>el.getBoundingClientRect().top);
      const gaps=tops.slice(1).map((t,i)=>Math.round(t-tops[i]));
      return {
        label:   getComputedStyle(document.querySelector('#loyalSett .seg-lead')).color,
        heading: getComputedStyle(document.querySelector('#loyalOversikt .block-h')).color,
        gaps,
        note:    document.querySelector('#loyalHistoryNote')?.textContent||'',
        selW:    [...document.querySelectorAll('#loyalSett .kl-select')].map(s=>Math.round(s.getBoundingClientRect().width)),
      };
    });
    await page.locator('#loyalSett').screenshot({ path:`${OUT}/loyal-innstillinger-${tema}-${bredde}.png` });
    console.log(`  ${tema}/${bredde}: etikett==overskrift:${c.label===c.heading} · radavstand(topp-topp):${JSON.stringify(c.gaps)} · selectbredder:${JSON.stringify(c.selW)} | JS-feil:${errs.length}`);
    console.log(`     ${OUT}\\loyal-innstillinger-${tema}-${bredde}.png`);
    sjekk(c.label === c.heading && alle.length === 4 && c.selW.length === 2 && c.selW.every(w => w > 0 && w <= bredde - 32) && !errs.length,
      `Innstillinger (${tema}/${bredde}): fire etiketter i overskriftsfargen, selectene innenfor bredden`, JSON.stringify({ label: c.label, heading: c.heading, etiketter: alle.length, selW: c.selW, errs }));
    await page.close();
  }
}
console.log('  hjelpetekst (av): "Slås den på, …" — betinget, beskriver ikke en tilstand som ikke gjelder.');

// ── STEG 3: pill på booking-rader (Oversikt › Kommende bookinger) ────────────────────────────────
// «Lojalitet · Gratis klipp» (pct 100) / «Lojalitet · X %» (ellers). Verving-pill til sammenligning.
console.log('\n=== STEG 3: booking-pill ===');
{
  const iso = h => new Date(Date.now()+h*3600000).toISOString();
  // Minst 24 t fram: KOMMENDE (#upcomingList) viser dagene ETTER i dag. Med +3/5/7 t havnet de i I DAG når testen
  // gikk tidlig på dagen, og pillene manglet i Kommende uten at noe feilet.
  const BOOKINGS = [
    { id:1, name:'Ola Nordmann',  service:'Herreklipp', start:iso(26), status:'booket', referral_discount:{ rolle:'lojalitet', pct:100 } },
    { id:2, name:'Kari Nordmann', service:'Skin fade',  start:iso(28), status:'booket', referral_discount:{ rolle:'lojalitet', pct:50 } },
    { id:3, name:'Petter Hansen', service:'Klipp',      start:iso(30), status:'booket', referral_discount:{ rolle:'verver',   pct:20 } },
  ];
  for (const tema of ['dark','light']) {
    const page = await browser.newPage({ viewport:{ width:320, height:900 }, deviceScaleFactor:2 });
    const errs=[]; page.on('pageerror',e=>errs.push(e.message));
    await page.addInitScript(t=>{try{localStorage.setItem('bhq-theme',t);}catch(e){}},tema);
    await page.route('**/api/**', route=>{
      const p=new URL(route.request().url()).pathname;
      const j=o=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)});
      if(p==='/api/dashboard/profile')return j(PROFILE);
      if(p==='/api/dashboard/billing/status')return j(BILLING);
      if(p==='/api/dashboard/bookings')return j(BOOKINGS);
      return j(/images|recent|services|hours|winback|referrals|rebooking|sms-logg|stats|attribution|momentum|loyalty/.test(p)?[]:{});
    });
    await page.goto(`http://localhost:${PORT}/no/dashboard.html`,{waitUntil:'networkidle'});
    await page.addStyleTag({content:SKJUL_BARER});
    await page.waitForTimeout(900);   // Oversikt er standardpanel → Kommende laster ved init
    const pills = await page.evaluate(()=>[...document.querySelectorAll('#upcomingList .rpill')].map(p=>p.textContent.trim()));
    await page.evaluate(()=>{const e=document.querySelector('#upcomingList'); if(e)e.scrollIntoView({block:'start'});});
    await page.waitForTimeout(150);
    await page.screenshot({path:`${OUT}/loyal-pill-${tema}-01.png`, fullPage:false});
    console.log(`  Kommende-pills (${tema}): ${JSON.stringify(pills)} | JS-feil:${errs.length}`);
    sjekk(pills.join() === 'Lojalitet · Gratis klipp,Lojalitet · 50 %,Verve-bonus · 20%' && !errs.length, `Kommende-pills (${tema}): «Lojalitet · Gratis klipp», «Lojalitet · 50 %», verving til sammenligning`, JSON.stringify({ pills, errs }));
    await page.close();
  }
}

// ── STEG 4: Gratis (internt basis) — lås-merke, INGEN datahenting (guard-verifisering) ────────────
// Lojalitet er en HANDLING-flate: lesbar, låst med settHandlingsLaas (.handlingslaas + .laas-merke «Vekst»), uten skjold
// og uten «Eksempel»-merke (skjoldet og attribusjonskortet er borte siden 17.11/27.11). Kundedata-loaderne henter IKKE.
console.log('\n=== STEG 4: Gratis — lås-merke, ingen datahenting ===');
{
  const BILLING_BASIS = { subscription_status:'active', page_status:'live', plan:'basis',
    effective_plan:'basis', effective_plan_grunn:'subscription', trial_days_left:null,
    nedtaking_dager_igjen:null, myk_periode:false, needs_attention:false, attention_grunn:null };
  for (const tema of ['dark','light']) {
    const page = await browser.newPage({ viewport:{ width:320, height:900 }, deviceScaleFactor:2 });
    const errs=[]; page.on('pageerror',e=>errs.push(e.message));
    const fetched={loyalty:false,winback:false,referrals:false,recent:false,settings:false};
    await page.addInitScript(t=>{try{localStorage.setItem('bhq-theme',t);}catch(e){}},tema);
    await page.route('**/api/**', route=>{
      const p=new URL(route.request().url()).pathname;
      const j=o=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)});
      if(p==='/api/dashboard/profile')return j(PROFILE);
      if(p==='/api/dashboard/billing/status')return j(BILLING_BASIS);
      if(p==='/api/dashboard/loyalty'){fetched.loyalty=true;return j({});}       // skal ALDRI treffes i basis
      if(p==='/api/dashboard/winback'){fetched.winback=true;return j({no_show:[],lapsed:[]});}
      if(p==='/api/dashboard/referrals'){fetched.referrals=true;return j([]);}
      if(p==='/api/dashboard/customers/recent'){fetched.recent=true;return j({customers:[]});}
      if(p==='/api/dashboard/settings'){fetched.settings=true;return j({});}      // påminnelse (IKKE låst) → forventet TRUE
      return j(/images|bookings|services|hours|sms-logg|stats|attribution|momentum/.test(p)?[]:{});
    });
    await page.goto(`http://localhost:${PORT}/no/dashboard.html`,{waitUntil:'networkidle'});
    await page.addStyleTag({content:SKJUL_BARER});
    await page.evaluate(()=>switchPanel('vekst'));
    await page.waitForTimeout(1400);
    const m = await page.evaluate(()=>({
      laast: document.querySelector('#accLoyal')?.classList.contains('handlingslaas') || false,
      laasMerke: (document.querySelector('#accLoyal .laas-merke')?.textContent || '').trim(),
      skjold: !!document.querySelector('#accLoyal .skjold'),
      eksempel: !!document.querySelector('#accLoyal .eksempel-merke'),
    }));
    await page.screenshot({path:`${OUT}/loyal-skjold-basis-${tema}.png`, fullPage:true});
    console.log(`  Gratis (${tema}): låst=${m.laast} lås-merke=«${m.laasMerke}» skjold=${m.skjold} eksempel=${m.eksempel}`);
    console.log(`     datahenting: loyalty=${fetched.loyalty} winback=${fetched.winback} referrals=${fetched.referrals} recent=${fetched.recent} settings=${fetched.settings}(påminnelse, forventet) | JS-feil:${errs.length}`);
    sjekk(m.laast && /Vekst/.test(m.laasMerke) && !m.skjold && !m.eksempel, `Gratis (${tema}): lojalitet låst med lås-merket «Vekst», uten skjold og «Eksempel»`, JSON.stringify(m));
    sjekk(!fetched.loyalty && !fetched.winback && !fetched.referrals && !fetched.recent && fetched.settings && !errs.length,
      `Gratis (${tema}): ingen henting av /loyalty, /winback, /referrals, /customers/recent (bare /settings for påminnelsen)`, JSON.stringify({ fetched, errs }));
    console.log(`     ${OUT}\\loyal-skjold-basis-${tema}.png`);
    await page.close();
  }
}

await browser.close(); server.close();
ferdig();   // minst én NEI -> exit 1 (fixtures/sjekk.mjs)

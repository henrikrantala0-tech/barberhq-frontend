// Oversikt › «Siste bookinger» + liten blå «Ny» etter navnet i I dag og Kommende (Oversikt-utvidelsen, steg 2 — 29.11.2026).
//
// Kontrakt: GET /api/dashboard/bookings (30 dager bakover, med created_at + kilde) mater alt. POST /api/dashboard/oversikt/sett
// → {forrige, sett}: bookinger fra bookingsiden med created_at > forrige får «Ny». «Kom ikke»/«Angre» = PATCH
// /bookings/:id {status:'ikke_mott'|'bekreftet'} (steg 1).
// Verifiserer (måler, ikke bare bilde):
//   • Siste bookinger står rett under Nøkkeltall; passerte timer (start ≤ nå, ikke avlyst) nyeste først, gruppert «I dag» /
//     «I går» / «Fredag 27. nov»; 5 først, «Vis flere» legger på; følger IKKE periodevelgeren
//   • rad: klokkeslett · navn / tjeneste · pris / «Kom ikke»; pris grønn når timen er over, ikke grønn mens den pågår;
//     «Kom ikke» = 13 px som tjenesteteksten, uten ramme/flate, trykkflate ≥ 44 px
//   • trykk → PATCH ikke_mott, «Kom ikke» blir «Angre», pris grå gjennomstreket, ingen merkelapp, radhøyden står, detaljflaten åpnes ikke,
//     /stats hentes på nytt; Angre → PATCH bekreftet; PATCH 500 → feil i raden
//   • «Ny»: bare bookinger fra bookingsiden laget etter «forrige» — rett etter navnet i I dag (neste + rader) og Kommende;
//     manuelle og eldre uten; liten og blå; raden blir ikke høyere; forrige null / 500 → ingen «Ny»; ÉN POST ved lasting, ingen
//     ny innen ett minutt ved fanebytte
//   • tomt: ny barber → seksjonen skjult; historikk uten timer siste 30 dager → «Ingen bookinger de siste 30 dagene.»;
//     én time → én rad, ingen «Vis flere»
//   • INGEN request mot prod: alt under /api/** mockes, resten avbrytes og telles
// Skjermbilder (mørk 320/375, lys 375): .render-ut/siste-bookinger/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT  = process.env.OUT || path.resolve(import.meta.dirname, '../../.render-ut/siste-bookinger');
fs.rmSync(OUT,{recursive:true,force:true}); fs.mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css',
            '.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const server=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end('404');return;}
    r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(b);});});
await new Promise(r=>server.listen(0,r));
const PORT=server.address().port;

// Fast «nå»: tirsdag 1.12.2026 13:20 Oslo (UTC+1). «Sist sett» = mandag 30.11 kl. 20:00.
const NAA=new Date('2026-12-01T12:20:00Z');
const FORRIGE='2026-11-30T19:00:00Z';
const GAMMEL='2026-11-20T10:00:00Z', NY='2026-12-01T07:30:00Z';   // created_at før / etter forrige
const PROFIL={hasPassword:true,name:'Sander',shop:'Saxe Cuts',email:'s@example.no',slug:'saxe-cuts'};
const BILLING={subscription_status:'active',page_status:'live',plan:'vekst',effective_plan:'vekst',effective_plan_grunn:'subscription',
  trial_start_at:null,trial_days_left:null,trial_ends_at:null,days_left:null,needs_attention:false,attention_grunn:null,
  cancel_at_period_end:false,current_period_end:'2026-12-27T00:00:00Z',sms_pakke_kan_kjopes:false};
const UUID=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const bk=(n,name,service,startZ,min,pris,x={})=>{const s=new Date(startZ);return {id:UUID(n),name,service,start:s.toISOString(),
  end:new Date(s.getTime()+min*60000).toISOString(),status:'bekreftet',kilde:'bookingside',phone:'+4791234567',
  price_nok:pris,price_label:pris+' kr',created_at:GAMMEL,...x};};
const REALISTISK=()=>[
  // passerte (Siste bookinger)
  bk(1,'Jonas Berg','Skin fade','2026-12-01T08:00:00Z',40,450),
  bk(2,'Ali Hassan','Klipp + skjegg','2026-12-01T09:00:00Z',45,550,{status:'ikke_mott'}),
  bk(3,'Markus Lie','Klipp','2026-12-01T10:30:00Z',30,350,{referral_discount:{rolle:'ny',pct:20,price_after_nok:280}}),
  bk(4,'Emil Nordby','Skin fade','2026-12-01T12:00:00Z',40,450),                         // pågår (13:00–13:40)
  bk(5,'Kristian Aas','Klipp','2026-11-30T09:00:00Z',30,350),
  bk(6,'Daniel Ruud','Skin fade','2026-11-30T11:00:00Z',40,450,{kilde:'manuell',phone:null}),
  bk(7,'Thomas Bakke','Skjegg','2026-11-27T14:00:00Z',20,200),
  bk(8,'Avlyst Person','Klipp','2026-11-30T13:00:00Z',30,350,{status:'avlyst'}),
  // kommende
  bk(11,'Henrik Dahl','Klipp','2026-12-01T13:30:00Z',30,350,{created_at:NY}),               // ny, bookingside → «Ny» (neste)
  bk(12,'Oskar Strand','Skjegg','2026-12-01T15:00:00Z',20,200,{created_at:NY,kilde:'manuell'}), // ny, manuell → ingen «Ny»
  bk(13,'Sindre Moe','Skin fade','2026-12-01T16:30:00Z',40,450),                           // gammel → ingen «Ny»
  bk(14,'Ola Nordmann','Klipp','2026-12-02T09:00:00Z',30,350,{created_at:NY}),              // ny i Kommende → «Ny»
  bk(15,'Per Hansen','Klipp','2026-12-03T11:00:00Z',30,350),                                // gammel → ingen «Ny»
];
const dag=(d,revenue,count)=>({day:d,revenue,count,new:1,returning:count-1});
const STATS={daily:[dag('2026-11-24',2100,5),dag('2026-11-26',900,2),dag('2026-11-30',350,1),dag('2026-12-01',730,2)],
  months:[{ym:'2026-10',customers:27},{ym:'2026-11',customers:22},{ym:'2026-12',customers:2}],
  months_with_data:['2026-10','2026-11','2026-12'],completed_all_time:142,record_customers_month:{ym:'2026-10',customers:27},
  current_week_revenue:730,best_week_revenue:6000,best_week_start:'2026-09-07',weekly_revenue:[]};
const STATS_TOM={daily:[],months:[],months_with_data:[],completed_all_time:0,record_customers_month:null,weekly_revenue:[]};

let prodSluppet=0;
const browser=await chromium.launch();
async function nySide(bredde,st,{tema='dark'}={}){
  const ctx=await browser.newContext({viewport:{width:bredde,height:900},deviceScaleFactor:2,colorScheme:tema,reducedMotion:'reduce',timezoneId:'Europe/Oslo'});
  const page=await ctx.newPage();
  await page.clock.setFixedTime(NAA);
  await page.addInitScript(t=>{ try{ localStorage.setItem('bhq-theme',t); }catch(e){} },tema);
  const s={errs:[],patch:[],stats:0,sett:0};
  page.on('pageerror',e=>s.errs.push(e.message)); page.on('dialog',d=>d.dismiss());
  await page.route(u=>u.hostname==='api.trybarberhq.com'&&!u.pathname.startsWith('/api/'),r=>{ prodSluppet++; return r.abort(); });
  await page.route('**/api/**',async route=>{
    const req=route.request(), u=new URL(req.url()), p=u.pathname;
    const J=(o,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(o)});
    const m=p.match(/^\/api\/dashboard\/bookings\/([^/]+)$/);
    if(req.method()==='PATCH'&&m){
      const body=JSON.parse(req.postData()||'{}'); s.patch.push({id:m[1],status:body.status});
      if(st.patchFeil) return J({error:'kunne ikke oppdatere booking'},500);
      const b=st.bookinger.find(x=>x.id===m[1]); if(b) b.status=body.status;
      return J({id:m[1],status:body.status});
    }
    if(p==='/api/dashboard/oversikt/sett'&&req.method()==='POST'){ s.sett++;
      if(st.settFeil) return J({error:'x'},500);
      return J({forrige:st.forrige===undefined?FORRIGE:st.forrige,sett:NAA.toISOString()}); }
    if(req.method()!=='GET') return J({ok:true});   // besvares lokalt, aldri videre
    if(p==='/api/dashboard/billing/status') return J(BILLING);
    if(p==='/api/dashboard/profile') return J(PROFIL);
    if(p==='/api/dashboard/stats'){ s.stats++; return J(st.stats); }
    if(p==='/api/dashboard/bookings') return J(st.bookinger);
    if(p==='/api/dashboard/aktivering') return J({har_bookingside_booking:true,har_booking:true});
    if(p==='/api/dashboard/ledige') return J({dato:u.searchParams.get('dato'),antall:0,vis_banner:false});
    if(p==='/api/dashboard/story/ledige-timer/data') return J({tjenester:2,har_ledige:true,apne_dager:4,tilgjengelige_dager:4,dager:[]});
    if(p==='/api/dashboard/loyalty') return J({enabled:false,threshold:10,pct:100,participants:[],eligible:[],totals:{}});
    if(p==='/api/dashboard/preview') return route.fulfill({status:200,contentType:'text/html',body:'<html><body></body></html>'});
    return J(/images|recent|referrals|winback|customers|date-overrides|hours/.test(p)?[]:{});
  });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#idagInnhold .idag-tom, #idagInnhold .idag-neste',{timeout:15000});
  await page.evaluate(()=>document.fonts&&document.fonts.ready);
  await page.waitForTimeout(600);
  return {ctx,page,s};
}
const rapport=[]; let feil=0;
const sjekk=(ok,navn,detalj='')=>{ rapport.push({sjekk:navn,resultat:ok?'OK ✓':'✗ '+String(detalj).slice(0,200)}); if(!ok) feil++; };
async function skudd(page,navn,bredde){
  await page.mouse.move(0,0);
  const h=await page.evaluate(()=>document.documentElement.scrollHeight);
  await page.setViewportSize({width:bredde,height:h}); await page.waitForTimeout(150);
  await page.screenshot({path:path.join(OUT,`${navn}-${bredde}.png`),fullPage:true});
  await page.setViewportSize({width:bredde,height:900});
}
async function skuddSek(page,sel,navn,bredde){ await page.mouse.move(0,0); await page.locator(sel).screenshot({path:path.join(OUT,`${navn}-${bredde}.png`)}); }

const siste=page=>page.evaluate(()=>{
  const sek=document.getElementById('ovsSiste'), v=el=>!!el&&el.checkVisibility();
  const grupper=[...sek.querySelectorAll('.up-gruppe')].map(g=>({dag:g.querySelector('.up-day').textContent,
    rader:[...g.querySelectorAll('.siste-rad')].map(r=>{const k=r.querySelector('.siste-ki'), pr=r.querySelector('.siste-pris'), cs=getComputedStyle(pr);
      return {id:r.dataset.bk,tid:r.querySelector('.up-time').textContent,navn:r.querySelector('.up-name').textContent,
        svc:(r.querySelector('.up-svc')||{}).textContent||'',pris:pr.textContent,prisFarge:cs.color,strek:cs.textDecorationLine,
        merke:!!r.querySelector('.rpill')||/Kom ikke/.test(r.querySelector('.siste-hvem').textContent),knapp:k?k.textContent:null,h:Math.round(r.getBoundingClientRect().height)};})}));
  const rekke=[...document.getElementById('oversikt').children].filter(v).map(e=>e.id||e.className);
  return {synlig:v(sek),etikett:(sek.querySelector('.ovs-etikett')||{}).textContent,grupper,
    rader:grupper.flatMap(g=>g.rader),mer:v(document.getElementById('sisteMer')),tom:(sek.querySelector('.siste-tom')||{}).textContent||null,
    rekke,detalj:!document.getElementById('bkDetailBackdrop').hidden,overflow:document.documentElement.scrollWidth-innerWidth};
});
// «Ny» = .ny-merke med teksten «Ny» rett etter navneteksten (forrige søsken er tekstnoden med navnet).
const prikker=page=>page.evaluate(()=>{
  const ny=el=>{const m=el&&el.querySelector('.ny-merke'); return !!m&&m.textContent==='Ny'&&!!m.previousSibling&&m.previousSibling.nodeType===3;};
  const m=document.querySelector('.ny-merke');
  return {
    idagNeste:ny(document.querySelector('#idagInnhold .idag-neste .idag-navn')),
    idagRader:[...document.querySelectorAll('#idagInnhold .idag-rader .up-row')].map(r=>[r.querySelector('.up-time').textContent,ny(r.querySelector('.up-name'))]),
    kommende:[...document.querySelectorAll('#upcomingList .up-row')].map(r=>[r.querySelector('.up-time').textContent,ny(r.querySelector('.up-name'))]),
    siste:document.querySelectorAll('#ovsSiste .ny-merke').length,
    hoyder:[...document.querySelectorAll('#upcomingList .up-row')].map(r=>Math.round(r.getBoundingClientRect().height)),
    farge:m?getComputedStyle(m).color:null, fs:m?getComputedStyle(m).fontSize:null};
});

// ── 1) Realistisk, 320/375 ────────────────────────────────────────────────────────────────────────────
for(const bredde of [320,375]){
  const st={bookinger:REALISTISK(),stats:STATS};
  const {ctx,page,s}=await nySide(bredde,st), k=`realistisk ${bredde}`;
  let t=await siste(page);
  sjekk(t.synlig&&t.etikett==='Siste bookinger',`${k}: seksjonen «Siste bookinger» vises`,JSON.stringify([t.synlig,t.etikett]));
  sjekk(t.rekke.indexOf('ovsSiste')===t.rekke.indexOf('ovsTall')+1,`${k}: rett under Nøkkeltall`,t.rekke.join(','));
  sjekk(JSON.stringify(t.grupper.map(g=>g.dag))==='["I dag","I går"]',`${k}: dag-overskrifter «I dag», «I går»`,JSON.stringify(t.grupper.map(g=>g.dag)));
  sjekk(JSON.stringify(t.rader.map(r=>r.tid))==='["13:00","11:30","10:00","09:00","12:00"]',`${k}: 5 nyeste først (avlyst ute)`,JSON.stringify(t.rader.map(r=>r.tid)));
  sjekk(t.mer,`${k}: «Vis flere» når det finnes flere`);
  const r=Object.fromEntries(t.rader.map(x=>[x.tid,x]));
  sjekk(r['09:00'].navn==='Jonas Berg'&&r['09:00'].svc==='Skin fade'&&r['09:00'].pris==='450 kr',`${k}: rad = navn, tjeneste, pris`,JSON.stringify(r['09:00']));
  sjekk(/rgb\(62, 207, 126\)/.test(r['09:00'].prisFarge),`${k}: pris grønn når timen er over`,r['09:00'].prisFarge);
  sjekk(!/rgb\(62, 207, 126\)/.test(r['13:00'].prisFarge),`${k}: pris ikke grønn mens timen pågår (13:00)`,r['13:00'].prisFarge);
  sjekk(r['11:30'].pris==='280 kr',`${k}: rabattert pris (det som telles)`,r['11:30'].pris);
  sjekk(!r['10:00'].merke&&r['10:00'].knapp==='Angre'&&r['10:00'].strek==='line-through'&&/rgb\(138, 138, 138\)/.test(r['10:00'].prisFarge)&&r['10:00'].svc==='Klipp + skjegg',
    `${k}: «Kom ikke»: Angre, pris grå gjennomstreket, ingen merkelapp, tjenesten står`,JSON.stringify(r['10:00']));
  sjekk(t.rader.filter(x=>x.tid!=='10:00').every(x=>x.knapp==='Kom ikke'&&!x.merke),`${k}: resten har «Kom ikke»`,JSON.stringify(t.rader));
  const ki=await page.evaluate(()=>{const b=document.querySelector('#ovsSiste .siste-ki[data-ki="paa"]'), cs=getComputedStyle(b), a=getComputedStyle(b,'::after');
    const svc=getComputedStyle(document.querySelector('#ovsSiste .up-svc'));
    return {fs:cs.fontSize,svcFs:svc.fontSize,ramme:cs.borderTopWidth,bg:cs.backgroundColor,farge:cs.color,mut:getComputedStyle(document.documentElement).getPropertyValue('--mut').trim(),
      synligH:Math.round(b.getBoundingClientRect().height),trykkH:parseFloat(a.height),trykkB:parseFloat(a.width)};});
  sjekk(ki.fs===ki.svcFs&&ki.fs==='13px'&&ki.ramme==='0px'&&ki.bg==='rgba(0, 0, 0, 0)',`${k}: «Kom ikke» 13 px som tjenesten, uten ramme/flate`,JSON.stringify(ki));
  sjekk(ki.synligH<=20&&ki.trykkH>=44&&ki.trykkB>=44,`${k}: lite synlig, trykkflate ≥ 44 px`,JSON.stringify(ki));
  // «Ny»
  const p=await prikker(page);
  sjekk(p.idagNeste,`${k}: «Ny» rett etter navnet på neste (14:30, ny fra bookingsiden)`,JSON.stringify(p));
  sjekk(p.farge==='rgb(77, 139, 255)'&&p.fs==='12px',`${k}: «Ny» liten og blå (12 px, #4d8bff)`,JSON.stringify([p.farge,p.fs]));
  sjekk(JSON.stringify(p.idagRader)==='[["16:00",false],["17:30",false]]',`${k}: ingen «Ny» på manuell (16:00) og gammel (17:30)`,JSON.stringify(p.idagRader));
  sjekk(JSON.stringify(p.kommende)==='[["10:00",true],["12:00",false]]',`${k}: Kommende: «Ny» på ny (onsdag 10:00), ikke på gammel`,JSON.stringify(p.kommende));
  sjekk(p.siste===0,`${k}: ingen «Ny» i Siste bookinger`);
  sjekk(new Set(p.hoyder).size===1,`${k}: rad med «Ny» er like høy som uten`,JSON.stringify(p.hoyder));
  sjekk(s.sett===1,`${k}: ÉN POST /oversikt/sett ved lasting`,s.sett);
  sjekk(t.overflow<=0,`${k}: ingen horisontal overflow`,t.overflow);
  await skudd(page,'oversikt',bredde);
  await skuddSek(page,'#ovsSiste','siste-for',bredde);
  await skuddSek(page,'#ovsIdag','idag-ny',bredde);
  await skuddSek(page,'#ovsKommende','kommende-ny',bredde);

  // følger ikke periodevelgeren
  const for1=JSON.stringify((await siste(page)).rader.map(x=>x.id));
  await page.click('#segs [data-p="2uker"]'); await page.waitForTimeout(400);
  sjekk(JSON.stringify((await siste(page)).rader.map(x=>x.id))===for1,`${k}: følger ikke periodevelgeren`);

  // Kom ikke på 09:00
  const hFor=r['09:00'].h, statsFor=s.stats;
  await page.click(`#ovsSiste [data-ki="paa"][data-id="${UUID(1)}"]`); await page.waitForTimeout(500);
  t=await siste(page); let r2=Object.fromEntries(t.rader.map(x=>[x.tid,x]));
  sjekk(JSON.stringify(s.patch.at(-1))===JSON.stringify({id:UUID(1),status:'ikke_mott'}),`${k}: PATCH ikke_mott`,JSON.stringify(s.patch));
  sjekk(!r2['09:00'].merke&&r2['09:00'].knapp==='Angre'&&r2['09:00'].strek==='line-through',`${k}: Angre + gjennomstreket pris, ingen merkelapp`,JSON.stringify(r2['09:00']));
  sjekk(Math.abs(r2['09:00'].h-hFor)<=1,`${k}: radhøyden står (ingen hopp)`,`${hFor}→${r2['09:00'].h}`);
  sjekk(!t.detalj,`${k}: knappen åpner ikke detaljflaten`);
  sjekk(s.stats>statsFor,`${k}: /stats hentes på nytt`,`${statsFor}→${s.stats}`);
  await skuddSek(page,'#ovsSiste','siste-etter-trykk',bredde);
  await page.click(`#ovsSiste [data-ki="av"][data-id="${UUID(1)}"]`); await page.waitForTimeout(500);
  t=await siste(page); r2=Object.fromEntries(t.rader.map(x=>[x.tid,x]));
  sjekk(JSON.stringify(s.patch.at(-1))===JSON.stringify({id:UUID(1),status:'bekreftet'})&&r2['09:00'].knapp==='Kom ikke'&&!r2['09:00'].merke,`${k}: Angre → PATCH bekreftet, knappen tilbake`,JSON.stringify(s.patch.at(-1)));
  // Vis flere
  await page.click('#sisteMer'); await page.waitForTimeout(250);
  t=await siste(page);
  sjekk(JSON.stringify(t.grupper.map(g=>g.dag))==='["I dag","I går","Fredag 27. nov"]'&&t.rader.length===7&&!t.mer,`${k}: «Vis flere» viser resten (7, «Fredag 27. nov»)`,JSON.stringify([t.grupper.map(g=>g.dag),t.rader.length,t.mer]));
  await skuddSek(page,'#ovsSiste','siste-alle',bredde);
  // rad-klikk åpner detaljflaten (før kalenderen er åpnet)
  await page.click(`#ovsSiste .siste-rad[data-bk="${UUID(5)}"] .up-name`); await page.waitForTimeout(300);
  sjekk((await siste(page)).detalj,`${k}: rad-klikk åpner detaljflaten`);
  await page.evaluate(()=>lukkDetalj());
  // fanebytte innen ett minutt → ingen ny POST
  await page.evaluate(()=>switchPanel('vekst')); await page.waitForTimeout(300);
  await page.evaluate(()=>switchPanel('oversikt')); await page.waitForTimeout(500);
  sjekk(s.sett===1,`${k}: fanebytte innen ett minutt → ingen ny POST`,s.sett);
  sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
  await ctx.close();
}

// ── 2) PATCH 500 ──────────────────────────────────────────────────────────────────────────────────────
{ const {ctx,page,s}=await nySide(375,{bookinger:REALISTISK(),stats:STATS,patchFeil:true});
  await page.click(`#ovsSiste [data-ki="paa"][data-id="${UUID(3)}"]`); await page.waitForTimeout(400);
  const r=await page.evaluate(id=>{const rad=document.querySelector(`#ovsSiste .siste-rad[data-bk="${id}"]`);
    return {feil:(rad.querySelector('.row-err')||{}).textContent||null,knapp:rad.querySelector('[data-ki]').textContent,av:rad.querySelector('[data-ki]').disabled};},UUID(3));
  sjekk(r.feil==='Kunne ikke lagre. Prøv igjen.'&&r.knapp==='Kom ikke'&&!r.av,'500: feil i raden, fortsatt «Kom ikke», knappen virker igjen',JSON.stringify(r));
  await skuddSek(page,'#ovsSiste','siste-feil',375);
  sjekk(s.errs.length===0,'500: ingen pageerror',s.errs.join(' | '));
  await ctx.close();
}

// ── 3) «Ny»-reserve: forrige null / POST 500 → ingen «Ny» ─────────────────────────────────────────────
for(const [navn,ekstra] of [['forrige null',{forrige:null}],['sett 500',{settFeil:true}]]){
  const {ctx,page,s}=await nySide(375,{bookinger:REALISTISK(),stats:STATS,...ekstra});
  const n=await page.$$eval('.ny-merke',x=>x.length);
  sjekk(n===0&&s.errs.length===0,`${navn}: ingen «Ny», ingen feil`,n+' '+s.errs.join(' | '));
  await ctx.close();
}

// ── 4) Tomt og lite, 320/375 ──────────────────────────────────────────────────────────────────────────
for(const bredde of [320,375]){
  { const {ctx,page,s}=await nySide(bredde,{bookinger:[],stats:STATS_TOM}), k=`ny barber ${bredde}`;
    const t=await siste(page);
    sjekk(!t.synlig,`${k}: Siste bookinger skjult`,JSON.stringify(t));
    sjekk(t.overflow<=0&&s.errs.length===0,`${k}: ingen overflow / pageerror`,t.overflow+' '+s.errs.join(' | '));
    await skudd(page,'oversikt-tom',bredde); await ctx.close(); }
  { const b=[bk(21,'Ola Nordmann','Klipp','2026-11-30T08:30:00Z',30,350)];
    const {ctx,page,s}=await nySide(bredde,{bookinger:b,stats:{...STATS_TOM,daily:[dag('2026-11-30',350,1)],completed_all_time:1}}), k=`lite ${bredde}`;
    const t=await siste(page);
    sjekk(t.synlig&&t.rader.length===1&&t.grupper[0].dag==='I går'&&!t.mer,`${k}: én rad under «I går», ingen «Vis flere»`,JSON.stringify(t));
    sjekk(t.overflow<=0&&s.errs.length===0,`${k}: ingen overflow / pageerror`,t.overflow+' '+s.errs.join(' | '));
    await skudd(page,'oversikt-lite',bredde); await skuddSek(page,'#ovsSiste','siste-lite',bredde); await ctx.close(); }
  { const {ctx,page,s}=await nySide(bredde,{bookinger:[],stats:{...STATS_TOM,completed_all_time:40}}), k=`historikk uten siste 30 dager ${bredde}`;
    const t=await siste(page);
    sjekk(t.synlig&&t.tom==='Ingen bookinger de siste 30 dagene.',`${k}: «Ingen bookinger de siste 30 dagene.»`,JSON.stringify(t));
    sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
    await skuddSek(page,'#ovsSiste','siste-ingen-30',bredde); await ctx.close(); }
}

// ── 5) Lys modus, 375 ─────────────────────────────────────────────────────────────────────────────────
{ const {ctx,page,s}=await nySide(375,{bookinger:REALISTISK(),stats:STATS},{tema:'light'});
  await skuddSek(page,'#ovsSiste','siste-lys',375);
  await skuddSek(page,'#ovsKommende','kommende-lys',375);
  sjekk(s.errs.length===0,'lys: ingen pageerror',s.errs.join(' | '));
  await ctx.close();
}

await browser.close(); server.close();
sjekk(prodSluppet===0,'ingen request forbi mocken (prod)',prodSluppet);
console.table(rapport);
console.log(feil?`✗ ${feil} avvik`:'OK ✓ — alle sjekker grønne'); console.log('Skjermbilder:',OUT);
if(feil) process.exitCode=1;

// Oversikt › «Siste bookinger» + liten blå «Ny» etter navnet i I dag (neste + boksen) (Oversikt-utvidelsen, steg 2 — 29.11.2026).
//
// Kontrakt: GET /api/dashboard/bookings (30 dager bakover, med created_at + kilde) mater alt. POST /api/dashboard/oversikt/sett
// → {forrige, sett}: bookinger fra bookingsiden med created_at > forrige får «Ny». «Kom ikke»/«Angre» = PATCH
// /bookings/:id {status:'ikke_mott'|'bekreftet'} (steg 1).
// Verifiserer (måler, ikke bare bilde):
//   • Siste bookinger står rett under Nøkkeltall; ferdige timer (sluttiden passert eller «Kom ikke», ikke avlyst) nyeste først, gruppert «I dag» /
//     «I går» / «Fredag 27. nov»; ingen «Vis flere»; følger IKKE periodevelgeren
//   • rammen (utseende A4b): 8 px fra skjermkanten, innholdet flukter med overskriften; INGEN egen scroll (dagsgrupper, Henrik
//     03.12.2026): ingen max-height/overflow-scroll; de 3 siste dagene MED bookinger fullt; under dem én sentrert pil (knapp,
//     aria-expanded, «Vis eldre» / «Vis færre», ingen ramme) — sammenslått er pila slutten; trykk viser de eldre dagene
//     som kompakte dagsrader «Fre 27. nov · 4 timer · 1 650 kr» (knapp med aria-expanded/aria-controls), pila snur, nytt trykk
//     skjuler dem; ≤ 3 dager → ingen pil; antall = alle radene, sum uten «Kom ikke» og med rabattert pris; den delvise eldste
//     dagen (nå − 30 døgn) er ikke med; radene tegnes først når de åpnes; høyden går jevnt (bilde for bilde); reduced-motion →
//     rett til sluttilstanden; «Det er alle bookingene fra de siste 30 dagene.» nederst bare når dagsradene vises; minutt-tikken
//     tegner ikke på nytt (åpen dag står); «Kom ikke» tegner på nytt med samme dag åpen; «Oversikt» → til toppen, ingen ny lasting
//   • rad: klokkeslett · navn / tjeneste · pris / «Kom ikke»; pris grønn når timen er over;
//   • en time står øverst (I dag / Kommende) til sluttiden, så i Siste bookinger: aldri begge steder, aldri ingen av dem (Henrik 26.12.2026).
//     Merkelappen i detaljene følger samme grense: «Booket» til sluttiden, så «Fullført» (før: 30 min etter start).
//     «Kom ikke» før sluttiden flytter den ned med en gang, «Angre» opp igjen. Fulgt fra før start til etter slutt, også over midnatt;
//     «Kom ikke» = 13 px som tjenesteteksten, uten ramme/flate, trykkflate ≥ 44 px
//   • trykk → PATCH ikke_mott, «Kom ikke» blir «Angre», pris grå gjennomstreket, ingen merkelapp, radhøyden står, detaljflaten åpnes ikke,
//     /stats hentes på nytt; Angre → PATCH bekreftet; PATCH 500 → feil i vinduet
//   • «Ny»: bare bookinger fra bookingsiden laget etter «forrige» — rett etter navnet i I dag (neste + «Senere i dag» og de neste dagene i boksen);
//     manuelle og eldre uten; liten og blå; raden blir ikke høyere; forrige null / 500 → ingen «Ny»; ÉN POST ved lasting, ingen
//     ny innen ett minutt ved fanebytte
//   • tomt: ny barber → seksjonen skjult; historikk uten timer siste 30 dager → «Ingen bookinger de siste 30 dagene.»;
//     én time → én rad, ingen dagsrader, ingen sluttlinje
//   • INGEN request mot prod: alt under /api/** mockes, resten avbrytes og telles
// Skjermbilder (mørk 320/375/402/1280 for dagsgruppene og én booking, lys 375): .render-ut/siste-bookinger/ (TESTDATA-*)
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
async function nySide(bredde,st,{tema='dark',bevegelse=false}={}){
  const ctx=await browser.newContext({viewport:{width:bredde,height:900},deviceScaleFactor:2,colorScheme:tema,reducedMotion:bevegelse?'no-preference':'reduce',timezoneId:'Europe/Oslo'});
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
    if (/date-overrides/.test(p)) return J({ overrides: [] });   // backendens form
    return J(/images|recent|referrals|winback|customers|hours/.test(p)?[]:{});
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
// Bunnmenyen (fast) skjules mens seksjonsbildet tas — ellers legger den seg oppå et bilde som er høyere enn vinduet.
// Hele skjermbredden (ikke bare seksjonens boks): Siste-rammen går 16 px ut på hver side og ville blitt kuttet.
async function skuddSek(page,sel,navn,bredde){ await page.mouse.move(0,0);
  const st=await page.addStyleTag({content:'.bunn-nav{display:none!important}'});
  const r=await page.$eval(sel,e=>{const b=e.getBoundingClientRect();return {y:b.top+scrollY,h:b.height};});
  await page.screenshot({path:path.join(OUT,`${navn}-${bredde}.png`),fullPage:true,clip:{x:0,y:r.y,width:bredde,height:Math.ceil(r.h)}});
  await st.evaluate(e=>e.remove()); }
// Mange timer (30 dager, 2–5 per dag, stengt søndag) til dagsgruppene.
function mange(){
  const ut=[]; let n=100;
  for(let d=0; d<=29; d++){ const dato=new Date(Date.UTC(2026,11,1-d)); if(dato.getUTCDay()===0) continue;
    const antall=2+((d*7)%4);
    for(let j=0;j<antall;j++){ const t=Date.UTC(dato.getUTCFullYear(),dato.getUTCMonth(),dato.getUTCDate(),7+j*2,0);
      if(t>NAA.getTime()) continue; ut.push(bk(++n,['Jonas Berg','Ali Hassan','Markus Lie','Emil Nordby'][j%4],['Skin fade','Klipp'][j%2],new Date(t).toISOString(),40,[450,350][j%2],j===1&&d%5===0?{status:'ikke_mott'}:{})); } }
  return ut;
}

const siste=page=>page.evaluate(()=>{
  const sek=document.getElementById('ovsSiste'), v=el=>!!el&&el.checkVisibility();
  const grupper=[...sek.querySelectorAll('.up-gruppe')].map(g=>({dag:g.querySelector('.up-day').textContent,
    rader:[...g.querySelectorAll('.siste-rad')].map(r=>{const pr=r.querySelector('.siste-pris'), cs=getComputedStyle(pr);
      return {id:r.dataset.bk,tid:r.querySelector('.up-time').textContent,navn:r.querySelector('.up-name').textContent,
        svc:(r.querySelector('.up-svc')||{}).textContent||'',pris:pr.textContent,prisFarge:cs.color,strek:cs.textDecorationLine,
        // ingen annen tekst i raden enn tid, navn, tjeneste, pris og merkelappen «Kom ikke» — og ingen knapper
        ekstra:r.innerText.replace(/\s+/g,' ').trim()!==[r.querySelector('.up-time').textContent,r.querySelector('.up-name').textContent,(r.querySelector('.up-svc')||{}).textContent||'',pr.textContent,r.classList.contains('komikke')?'Kom ikke':''].filter(Boolean).join(' ')||!!r.querySelector('button,.rpill'),
        prisTopp:Math.round(pr.getBoundingClientRect().top-r.querySelector('.up-name').getBoundingClientRect().top),
        h:Math.round(r.getBoundingClientRect().height)};})}));
  const rekke=[...document.getElementById('oversikt').children].filter(v).map(e=>e.id||e.className);
  const ramme=sek.querySelector('.siste-ramme'), rr=ramme?ramme.getBoundingClientRect():null, tid=sek.querySelector('.siste-rad .up-time');
  return {synlig:v(sek),etikett:(sek.querySelector('.ovs-etikett')||{}).textContent,grupper,
    rammeV:rr?Math.round(rr.left):null, rammeH:rr?Math.round(innerWidth-rr.right):null,
    flukt:tid?Math.round(tid.getBoundingClientRect().left)-Math.round(sek.querySelector('.ovs-etikett').getBoundingClientRect().left):null,
    rader:grupper.flatMap(g=>g.rader),mer:v(document.getElementById('sisteMer')),tom:(sek.querySelector('.siste-tom')||{}).textContent||null,
    dagsrader:sek.querySelectorAll('.siste-dag').length,slutt:(sek.querySelector('.siste-slutt')||{}).textContent||null,
    rekke,detalj:!document.getElementById('bkDetailBackdrop').hidden,overflow:document.documentElement.scrollWidth-innerWidth};
});
// «Ny» = .ny-merke med teksten «Ny» rett etter navneteksten (forrige søsken er tekstnoden med navnet).
const prikker=page=>page.evaluate(()=>{
  const ny=el=>{const m=el&&el.querySelector('.ny-merke'); return !!m&&m.textContent==='Ny'&&!!m.previousSibling&&m.previousSibling.nodeType===3;};
  const m=document.querySelector('.ny-merke');
  return {
    idagNeste:ny(document.querySelector('#idagInnhold .idag-neste .idag-navn')),
    idagRader:[...document.querySelectorAll('#upcomingList .kom-rad.idag')].map(r=>[r.querySelector('.up-time').textContent,ny(r.querySelector('.up-name'))]),
    kommende:[...document.querySelectorAll('#upcomingList .kom-rad:not(.idag)')].map(r=>[r.querySelector('.up-time').textContent,ny(r.querySelector('.up-name'))]),
    siste:document.querySelectorAll('#ovsSiste .ny-merke').length,
    hoyder:[...document.querySelectorAll('#upcomingList .kom-rad')].map(r=>Math.round(r.getBoundingClientRect().height)),
    farge:m?getComputedStyle(m).color:null, fs:m?getComputedStyle(m).fontSize:null};
});

// ── 1) Realistisk, 320/375 ────────────────────────────────────────────────────────────────────────────
for(const bredde of [320,375]){
  const st={bookinger:REALISTISK(),stats:STATS};
  const {ctx,page,s}=await nySide(bredde,st), k=`realistisk ${bredde}`;
  let t=await siste(page);
  sjekk(t.synlig&&t.etikett==='Siste bookinger',`${k}: seksjonen «Siste bookinger» vises`,JSON.stringify([t.synlig,t.etikett]));
  sjekk(t.rekke.indexOf('ovsSiste')===t.rekke.indexOf('ovsTall')+1,`${k}: rett under Nøkkeltall`,t.rekke.join(','));
  sjekk(JSON.stringify(t.grupper.map(g=>g.dag))==='["I dag","I går","Fredag 27. nov"]',`${k}: dag-overskrifter «I dag», «I går», «Fredag 27. nov»`,JSON.stringify(t.grupper.map(g=>g.dag)));
  sjekk(JSON.stringify(t.rader.map(r=>r.tid))==='["11:30","10:00","09:00","12:00","10:00","15:00"]',`${k}: nyeste først (avlyst ute)`,JSON.stringify(t.rader.map(r=>r.tid)));
  sjekk(!t.mer&&!/Vis flere/.test(await page.$eval('#ovsSiste',e=>e.textContent)),`${k}: ingen «Vis flere»`);
  sjekk(t.rammeV===8&&t.rammeH===8,`${k}: rammen 8 px fra skjermkanten`,JSON.stringify([t.rammeV,t.rammeH]));
  sjekk(t.flukt===0,`${k}: innholdet inni flukter med overskriften over`,t.flukt);
  const r=Object.fromEntries(t.rader.map(x=>[x.tid,x]));
  sjekk(r['09:00'].navn==='Jonas Berg'&&r['09:00'].svc==='Skin fade'&&r['09:00'].pris==='450 kr',`${k}: rad = navn, tjeneste, pris`,JSON.stringify(r['09:00']));
  sjekk(/rgb\(62, 207, 126\)/.test(r['09:00'].prisFarge),`${k}: pris grønn når timen er over`,r['09:00'].prisFarge);
  sjekk(r['11:30'].pris==='280 kr',`${k}: rabattert pris (det som telles)`,r['11:30'].pris);
  const ki2=t.rader.find(x=>x.id===UUID(2));   // i dag 10:00, «Kom ikke» (i går har også en 10:00)
  sjekk(ki2.strek==='line-through'&&/rgb\(138, 138, 138\)/.test(ki2.prisFarge)&&ki2.svc==='Klipp + skjegg'&&!ki2.ekstra,
    `${k}: «Kom ikke»: pris grå gjennomstreket, tjenesten står, ingen annen tekst`,JSON.stringify(ki2));
  sjekk(t.rader.every(x=>!x.ekstra),`${k}: radene er bare tid · navn / tjeneste · pris (ingen «Kom ikke»/«Angre», ingen knapper)`,JSON.stringify(t.rader.filter(x=>x.ekstra)));
  sjekk(t.rader.every(x=>Math.abs(x.prisTopp)<=1),`${k}: prisen står på navnelinja`,JSON.stringify(t.rader.map(x=>x.prisTopp)));
  const rad=await page.$eval('#ovsSiste .siste-rad',e=>({role:e.getAttribute('role'),tab:e.tabIndex,cursor:getComputedStyle(e).cursor}));
  sjekk(rad.role==='button'&&rad.tab===0&&rad.cursor==='pointer',`${k}: raden er en knapp (role, tabindex, peker)`,JSON.stringify(rad));
  // «Ny»
  const p=await prikker(page);
  sjekk(!p.idagNeste,`${k}: ingen «Ny» på den som pågår (13:00, gammel)`,JSON.stringify(p));
  sjekk(p.farge==='rgb(77, 139, 255)'&&p.fs==='12px',`${k}: «Ny» liten og blå (12 px, #4d8bff)`,JSON.stringify([p.farge,p.fs]));
  sjekk(JSON.stringify(p.idagRader)==='[["14:30",true],["16:00",false],["17:30",false]]',`${k}: «Ny» på ny fra bookingsiden (14:30), ikke på manuell (16:00) og gammel (17:30)`,JSON.stringify(p.idagRader));
  sjekk(JSON.stringify(p.kommende)==='[["10:00",true],["12:00",false]]',`${k}: de neste dagene: «Ny» på ny (onsdag 10:00), ikke på gammel`,JSON.stringify(p.kommende));
  sjekk(p.siste===0,`${k}: ingen «Ny» i Siste bookinger`);
  sjekk(new Set(p.hoyder).size===1,`${k}: rad med «Ny» er like høy som uten`,JSON.stringify(p.hoyder));
  sjekk(s.sett===1,`${k}: ÉN POST /oversikt/sett ved lasting`,s.sett);
  sjekk(t.overflow<=0,`${k}: ingen horisontal overflow`,t.overflow);
  await skudd(page,'oversikt',bredde);
  await skuddSek(page,'#ovsSiste','siste-for',bredde);
  await skuddSek(page,'#ovsIdag','idag-ny',bredde);

  // følger ikke periodevelgeren
  const for1=JSON.stringify((await siste(page)).rader.map(x=>x.id));
  await page.click('#segs [data-p="2uker"]'); await page.waitForTimeout(400);
  sjekk(JSON.stringify((await siste(page)).rader.map(x=>x.id))===for1,`${k}: følger ikke periodevelgeren`);

  // Trykk-respons: flaten under raden lyser opp mens fingeren/musa er nede
  // Seksjonen rulles inn i vinduet først; bildet tas av VINDUET (fullPage endrer vinduet midt i trykket og klikket forsvinner),
  // og musa står stille til den slippes.
  await page.evaluate(()=>{const r=document.getElementById('ovsSiste').getBoundingClientRect(); window.scrollTo(0,r.top+scrollY-24);}); await page.waitForTimeout(150);
  const radSel=`#ovsSiste .siste-rad[data-bk="${UUID(1)}"]`, rb=await page.$eval(radSel,e=>{const r=e.getBoundingClientRect();return {x:r.x+40,y:r.y+r.height/2};});
  await page.mouse.move(rb.x,rb.y); await page.mouse.down(); await page.waitForTimeout(60);
  const trykt=await page.$eval(radSel,e=>{const b=getComputedStyle(e,'::before');return {op:b.opacity,bg:b.backgroundColor};});
  await page.screenshot({path:path.join(OUT,`siste-trykket-${bredde}.png`)});
  await page.mouse.up(); await page.waitForTimeout(300);
  sjekk(trykt.op==='1'&&trykt.bg!=='rgba(0, 0, 0, 0)',`${k}: tydelig trykk-respons (flaten under raden lyser opp)`,JSON.stringify(trykt));
  // … og trykket åpnet SAMME detaljflate som kalenderen (openDetalj → #bkDetailBackdrop .bk-detail) med «Kom ikke»
  let d=await page.evaluate(()=>{const bd=document.getElementById('bkDetailBackdrop'), k=bd.querySelector('.bk-detail [data-ki]');
    return {apen:!bd.hidden,navn:(bd.querySelector('.bk-detail-name')||{}).textContent,knapp:k?k.textContent.trim():null};});
  sjekk(d.apen&&d.navn==='Jonas Berg'&&d.knapp==='Kom ikke',`${k}: trykk på raden åpner detaljflaten med «Kom ikke»`,JSON.stringify(d));
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,`siste-detalj-${bredde}.png`)});
  const hFor=r['09:00'].h, statsFor=s.stats;
  await page.click('#bkDetailBackdrop [data-ki="paa"]'); await page.waitForTimeout(500);
  t=await siste(page); let r2=t.rader.find(x=>x.id===UUID(1));
  d=await page.evaluate(()=>{const bd=document.getElementById('bkDetailBackdrop'), k=bd.querySelector('.bk-detail [data-ki]');
    return {apen:!bd.hidden,tag:(bd.querySelector('.bk-detail-head .tag')||{}).textContent,knapp:k?k.textContent.trim():null};});
  sjekk(JSON.stringify(s.patch.at(-1))===JSON.stringify({id:UUID(1),status:'ikke_mott'}),`${k}: PATCH ikke_mott`,JSON.stringify(s.patch));
  sjekk(r2.strek==='line-through'&&/rgb\(138, 138, 138\)/.test(r2.prisFarge)&&!r2.ekstra,`${k}: raden oppdateres med en gang (gjennomstreket grå pris)`,JSON.stringify(r2));
  sjekk(d.apen&&d.tag==='Kom ikke'&&d.knapp==='Angre',`${k}: vinduet viser «Kom ikke» + «Angre»`,JSON.stringify(d));
  sjekk(Math.abs(r2.h-hFor)<=1,`${k}: radhøyden står (ingen hopp)`,`${hFor}→${r2.h}`);
  sjekk(s.stats>statsFor,`${k}: /stats hentes på nytt`,`${statsFor}→${s.stats}`);
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,`siste-detalj-etter-${bredde}.png`)});
  await page.click('#bkDetailBackdrop [data-ki="av"]'); await page.waitForTimeout(500);
  r2=(await siste(page)).rader.find(x=>x.id===UUID(1));
  sjekk(JSON.stringify(s.patch.at(-1))===JSON.stringify({id:UUID(1),status:'bekreftet'})&&r2.strek==='none'&&/rgb\(62, 207, 126\)/.test(r2.prisFarge),`${k}: Angre → PATCH bekreftet, prisen grønn igjen`,JSON.stringify([s.patch.at(-1),r2]));
  await page.evaluate(()=>lukkDetalj());
  await skuddSek(page,'#ovsSiste','siste-etter-angre',bredde);
  // tastatur: Enter på en rad åpner vinduet
  await page.focus(`#ovsSiste .siste-rad[data-bk="${UUID(5)}"]`); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  sjekk((await siste(page)).detalj,`${k}: Enter på raden åpner detaljflaten`);
  await page.evaluate(()=>lukkDetalj());
  // fanebytte innen ett minutt → ingen ny POST
  await page.evaluate(()=>switchPanel('vekst')); await page.waitForTimeout(300);
  await page.evaluate(()=>switchPanel('oversikt')); await page.waitForTimeout(500);
  sjekk(s.sett===1,`${k}: fanebytte innen ett minutt → ingen ny POST`,s.sett);
  sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
  await ctx.close();
}

// ── 1b) Hvor timen står: øverst til sluttiden, så i Siste bookinger — aldri begge, aldri ingen (Henrik 26.12.2026) ──────
const hvor=page=>page.evaluate(()=>{ const ids=s=>[...document.querySelectorAll(s)].map(e=>e.dataset.bk.slice(-2)*1), svart=[...document.querySelectorAll('#ovsSiste .siste-rad:not(.komikke) .siste-pris:not(.fullfort)')].length;
  return {stor:ids('#idagInnhold .idag-neste')[0]||null,opp:ids('#idagInnhold .idag-neste, #upcomingList .kom-rad'),ned:ids('#ovsSiste .siste-rad'),linje:(document.querySelector('.idag-om')||{}).textContent||'',igjen:document.getElementById('idagAntall').textContent,svart}; });
const Z=t=>new Date('2026-12-01T'+t+'Z');   // Oslo = UTC+1
const enGang=(h,alle)=>alle.every(n=>h.opp.filter(x=>x===n).length+h.ned.filter(x=>x===n).length===1);
const DAGEN=()=>[bk(41,'Ferdig Fredrik','Klipp','2026-12-01T10:00:00Z',30,350),bk(42,'Nettopp Nils','Klipp','2026-12-01T11:30:00Z',30,350),bk(43,'Paagaar Per','Skin fade','2026-12-01T12:00:00Z',40,450),bk(44,'Neste Noah','Klipp','2026-12-01T13:30:00Z',30,350)];
await Promise.all([320,375].map(async bredde=>{ const alle=[41,42,43,44], st={bookinger:DAGEN(),stats:STATS}, {ctx,page,s}=await nySide(bredde,st), k=`flytter ${bredde}`;
  const kl=async t=>{ await page.clock.setFixedTime(Z(t)); await page.evaluate(()=>renderUpcoming()); return hvor(page); };
  for(const [t,opp,ned,linje] of [['11:59:00',[42,43,44],[41],/^Pågår nå · ferdig 13:00$/],['12:00:00',[42,43,44],[41],/./],['12:00:01',[43,44],[42,41],/^Pågår nå · ferdig 13:40$/],['12:39:59',[43,44],[42,41],/^Pågår nå/],['12:40:01',[44],[43,42,41],/^Neste kunde · om 50 min$/],['13:29:59',[44],[43,42,41],/^Neste kunde · om 1 min$/],['13:30:00',[44],[43,42,41],/^Pågår nå · ferdig 15:00$/],['14:00:01',[],[44,43,42,41],/^$/]]){
    const h=await kl(t); sjekk(JSON.stringify(h.opp)===JSON.stringify(opp)&&JSON.stringify(h.ned)===JSON.stringify(ned)&&enGang(h,alle)&&linje.test(h.linje)&&h.igjen===opp.length+' igjen'&&h.svart===0,`${k}: kl. ${t} UTC står hver time ett sted, og alle ferdige er grønne`,JSON.stringify(h)); }
  for(const [t,vil] of [['11:59:00','Booket'],['12:31:00','Booket'],['12:39:59','Booket'],['12:40:01','Fullført']]){ await kl(t);
    const tag=await page.evaluate(id=>{ openDetalj(id); const x=document.querySelector('#bkDetailBackdrop .bk-detail-head .tag').textContent; lukkDetalj(); return x; },UUID(43));
    sjekk(tag===vil,`${k}: 13:00–13:40-timen er «${vil}» kl. ${t} UTC`,tag); }
  // «Kom ikke» på timen som pågår: ned med en gang. «Angre» før sluttiden: opp igjen.
  let h=await kl('12:20:00'); sjekk(h.stor===43,`${k}: 13:00-timen pågår øverst kl. 13:20`,JSON.stringify(h));
  await page.click('#idagInnhold .idag-neste'); await page.click('#bkDetailBackdrop [data-ki="paa"]'); await page.waitForTimeout(400); h=await hvor(page);
  sjekk(h.stor===44&&h.ned[0]===43&&enGang(h,alle)&&await page.$eval('#ovsSiste .siste-rad',e=>/Kom ikke$/.test(e.textContent.trim())),`${k}: «Kom ikke» før sluttiden → ned med en gang`,JSON.stringify(h));
  await page.click('#bkDetailBackdrop [data-ki="av"]'); await page.waitForTimeout(400); h=await hvor(page);
  sjekk(h.stor===43&&!h.ned.includes(43)&&enGang(h,alle),`${k}: «Angre» før sluttiden → opp igjen`,JSON.stringify(h));
  sjekk(s.errs.length===0&&await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${k}: ingen pageerror, ingen overflow`,s.errs.join(' | ')); await ctx.close(); }));
{ // Minutt-tikken flytter den selv, også om dagsradene animeres akkurat da; og appen som kommer tilbake fra bakgrunnen.
  const {ctx,page,s}=await nySide(375,{bookinger:DAGEN(),stats:STATS}), k='flytter selv';
  await page.clock.install({time:Z('12:39:30')}); await page.reload({waitUntil:'domcontentloaded'}); await page.waitForSelector('#idagInnhold .idag-neste'); await page.clock.runFor(500);
  let h=await hvor(page); sjekk(h.stor===43,`${k}: øverst 30 s før slutt`,JSON.stringify(h));
  await page.clock.runFor(61000); h=await hvor(page); sjekk(h.stor===44&&h.ned[0]===43&&h.svart===0,`${k}: minutt-tikken flytter den ned, grønn med en gang`,JSON.stringify(h)); await ctx.close();
  const b=await nySide(375,{bookinger:DAGEN(),stats:STATS}); await b.page.evaluate(()=>{ window.__h=hentBookinger; _friskAt=Date.now()+9e9; }); await b.page.clock.setFixedTime(Z('12:40:05')); await b.page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  h=await hvor(b.page); sjekk(h.stor===44&&h.ned[0]===43,`${k}: tilbake fra bakgrunnen → rett med en gang, uten å vente på hentingen`,JSON.stringify(h)); await b.ctx.close(); }
{ // Over midnatt: startet 23:40, ferdig 00:20. Kl. 00:05 hører den til i går, men pågår fortsatt → øverst.
  const {ctx,page}=await nySide(375,{bookinger:[bk(51,'Sen Sara','Klipp','2026-12-01T22:40:00Z',40,350)],stats:STATS});
  for(const [t,opp] of [['23:05:00',1],['23:20:01',0]]){ await page.clock.setFixedTime(Z(t)); await page.evaluate(()=>renderUpcoming()); const h=await hvor(page);
    sjekk(h.opp.length===opp&&h.ned.length===1-opp,`over midnatt: kl. ${t} UTC ${opp?'øverst':'i Siste bookinger'}`,JSON.stringify(h)); } await ctx.close(); }

// ── 2) PATCH 500 ──────────────────────────────────────────────────────────────────────────────────────
{ const {ctx,page,s}=await nySide(375,{bookinger:REALISTISK(),stats:STATS,patchFeil:true});
  await page.click(`#ovsSiste .siste-rad[data-bk="${UUID(3)}"]`); await page.waitForTimeout(300);
  await page.click('#bkDetailBackdrop [data-ki="paa"]'); await page.waitForTimeout(400);
  const r=await page.evaluate(id=>{const a=document.querySelector('#bkDetailBackdrop .bk-detail-actions'), rad=document.querySelector(`#ovsSiste .siste-rad[data-bk="${id}"]`);
    return {feil:(a.querySelector('.row-err')||{}).textContent||null,knapp:a.querySelector('[data-ki]').textContent.trim(),av:a.querySelector('[data-ki]').disabled,
      strek:getComputedStyle(rad.querySelector('.siste-pris')).textDecorationLine};},UUID(3));
  sjekk(r.feil==='Kunne ikke lagre. Prøv igjen.'&&r.knapp==='Kom ikke'&&!r.av&&r.strek==='none','500: feil i vinduet, fortsatt «Kom ikke», raden urørt',JSON.stringify(r));
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,'siste-feil-375.png')});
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
    sjekk(!t.dagsrader&&!t.slutt,`${k}: ingen dagsrader, ingen sluttlinje`,JSON.stringify([t.dagsrader,t.slutt]));
    await skudd(page,'oversikt-lite',bredde); await ctx.close(); }
  { const {ctx,page,s}=await nySide(bredde,{bookinger:[],stats:{...STATS_TOM,completed_all_time:40}}), k=`historikk uten siste 30 dager ${bredde}`;
    const t=await siste(page);
    sjekk(t.synlig&&t.tom==='Ingen bookinger de siste 30 dagene.',`${k}: «Ingen bookinger de siste 30 dagene.»`,JSON.stringify(t));
    sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
    await skuddSek(page,'#ovsSiste','siste-ingen-30',bredde); await ctx.close(); }
}

// ── 4b) Mange timer: 3 siste dager + pil for eldre dager, uten egen scroll, 320/375/402/1280 (+ tre dager og én booking) ────────────────────
// Forventet per dag regnes ut av testdataene (Oslo-dag), ikke av siden.
const forventDager=liste=>{ const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}), by={};
  liste.filter(b=>b.status!=='avlyst'&&(b.status==='ikke_mott'||new Date(b.end)<NAA)).forEach(b=>{ const k=fmt.format(new Date(b.start)); (by[k]=by[k]||[]).push(b); });
  return Object.keys(by).sort().reverse().map(k=>({k,antall:by[k].length,sum:by[k].filter(b=>b.status!=='ikke_mott').reduce((a,b)=>a+(b.referral_discount&&b.referral_discount.price_after_nok!=null?b.referral_discount.price_after_nok:b.price_nok),0)})); };
const dagsgrupper=page=>page.evaluate(()=>{
  const sek=document.getElementById('ovsSiste');
  const indre=[...sek.querySelectorAll('*')].filter(e=>{const c=getComputedStyle(e); return /(auto|scroll)/.test(c.overflowY)||c.maxHeight!=='none';}).map(e=>e.className);
  const dager=[...sek.querySelectorAll('.siste-dag')].map(d=>{ const h=d.querySelector('.siste-daghode'), kl=d.querySelector('.siste-dagklipp'), cs=getComputedStyle(kl);
    return {tekst:h.textContent.trim(),navn:h.querySelector('.siste-dagnavn').textContent,meta:h.querySelector('.siste-dagmeta').textContent,tag:h.tagName,
      exp:h.getAttribute('aria-expanded'),kontroll:h.getAttribute('aria-controls')===kl.id,h:Math.round(kl.getBoundingClientRect().height),synlig:cs.visibility,
      rader:kl.querySelectorAll('.siste-rad').length,hodeH:Math.round(h.getBoundingClientRect().height),vises:h.checkVisibility({visibilityProperty:true})&&h.getBoundingClientRect().height>0}; });
  const mer=sek.querySelector('.siste-mer'), eldre=sek.querySelector('.siste-eldre'), slutt=sek.querySelector('.siste-slutt'), ramme=sek.querySelector('.siste-ramme');
  const mr=mer&&mer.getBoundingClientRect(), rr=ramme&&ramme.getBoundingClientRect();
  return {indre,fulle:[...sek.querySelectorAll('.up-gruppe .siste-rad')].length,fulleDager:sek.querySelectorAll('.up-gruppe').length,dager,
    mer:mer?{tag:mer.tagName,exp:mer.getAttribute('aria-expanded'),label:mer.getAttribute('aria-label'),tekst:mer.textContent.trim(),kontroll:mer.getAttribute('aria-controls')===(eldre&&eldre.id),
      ramme:getComputedStyle(mer).borderTopWidth+'/'+getComputedStyle(mer).backgroundColor,h:Math.round(mr.height),midt:Math.round(mr.left+mr.width/2-(rr.left+rr.width/2)),
      snudd:getComputedStyle(mer.querySelector('.ikon')).transform,
      sistSynlig:Math.round(rr.bottom-mr.bottom)}:null,
    eldre:eldre?{h:Math.round(eldre.getBoundingClientRect().height),synlig:getComputedStyle(eldre).visibility}:null,
    slutt:slutt&&slutt.checkVisibility({visibilityProperty:true})&&slutt.getBoundingClientRect().height>0?slutt.textContent:null,
    sluttSist:!!slutt&&eldre&&eldre.lastElementChild===slutt,
    overflow:document.documentElement.scrollWidth-innerWidth};
});
const folgHoyde=async(page,sel,handling)=>{ await page.evaluate(s=>{ window.__h=[]; const el=document.querySelector(s); const t0=performance.now();
    (function f(){ window.__h.push(Math.round(el.getBoundingClientRect().height)); if(performance.now()-t0<650) requestAnimationFrame(f); })(); },sel);
  await handling(); await page.waitForTimeout(750); return page.evaluate(()=>window.__h); };
const jevn=h=>{ const d=h[h.length-1]-h[0]; let feilRetning=0; for(let i=1;i<h.length;i++){ const x=h[i]-h[i-1]; if(d>0?x<-1:x>1) feilRetning++; }
  return {fra:h[0],til:h[h.length-1],mellom:h.filter(x=>x!==h[0]&&x!==h[h.length-1]).length,feilRetning}; };
for(const bredde of [320,375,402,1280]){
  // + én time på den DELVISE eldste dagen (søn 1. nov 14:00 — innenfor «nå − 30 døgn», men dagen er ikke hel) → skal ikke vises
  const data=mange().concat([bk(990,'Delvis Dag','Klipp','2026-11-01T13:00:00Z',30,350),
    bk(991,'Kari Kommende','Klipp','2026-12-01T15:00:00Z',30,350),bk(992,'Per Kommende','Skin fade','2026-12-02T09:00:00Z',40,450)]);   // + kommende → «Senere i dag»-boksen finnes
  const {ctx,page,s}=await nySide(bredde,{bookinger:data,stats:STATS},{bevegelse:true}), k=`dagsgrupper ${bredde}`;
  const forv=forventDager(data).filter(x=>x.k>'2026-11-01');
  let g=await dagsgrupper(page);
  sjekk(g.indre.length===0,`${k}: ingen egen scroll / max-height i Siste bookinger`,JSON.stringify(g.indre));
  const kb=await page.$eval('#komBoks',e=>[getComputedStyle(e).maxHeight,getComputedStyle(e).overflowY]).catch(()=>null);
  sjekk(kb&&kb[0]==='276px'&&kb[1]==='auto',`${k}: «Senere i dag» har fortsatt egen scroll (276px, overflow-y:auto)`,JSON.stringify(kb));
  // Sammenslått: de 3 siste dagene med bookinger (I dag 2 + I går 5 + lør 28. 3 = 10 rader; søndag uten bookinger telles ikke)
  sjekk(g.fulleDager===3&&g.fulle===forv[0].antall+forv[1].antall+forv[2].antall,`${k}: de 3 siste dagene med bookinger fullt (${forv[0].antall}+${forv[1].antall}+${forv[2].antall} rader)`,JSON.stringify([g.fulleDager,g.fulle]));
  sjekk(g.mer&&g.mer.tag==='BUTTON'&&g.mer.exp==='false'&&g.mer.label===null&&g.mer.tekst==='Vis eldre'&&g.mer.kontroll&&/^0px\//.test(g.mer.ramme)&&g.mer.h>=44&&Math.abs(g.mer.midt)<=1,
    `${k}: én sentrert pil under dem — knapp, aria-expanded=false, «Vis eldre», ingen ramme, ≥ 44 px`,JSON.stringify(g.mer));
  sjekk(g.dager.length===0&&g.eldre.h===0&&g.eldre.synlig==='hidden'&&!g.slutt,`${k}: sammenslått er pila slutten (ingen dagsrader, ingen sluttlinje)`,JSON.stringify([g.dager.length,g.eldre,g.slutt]));
  sjekk(g.overflow<=0,`${k}: ingen vannrett overflow`,g.overflow);
  await skuddSek(page,'#ovsSiste','TESTDATA-siste-sammen',bredde);
  // Pila: viser de eldre dagene som kompakte dagsrader, jevn høyde, pila snur
  // Langt tjenestenavn på en vanlig rad og en «Kom ikke»-rad: innenfor raden, aldri under prisen eller merkelappen (26.12.2026)
  const lang=await page.evaluate(()=>[...document.querySelectorAll('#ovsSiste .up-gruppe .siste-rad')].map(r=>{ const s=r.querySelector('.up-svc'), foer=s.textContent, h0=r.offsetHeight; s.textContent='Klipp, skjegg og varmt håndkle med barbering';
    const x=s.getBoundingClientRect().right, v=(r.querySelector('.siste-hoyre')||r.querySelector('.siste-pris')).getBoundingClientRect().left, m=r.querySelector('.tag.komikke'), ut={fri:x<=v,h:r.offsetHeight===h0,ki:r.classList.contains('komikke'),m:m?m.textContent:null}; s.textContent=foer; return ut; }));
  sjekk(lang.length>0&&lang.every(x=>x.fri&&x.h&&x.m===(x.ki?'Kom ikke':null)),`${k}: langt tjenestenavn holder seg i raden, og bare «Kom ikke»-rader har merkelappen`,JSON.stringify(lang.filter(x=>!x.fri||!x.h)));
  await page.$eval('#ovsSiste .siste-mer',e=>e.scrollIntoView({block:'center'}));
  const h0=await folgHoyde(page,'#ovsSiste .siste-eldre',()=>page.click('#ovsSiste .siste-mer'));
  const j0=jevn(h0); sjekk(j0.fra===0&&j0.til>300&&j0.mellom>=6&&j0.feilRetning===0,`${k}: pila viser de eldre dagene med jevn høyde`,JSON.stringify(j0));
  g=await dagsgrupper(page);
  sjekk(g.mer.exp==='true'&&g.mer.tekst==='Vis færre'&&g.mer.snudd!=='none'&&g.eldre.synlig==='visible',`${k}: pila snur, «Vis færre» (aria-expanded=true)`,JSON.stringify(g.mer));
  sjekk(g.dager.length===forv.length-3,`${k}: alle eldre dager i 30-dagersvinduet som dagsrader (${forv.length-3})`,g.dager.length);
  sjekk(!g.dager.some(d=>/^\S+ 1\. nov$/.test(d.navn)),`${k}: den delvise eldste dagen (søn 1. nov) er ikke med`,JSON.stringify(g.dager.slice(-2).map(d=>d.navn)));
  const tall=x=>+(x||'').replace(/\D/g,'');
  const avvik=g.dager.map((d,i)=>{ const f=forv[i+3]; const m=d.meta.match(/(\d+) timer?(?: · (.+))?$/); return (!m||+m[1]!==f.antall||tall(m[2])!==f.sum)?{dag:d.navn,meta:d.meta,forventet:f}:null; }).filter(Boolean);
  sjekk(avvik.length===0,`${k}: antall og sum stemmer for hver dag (sum uten «Kom ikke»)`,JSON.stringify(avvik.slice(0,2)));
  sjekk(/^Tir 24\. nov · /.test(g.dager.find(d=>/24\. nov/.test(d.navn))?.tekst||''),`${k}: dagsraden «Tir 24. nov · N timer · X kr»`,JSON.stringify(g.dager[0]));
  sjekk(g.dager.every(d=>d.tag==='BUTTON'&&d.exp==='false'&&d.kontroll&&d.h===0&&d.synlig==='hidden'&&d.rader===0&&d.hodeH>=44),`${k}: dagsrad = knapp, aria-expanded=false, aria-controls, lukket (0 px, skjult), radene ikke tegnet, trykkflate ≥ 44`,JSON.stringify(g.dager[0]));
  sjekk(g.slutt==='Det er alle bookingene fra de siste 30 dagene.'&&g.sluttSist,`${k}: «Det er alle bookingene fra de siste 30 dagene.» nederst når dagsradene vises`,JSON.stringify([g.slutt,g.sluttSist]));
  await skuddSek(page,'#ovsSiste','TESTDATA-siste-dagsrader',bredde);
  // Åpne én dag (den tredje dagsraden): jevn høyde, bare den dagen åpen, radene tegnes nå
  const sel='#sisteEldre .siste-dag:nth-child(3)';
  await page.$eval(sel,e=>e.scrollIntoView({block:'center'}));
  const h=await folgHoyde(page,sel+' .siste-dagklipp',()=>page.click(sel+' .siste-daghode'));
  const j=jevn(h); sjekk(j.fra===0&&j.til>100&&j.mellom>=6&&j.feilRetning===0,`${k}: dagen åpnes med jevn høyde (bilde for bilde)`,JSON.stringify(j));
  g=await dagsgrupper(page);
  const apne=g.dager.filter(d=>d.exp==='true');
  sjekk(apne.length===1&&apne[0].rader===forv[5].antall&&g.dager[2].exp==='true'&&g.dager[2].synlig==='visible',`${k}: bare den dagen er åpen, med sine ${forv[5].antall} rader`,JSON.stringify(apne.map(d=>[d.navn,d.rader])));
  const klippH=await page.$eval(sel+' .siste-dagklipp',e=>e.style.height);
  sjekk(klippH==='',`${k}: åpen dag står på auto-høyde etter animasjonen (ikke fast px)`,klippH);
  // Minutt-tikken / forgrunn (renderUpcoming → renderSiste) med uendrede data: tegner ikke på nytt, dagen og pila står åpne
  const rammeFor=await page.evaluateHandle(()=>document.querySelector('#ovsSiste .siste-ramme'));
  await page.evaluate(()=>renderUpcoming());
  const sammeNode=await page.evaluate(r=>r===document.querySelector('#ovsSiste .siste-ramme'),rammeFor);
  sjekk(sammeNode&&(await dagsgrupper(page)).dager[2].exp==='true',`${k}: uendrede data → ikke tegnet på nytt, dagen står åpen`,String(sammeNode));
  // Endrede data («Kom ikke» på en time den dagen): tegnes på nytt med pila og samme dag åpen og ny sum
  const forSum=tall((await dagsgrupper(page)).dager[2].meta.split(' · ')[2]);
  await page.evaluate(sel=>{ const id=document.querySelector(sel+' .siste-rad:not(.komikke)').dataset.bk; _bookingerKilde.find(b=>b.id===id).status='ikke_mott'; renderSiste(); },sel);
  const etter=await dagsgrupper(page), etterKi=etter.dager[2];
  sjekk(etter.mer.exp==='true'&&etterKi.exp==='true'&&etterKi.rader===forv[5].antall&&tall(etterKi.meta.split(' · ')[2])<forSum,`${k}: «Kom ikke» → tegnet på nytt, pila og dagen fortsatt åpne, summen ned`,JSON.stringify([forSum,etterKi.meta]));
  await page.$eval(sel,e=>e.scrollIntoView({block:'center'})); await page.waitForTimeout(100);
  await skuddSek(page,'#ovsSiste','TESTDATA-siste-dag-aapen',bredde);
  // Lukk dagen igjen
  const h2=await folgHoyde(page,sel+' .siste-dagklipp',()=>page.click(sel+' .siste-daghode'));
  const j2=jevn(h2); const lukket=(await dagsgrupper(page)).dager[2];
  sjekk(j2.til===0&&j2.mellom>=6&&j2.feilRetning===0&&lukket.exp==='false'&&lukket.synlig==='hidden',`${k}: dagen lukkes jevnt (aria-expanded=false, skjult)`,JSON.stringify([j2,lukket.exp,lukket.synlig]));
  // Nytt trykk på pila skjuler dagsradene igjen
  await page.$eval('#ovsSiste .siste-mer',e=>e.scrollIntoView({block:'center'}));
  const h3=await folgHoyde(page,'#ovsSiste .siste-eldre',()=>page.click('#ovsSiste .siste-mer'));
  const j3=jevn(h3); g=await dagsgrupper(page);
  sjekk(j3.til===0&&j3.mellom>=6&&j3.feilRetning===0&&g.mer.exp==='false'&&g.mer.tekst==='Vis eldre'&&g.mer.snudd==='matrix(0, 1, -1, 0, 0, 0)'&&g.eldre.synlig==='hidden'&&!g.slutt,`${k}: nytt trykk på pila skjuler dagsradene jevnt, pila tilbake`,JSON.stringify([j3,g.mer.exp,g.mer.snudd,g.eldre]));
  // «Oversikt» i bunnmenyen på Oversikt → til toppen, ingen ny lasting (bare mobil: menyen er skjult på 1280)
  if(bredde<720){ const statsFor=s.stats; await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
    await page.click('.bunn-nav .tab[data-panel="oversikt"]'); await page.waitForTimeout(900);
    sjekk(await page.evaluate(()=>scrollY)===0&&s.stats===statsFor,`${k}: «Oversikt» på Oversikt → til toppen, ingen ny lasting`,JSON.stringify([await page.evaluate(()=>scrollY),s.stats-statsFor])); }
  sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
  await ctx.close();
  // Tre dager med mange rader: alt fullt, ingen pil, ingen sluttlinje
  { const b=[]; for(const [dagZ,nr] of [['2026-12-01',0],['2026-11-30',1],['2026-11-28',2]]) for(let j=0;j<5;j++) b.push(bk(600+nr*10+j,'Kunde '+(nr*10+j),'Klipp',dagZ+'T'+String(7+j).padStart(2,'0')+':00:00Z',30,350));
    const {ctx,page,s}=await nySide(bredde,{bookinger:b,stats:STATS}), k=`tre dager ${bredde}`;
    const g3=await dagsgrupper(page);
    sjekk(g3.fulleDager===3&&g3.fulle===15&&!g3.mer&&!g3.slutt,`${k}: 3 dager (15 rader) fullt, ingen pil, ingen sluttlinje`,JSON.stringify([g3.fulleDager,g3.fulle,!!g3.mer,g3.slutt]));
    sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | ')); await ctx.close(); }
  // Én booking: ingen pil, ingen dagsrader, ingen sluttlinje
  { const b=[bk(21,'Ola Nordmann','Klipp','2026-11-30T08:30:00Z',30,350)];
    const {ctx,page,s}=await nySide(bredde,{bookinger:b,stats:{...STATS_TOM,daily:[dag('2026-11-30',350,1)],completed_all_time:1}}), k=`én booking ${bredde}`;
    const t=await siste(page), g1=await dagsgrupper(page);
    sjekk(t.synlig&&t.rader.length===1&&!t.dagsrader&&!t.slutt&&!g1.mer,`${k}: én rad, ingen pil, ingen dagsrader, ingen sluttlinje`,JSON.stringify([t.rader.length,t.dagsrader,t.slutt,!!g1.mer]));
    await skuddSek(page,'#ovsSiste','TESTDATA-siste-en',bredde);
    sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | ')); await ctx.close(); }
}
// Reduced motion: pila og dagen åpnes uten animasjon
{ const {ctx,page,s}=await nySide(375,{bookinger:mange(),stats:STATS});
  const h0=await folgHoyde(page,'#ovsSiste .siste-eldre',()=>page.click('#ovsSiste .siste-mer'));
  const j0=jevn(h0); sjekk(j0.mellom<=1&&j0.til>300,'reduced-motion: pila viser de eldre dagene rett til sluttilstanden',JSON.stringify(j0));
  const sel='#sisteEldre .siste-dag';
  const h=await folgHoyde(page,sel+' .siste-dagklipp',()=>page.click(sel+' .siste-daghode'));
  const j=jevn(h); sjekk(j.mellom<=1&&j.til>100,'reduced-motion: dagen åpnes rett til sluttilstanden',JSON.stringify(j));
  sjekk(s.errs.length===0,'reduced-motion: ingen pageerror',s.errs.join(' | ')); await ctx.close(); }

// ── 5) Lys modus, 375 ─────────────────────────────────────────────────────────────────────────────────
{ const {ctx,page,s}=await nySide(375,{bookinger:REALISTISK(),stats:STATS},{tema:'light'});
  await skuddSek(page,'#ovsSiste','siste-lys',375);
  await skuddSek(page,'#ovsIdag','idag-lys',375);
  sjekk(s.errs.length===0,'lys: ingen pageerror',s.errs.join(' | '));
  await ctx.close();
}

// ── 6) Appen kommer i forgrunnen (visibilitychange) → tallene OG bookingene hentes på nytt (30.11) ──────
// Etter > ett minutt: nye tall i /stats og en ny booking → Nøkkeltall viser de nye tallene, den nye bookingen står i I dag.
// Er en tidligere måned valgt, står månedens tall (loadOversikt ville tegnet pille-perioden oppå valget) — bare bookingene hentes.
const forgrunn=async page=>{ await page.clock.setFixedTime(new Date(NAA.getTime()+61000));
  await page.evaluate(()=>{ Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'}); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(700); };
const kpi=page=>page.evaluate(()=>[document.getElementById('kpiCount').textContent,document.getElementById('estRevValue').textContent.replace(/\s/g,' ')]);
{ const st={bookinger:REALISTISK(),stats:STATS};
  const {ctx,page,s}=await nySide(375,st), k='forgrunn';
  const for1=await kpi(page), statsFor=s.stats, settFor=s.sett;
  st.stats={...STATS,daily:[...STATS.daily.slice(0,-1),dag('2026-12-01',1730,4)],current_week_revenue:1730};
  st.bookinger=[...REALISTISK(),bk(16,'Nils Fjeld','Klipp','2026-12-01T14:00:00Z',30,350,{created_at:NY})];
  await forgrunn(page);
  const etter=await kpi(page);
  const nils=await page.$$eval('#idagInnhold .idag-navn, #upcomingList .up-name',x=>x.some(e=>/Nils Fjeld/.test(e.textContent)));
  sjekk(s.stats===statsFor+1,`${k}: /stats hentes på nytt`,`${statsFor}→${s.stats}`);
  sjekk(etter[0]!==for1[0]&&etter[0]==='7'&&/^2 ?980$/.test(etter[1]),`${k}: Nøkkeltall viser de nye tallene`,JSON.stringify([for1,etter]));
  sjekk(nils&&s.sett===settFor+1,`${k}: ny booking i I dag + ÉN ny POST /oversikt/sett`,JSON.stringify([nils,s.sett-settFor]));
  sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
  await ctx.close();
}
{ const st={bookinger:REALISTISK(),stats:STATS,
    maaned:{days:[{day:'2026-10-05',revenue:900,count:3,new:1,returning:2}],revenue:900,count:3}};
  const {ctx,page,s}=await nySide(375,st), k='forgrunn, tidligere måned valgt';
  await page.route('**/api/dashboard/stats/month**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(st.maaned)}));
  await page.click('#maanedBtn'); await page.click('#maanedMeny button[data-ym="2026-10"]'); await page.waitForTimeout(500);
  const for1=await kpi(page), statsFor=s.stats;
  st.bookinger=[...REALISTISK(),bk(16,'Nils Fjeld','Klipp','2026-12-01T14:00:00Z',30,350,{created_at:NY})];
  await forgrunn(page);
  const etter=await kpi(page);
  const nils=await page.$$eval('#idagInnhold .idag-navn, #upcomingList .up-name',x=>x.some(e=>/Nils Fjeld/.test(e.textContent)));
  sjekk(for1[0]==='3'&&JSON.stringify(etter)===JSON.stringify(for1)&&s.stats===statsFor,`${k}: månedens tall står, ingen /stats`,JSON.stringify([for1,etter,s.stats-statsFor]));
  sjekk(nils,`${k}: bookingene hentes likevel`);
  sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
  await ctx.close();
}

// Tidligere måned valgt → bytt fane → tilbake (Henrik 30.11): knappen og tallene viser fortsatt SAMME måned (før: knappen
// sa «Okt 2026», tallene og diagrammet viste siste uke). Etterpå: pille → tilbake → pille-perioden, ikke måneden.
{ const st={bookinger:REALISTISK(),stats:STATS};
  const {ctx,page,s}=await nySide(375,st), k='fanebytte, tidligere måned valgt';
  let maanedKall=0;
  await page.route('**/api/dashboard/stats/month**',r=>{ maanedKall++; return r.fulfill({status:200,contentType:'application/json',
    body:JSON.stringify({days:[{day:'2026-10-05',revenue:900,count:3,new:1,returning:2},{day:'2026-10-12',revenue:450,count:1,new:0,returning:1}],revenue:1350,count:4})}); });
  const vis=()=>page.evaluate(()=>({knapp:document.getElementById('maanedBtn').textContent.trim(),
    valgt:(document.querySelector('#maanedMeny [aria-selected="true"]')||{}).dataset?.ym??null,
    kunder:document.getElementById('kpiCount').textContent, kr:document.getElementById('estRevValue').textContent.replace(/\s/g,' '),
    diagram:document.getElementById('chartBars').getAttribute('aria-label'), stolper:document.querySelectorAll('#chartBars .cbar-col').length}));
  await page.click('#maanedBtn'); await page.click('#maanedMeny button[data-ym="2026-10"]'); await page.waitForTimeout(400);
  const for1=await vis();
  sjekk(for1.knapp==='Okt 2026'&&for1.kunder==='4'&&/oktober 2026/.test(for1.diagram)&&for1.stolper===31,`${k}: oktober valgt`,JSON.stringify(for1));
  await page.evaluate(()=>switchPanel('vekst')); await page.waitForTimeout(300);
  await page.evaluate(()=>switchPanel('oversikt')); await page.waitForTimeout(600);
  const etter=await vis();
  sjekk(etter.knapp==='Okt 2026'&&etter.valgt==='2026-10'&&etter.kunder==='4'&&/^1 ?350$/.test(etter.kr)&&/oktober 2026/.test(etter.diagram)&&etter.stolper===31,
    `${k}: tilbake → knappen og tallene viser fortsatt oktober`,JSON.stringify(etter));
  sjekk(maanedKall===2,`${k}: måneden hentes på nytt ved fanebytte`,maanedKall);
  // pille → bytt fane → tilbake: pille-perioden, ikke oktober
  await page.click('#segs [data-p="uke"]'); await page.waitForTimeout(400);
  await page.evaluate(()=>switchPanel('vekst')); await page.waitForTimeout(300);
  await page.evaluate(()=>switchPanel('oversikt')); await page.waitForTimeout(600);
  const uke=await vis();
  sjekk(!/Okt/.test(uke.knapp)&&uke.valgt===null&&uke.kunder==='5'&&/siste 7 dager/.test(uke.diagram)&&uke.stolper===7,
    `${k}: pille valgt etterpå → siste uke i knapp og tall`,JSON.stringify(uke));
  sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
  await ctx.close();
}

// Stolpene (Henrik 30.11): vokser bare opp på nytt når tallene er endret. Like tall → diagrammet røres ikke (samme
// stolpe-noder, ingen entré). Endrede tall → ny tegning med entré. Uten reduced motion, diagrammet i synsfeltet.
for(const [navn,endre] of [['like tall',false],['endrede tall',true]]){
  const st={bookinger:REALISTISK(),stats:STATS};
  const {ctx,page,s}=await nySide(375,st,{bevegelse:true}), k=`forgrunn, ${navn}: stolpene`;
  await page.evaluate(()=>{const r=document.getElementById('chartBars').getBoundingClientRect(); window.scrollTo(0,r.top+scrollY-200);});
  await page.waitForTimeout(2200);   // første entré ferdig og ryddet
  await page.evaluate(()=>document.querySelectorAll('#chartBars .stolpe').forEach(b=>b.dataset.merke='1'));
  if(endre) st.stats={...STATS,daily:[...STATS.daily.slice(0,-1),dag('2026-12-01',1730,4)],current_week_revenue:1730};
  const statsFor=s.stats;
  await page.clock.setFixedTime(new Date(NAA.getTime()+61000));
  await page.evaluate(()=>{ Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'}); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(250);
  const t=await page.$$eval('#chartBars .stolpe',b=>({gamle:b.filter(x=>x.dataset.merke==='1').length,n:b.length,
    entre:b.filter(x=>/scaleY/.test(x.style.transform)).length}));
  sjekk(s.stats===statsFor+1,`${k}: /stats hentet`,s.stats-statsFor);
  if(endre) sjekk(t.gamle===0&&t.entre===t.n,`${k}: tegnet på nytt og vokser opp`,JSON.stringify(t));
  else sjekk(t.gamle===t.n&&t.entre===0,`${k}: diagrammet røres ikke, ingen animasjon`,JSON.stringify(t));
  sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
  await ctx.close();
}
// Tilbake til Oversikt-fanen (Henrik 30.11): samme regel — like tall → stolpene røres ikke; endrede tall → vokser opp.
// Første lasting (over: entré etter innlasting) og periodebytte animeres som før.
for(const [navn,endre] of [['like tall',false],['endrede tall',true]]){
  const st={bookinger:REALISTISK(),stats:STATS};
  const {ctx,page,s}=await nySide(375,st,{bevegelse:true}), k=`fanebytte, ${navn}: stolpene`;
  const maal=()=>page.$$eval('#chartBars .stolpe',b=>({gamle:b.filter(x=>x.dataset.merke==='1').length,n:b.length,
    entre:b.filter(x=>/scaleY/.test(x.style.transform)).length}));
  const tilDiagram=()=>page.evaluate(()=>{const r=document.getElementById('chartBars').getBoundingClientRect(); window.scrollTo(0,r.top+scrollY-200);});
  // første lasting: entré
  await page.evaluate(()=>window.scrollTo(0,0));
  const forste=await maal();
  sjekk(forste.entre===forste.n&&forste.n>0,`${k}: første lasting har entré`,JSON.stringify(forste));
  await tilDiagram(); await page.waitForTimeout(2200);
  await page.evaluate(()=>document.querySelectorAll('#chartBars .stolpe').forEach(b=>b.dataset.merke='1'));
  if(endre) st.stats={...STATS,daily:[...STATS.daily.slice(0,-1),dag('2026-12-01',1730,4)],current_week_revenue:1730};
  const statsFor=s.stats;
  await page.evaluate(()=>switchPanel('vekst')); await page.waitForTimeout(300);
  await page.evaluate(()=>switchPanel('oversikt')); await tilDiagram(); await page.waitForTimeout(250);
  const t=await maal();
  sjekk(s.stats>statsFor,`${k}: /stats hentet på nytt (Vekst henter også /stats)`,s.stats-statsFor);
  if(endre) sjekk(t.gamle===0&&t.entre===t.n,`${k}: tegnet på nytt og vokser opp`,JSON.stringify(t));
  else sjekk(t.gamle===t.n&&t.entre===0,`${k}: diagrammet røres ikke, ingen animasjon`,JSON.stringify(t));
  if(!endre){   // periodebytte animeres fortsatt
    await page.waitForTimeout(2000);
    await page.click('#segs [data-p="2uker"]'); await tilDiagram(); await page.waitForTimeout(250);
    const p=await maal();
    sjekk(p.gamle===0&&p.entre===p.n&&p.n===14,`${k}: periodebytte vokser opp som før`,JSON.stringify(p));
  }
  sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
  await ctx.close();
}

await browser.close(); server.close();
sjekk(prodSluppet===0,'ingen request forbi mocken (prod)',prodSluppet);
console.table(rapport);
console.log(feil?`✗ ${feil} avvik`:'OK ✓ — alle sjekker grønne'); console.log('Skjermbilder:',OUT);
if(feil) process.exitCode=1;

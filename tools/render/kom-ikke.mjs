// «Kom ikke» i kalenderens booking-detaljflate (Oversikt-utvidelsen, steg 1 — 29.11.2026). I dag er URØRT: bare kommende
// timer, ingen knapp (passerte timer hører til kalenderen og «Siste bookinger», steg 2).
//
// Kontrakt: PATCH /api/dashboard/bookings/:id {status:'ikke_mott'} markerer, {status:'bekreftet'} angrer (backend godtar
// 'bekreftet' bare fra 'ikke_mott'). Tallene ekskluderes i backend — frontend henter bare /stats på nytt.
// Verifiserer (måler, ikke bare bilde):
//   • I dag: neste + resten som før, ingen «Kom ikke»-knapp og ingen passerte timer; tom: «Ingen bookinger i dag.»;
//     alle passert: «Ingen flere bookinger i dag.» og ingenting mer
//   • kalenderen: detaljflaten har «Kom ikke» (≥ 44 px) fra start (i dag, pågående og tidligere dager), ikke for kommende;
//     trykk → PATCH ikke_mott, merkelapp «Kom ikke» (#e06c63) + «Angre», blokka får .noshow i samme rød, /stats på nytt;
//     Angre → PATCH bekreftet (aldri fullfort); tidligere dag allerede markert → Angre
//   • PATCH 500 → feil under knappen i detaljflaten, knappen virker igjen, ingen merkelapp
//   • PATCH 409 (backend: «Kom ikke» før starttid o.l.) → backendens tekst under knappen, statusen står som før overalt
//   • INGEN request mot prod: alt under /api/** mockes, resten avbrytes og telles
// Skjermbilder (mørk, 320/375; lys 375): .render-ut/kom-ikke/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT  = process.env.OUT || path.resolve(import.meta.dirname, '../../.render-ut/kom-ikke');
fs.mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css',
            '.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const server=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end('404');return;}
    r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(b);});});
await new Promise(r=>server.listen(0,r));
const PORT=server.address().port;

// Fast «nå»: tirsdag 1.12.2026 13:20 Oslo (UTC+1).
const NAA=new Date('2026-12-01T12:20:00Z');
const PROFIL={ booking_horizon_days: 28,hasPassword:true,name:'Sander',shop:'Saxe Cuts',email:'s@example.no',slug:'saxe-cuts'};
const BILLING={subscription_status:'active',page_status:'live',plan:'vekst',effective_plan:'vekst',effective_plan_grunn:'subscription',
  trial_start_at:null,trial_days_left:null,trial_ends_at:null,days_left:null,needs_attention:false,attention_grunn:null,
  cancel_at_period_end:false,current_period_end:'2026-12-27T00:00:00Z',sms_pakke_kan_kjopes:false};
const bk=(id,name,service,startZ,min,x={})=>{const s=new Date(startZ);return {id,name,service,start:s.toISOString(),
  end:new Date(s.getTime()+min*60000).toISOString(),status:'bekreftet',kilde:'bookingside',phone:'+4791234567',price_label:'450 kr',...x};};
const UUID=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
// Realistisk dag: tre passerte (én allerede markert), én som pågår (startet 13:00), tre igjen; i går med én markert.
const REALISTISK=()=>[
  bk(UUID(1),'Jonas Berg','Skin fade','2026-12-01T08:00:00Z',40),
  bk(UUID(2),'Ali Hassan','Klipp + skjegg','2026-12-01T09:00:00Z',45,{status:'ikke_mott'}),
  bk(UUID(3),'Markus Lie','Klipp','2026-12-01T10:30:00Z',30),
  bk(UUID(4),'Emil Nordby','Skin fade','2026-12-01T12:00:00Z',40),
  bk(UUID(5),'Henrik Dahl','Klipp','2026-12-01T13:30:00Z',30),
  bk(UUID(6),'Oskar Strand','Skjegg','2026-12-01T15:00:00Z',20),
  bk(UUID(7),'Sindre Moe','Skin fade','2026-12-01T16:30:00Z',40),
  bk(UUID(8),'Kristian Aas','Klipp','2026-11-30T09:00:00Z',30),
  bk(UUID(9),'Daniel Ruud','Skin fade','2026-11-30T11:00:00Z',40,{status:'ikke_mott'}),
  bk(UUID(10),'Thomas Bakke','Klipp','2026-12-02T10:00:00Z',30),
];
const LITE=()=>[bk(UUID(21),'Ola Nordmann','Klipp','2026-12-01T08:30:00Z',30)];
const dag=(d,revenue,count)=>({day:d,revenue,count,new:1,returning:count-1});
const STATS={daily:[dag('2026-11-24',2100,5),dag('2026-11-26',900,2),dag('2026-11-30',450,1),dag('2026-12-01',1350,3)],
  months:[{ym:'2026-10',customers:27},{ym:'2026-11',customers:22},{ym:'2026-12',customers:3}],
  months_with_data:['2026-10','2026-11','2026-12'],completed_all_time:142,record_customers_month:{ym:'2026-10',customers:27},
  current_week_revenue:1800,best_week_revenue:6000,best_week_start:'2026-09-07',weekly_revenue:[]};
const STATS_TOM={daily:[],months:[],months_with_data:[],completed_all_time:0,record_customers_month:null,weekly_revenue:[]};

let prodSluppet=0;
const browser=await chromium.launch();
async function nySide(bredde,st,{tema='dark'}={}){
  const ctx=await browser.newContext({viewport:{width:bredde,height:900},deviceScaleFactor:2,colorScheme:tema,reducedMotion:'reduce',timezoneId:'Europe/Oslo'});
  const page=await ctx.newPage();
  await page.clock.setFixedTime(NAA);
  await page.addInitScript(t=>{ try{ localStorage.setItem('bhq-theme',t); }catch(e){} },tema);
  const s={errs:[],patch:[],stats:0};
  page.on('pageerror',e=>s.errs.push(e.message)); page.on('dialog',d=>d.dismiss());
  await page.route(u=>u.hostname==='api.trybarberhq.com'&&!u.pathname.startsWith('/api/'),r=>{ prodSluppet++; return r.abort(); });
  await page.route('**/api/**',async route=>{
    const req=route.request(), u=new URL(req.url()), p=u.pathname;
    const J=(o,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(o)});
    const m=p.match(/^\/api\/dashboard\/bookings\/([^/]+)$/);
    if(req.method()==='PATCH'&&m){
      const body=JSON.parse(req.postData()||'{}'); s.patch.push({id:m[1],status:body.status});
      if(st.patchFeil) return J({error:'kunne ikke oppdatere booking'},500);
      if(st.patch409) return J({error:st.patch409},409);   // backend 4bb3063: feil tilstand (f.eks. før starttid)
      const b=st.bookinger.find(x=>x.id===m[1]); if(b) b.status=body.status;
      return J({id:m[1],status:body.status});
    }
    if(req.method()!=='GET') return J({ok:true});   // besvares lokalt, aldri videre
    if(p==='/api/dashboard/billing/status') return J(BILLING);
    if(p==='/api/dashboard/profile') return J(PROFIL);
    if(p==='/api/dashboard/stats'){ s.stats++; return J(st.stats); }
    if(p==='/api/dashboard/bookings') return J(st.bookinger);
    if(p==='/api/dashboard/aktivering') return J({har_bookingside_booking:true,har_booking:true});
    if(p==='/api/dashboard/hours') return J([0,1,2,3,4,5,6].map(d=>({weekday:d,is_closed:d===0,open_time:'09:00',close_time:'18:00'})));
    if(p==='/api/dashboard/services') return J({hoved:[{id:1,name:'Klipp',sort:0},{id:2,name:'Skin fade',sort:1}],tillegg:[]});
    if(p==='/api/dashboard/ledige') return J({dato:u.searchParams.get('dato'),antall:0,vis_banner:false});
    if(p==='/api/dashboard/story/ledige-timer/data') return J({tjenester:2,har_ledige:true,apne_dager:4,tilgjengelige_dager:4,dager:[]});
    if(p==='/api/dashboard/loyalty') return J({enabled:false,threshold:10,pct:100,participants:[],eligible:[],totals:{}});
    if(p==='/api/dashboard/attribution') return J({});
    if(p==='/api/dashboard/preview') return route.fulfill({status:200,contentType:'text/html',body:'<html><body></body></html>'});
    if (/date-overrides/.test(p)) return J({ overrides: [] });   // backendens form
    return J(/images|recent|referrals|winback|customers/.test(p)?[]:{});
  });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#idagInnhold .idag-tom, #idagInnhold .idag-neste',{timeout:15000});
  await page.evaluate(()=>document.fonts&&document.fonts.ready);
  await page.waitForTimeout(500);
  return {ctx,page,s};
}
const rapport=[]; let feil=0;
const sjekk=(ok,navn,detalj='')=>{ rapport.push({sjekk:navn,resultat:ok?'OK ✓':'✗ '+String(detalj).slice(0,180)}); if(!ok) feil++; };
async function skudd(page,navn,bredde){
  await page.mouse.move(0,0);
  const h=await page.evaluate(()=>document.documentElement.scrollHeight);
  await page.setViewportSize({width:bredde,height:h}); await page.waitForTimeout(150);
  await page.screenshot({path:path.join(OUT,`${navn}-${bredde}.png`),fullPage:true});
  await page.setViewportSize({width:bredde,height:900});
}
async function skuddSeksjon(page,navn,bredde){   // bare I DAG (lettere å se detaljene)
  await page.mouse.move(0,0);   // ingen hengende :hover i bildet
  await page.locator('#ovsIdag').screenshot({path:path.join(OUT,`${navn}-${bredde}.png`)});
}
const idag=page=>page.evaluate(()=>({
  neste:(document.querySelector('#idagInnhold .idag-neste .idag-tid')||{}).textContent||null,
  rader:[...document.querySelectorAll('#upcomingList .kom-rad.idag .up-time')].map(e=>e.textContent),   // «Senere i dag» i boksen (29.11)
  tom:(document.querySelector('#idagInnhold .idag-tom')||{}).textContent||null,
  igjen:document.getElementById('idagAntall').textContent,
  knapper:document.querySelectorAll('#ovsIdag [data-ki]').length,
  passerte:/Tidligere i dag|09:00|10:00|11:30/.test(document.getElementById('idagInnhold').textContent),
  tekst:document.getElementById('idagInnhold').textContent,
  overflow:document.documentElement.scrollWidth-innerWidth}));

// ── 1) I dag er urørt, 320/375: realistisk, tom, alle passert ─────────────────────────────────────────
for(const bredde of [320,375]){
  { const {ctx,page,s}=await nySide(bredde,{bookinger:REALISTISK(),stats:STATS}), k=`realistisk ${bredde}`;
    const t=await idag(page);
    sjekk(t.neste==='13:00'&&/Pågår nå · ferdig 13:40$/.test(t.tekst)&&JSON.stringify(t.rader)==='["14:30","16:00","17:30"]'&&t.igjen==='4 igjen',`${k}: 13:00 pågår øverst, rader 14:30/16:00/17:30, «4 igjen»`,JSON.stringify(t));
    sjekk(t.knapper===0&&!t.passerte,`${k}: ingen «Kom ikke» og ingen passerte timer i I dag`,JSON.stringify(t));
    sjekk(t.overflow<=0&&s.errs.length===0,`${k}: ingen overflow / pageerror`,t.overflow+' '+s.errs.join(' | '));
    await skudd(page,'oversikt-realistisk',bredde); await skuddSeksjon(page,'idag',bredde); await ctx.close(); }
  { const {ctx,page,s}=await nySide(bredde,{bookinger:[],stats:STATS_TOM}), k=`tom ${bredde}`;
    const t=await idag(page);
    sjekk(t.tekst==='Ingen bookinger i dag.'&&t.knapper===0,`${k}: bare «Ingen bookinger i dag.»`,JSON.stringify(t));
    sjekk(t.overflow<=0&&s.errs.length===0,`${k}: ingen overflow / pageerror`,t.overflow+' '+s.errs.join(' | '));
    await skudd(page,'oversikt-tom',bredde); await skuddSeksjon(page,'idag-tom',bredde); await ctx.close(); }
  { const {ctx,page,s}=await nySide(bredde,{bookinger:LITE(),stats:STATS_TOM}), k=`alle passert ${bredde}`;
    const t=await idag(page);
    sjekk(t.tekst==='Ingen flere bookinger i dag.'&&t.igjen==='0 igjen'&&t.knapper===0,`${k}: bare «Ingen flere bookinger i dag.» / «0 igjen»`,JSON.stringify(t));
    sjekk(t.overflow<=0&&s.errs.length===0,`${k}: ingen overflow / pageerror`,t.overflow+' '+s.errs.join(' | '));
    await skudd(page,'oversikt-lite',bredde); await skuddSeksjon(page,'idag-lite',bredde); await ctx.close(); }
}

// ── 2) PATCH feiler (detaljflaten) ────────────────────────────────────────────────────────────────────
{ const {ctx,page,s}=await nySide(375,{bookinger:REALISTISK(),stats:STATS,patchFeil:true});
  await page.click('#calOpenUpcoming'); await page.waitForTimeout(600);
  await page.evaluate(id=>openDetalj(id),UUID(4)); await page.waitForTimeout(200);
  await page.click('#bkDetailBackdrop [data-ki="paa"]'); await page.waitForTimeout(400);
  const m=await page.evaluate(()=>{const a=document.querySelector('#bkDetailBackdrop .bk-detail-actions'), e=a&&a.lastElementChild;
    return {feil:e&&e.classList.contains('row-err')?e.textContent:null, tag:document.querySelector('#bkDetailBackdrop .bk-detail-head .tag').textContent,
      av:a.querySelector('[data-ki]').disabled};});
  sjekk(m.feil==='Kunne ikke lagre. Prøv igjen.'&&m.tag!=='Kom ikke'&&!m.av,'500 i detaljflaten: feil under knappen, ingen merkelapp, knappen virker igjen',JSON.stringify(m));
  sjekk(s.errs.length===0,'500: ingen pageerror',s.errs.join(' | '));
  await ctx.close();
}

// ── 2b) PATCH 409 (backend avviser — f.eks. telefonklokka foran serverens): backendens tekst, status uendret ─────────
{ const T409='«Kom ikke» kan først settes når timen har startet.';
  const {ctx,page,s}=await nySide(375,{bookinger:REALISTISK(),stats:STATS,patch409:T409});
  await page.click('#calOpenUpcoming'); await page.waitForTimeout(600);
  await page.evaluate(id=>openDetalj(id),UUID(4)); await page.waitForTimeout(200);
  const blokkFor=await page.evaluate(id=>{const b=document.querySelector('.cal-block[data-id="'+id+'"]'); return b?b.className:null;},UUID(4));
  await page.click('#bkDetailBackdrop [data-ki="paa"]'); await page.waitForTimeout(400);
  const m=await page.evaluate(id=>{const a=document.querySelector('#bkDetailBackdrop .bk-detail-actions'), e=a&&a.lastElementChild, b=document.querySelector('.cal-block[data-id="'+id+'"]');
    return {feil:e&&e.classList.contains('row-err')?e.textContent:null, tag:document.querySelector('#bkDetailBackdrop .bk-detail-head .tag').textContent,
      knapp:a.querySelector('[data-ki]').textContent.trim(), av:a.querySelector('[data-ki]').disabled, blokk:b?b.className:null,
      kilde:(_bookingerKilde.find(x=>x.id===id)||{}).status, kal:(CAL.alle.find(x=>x.id===id)||{}).status};},UUID(4));
  sjekk(m.feil===T409,'409 i detaljflaten: backendens tekst vises (ikke den generelle)',JSON.stringify(m));
  sjekk(m.tag!=='Kom ikke'&&m.knapp==='Kom ikke'&&!m.av&&m.blokk===blokkFor&&m.kilde!=='ikke_mott'&&m.kal!=='ikke_mott','409: statusen står som før (merkelapp, knapp, kalenderblokk, data), knappen virker igjen',JSON.stringify(m));
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,'TESTDATA-409-375.png')});
  sjekk(s.errs.length===0,'409: ingen pageerror',s.errs.join(' | '));
  await ctx.close();
}

// ── 3) Kalenderen, 320/375 ────────────────────────────────────────────────────────────────────────────
const detalj=page=>page.evaluate(()=>{const d=document.querySelector('#bkDetailBackdrop .bk-detail'); if(!d||document.getElementById('bkDetailBackdrop').hidden) return null;
  const k=d.querySelector('[data-ki]'); return {tag:d.querySelector('.bk-detail-head .tag').textContent,knapp:k?k.textContent.trim():null,
    kh:k?(()=>{ // trykkflaten slik fingeren møter den: piksler loddrett gjennom midten der trykket treffer knappen (synlig 40 px + usynlig ::after)
      k.scrollIntoView({block:'center',behavior:'instant'}); const r=k.getBoundingClientRect(),x=r.left+r.width/2; let n=0; for(let y=Math.floor(r.top)-12;y<r.bottom+12;y++){const e=document.elementFromPoint(x,y+.5); if(e&&(e===k||k.contains(e)))n++;} return n;})():0,tagFarge:getComputedStyle(d.querySelector('.bk-detail-head .tag')).color};});
for(const bredde of [320,375]){
  const st={bookinger:REALISTISK(),stats:STATS};
  const {ctx,page,s}=await nySide(bredde,st), k=`kalender ${bredde}`;
  await page.click('#calOpenUpcoming'); await page.waitForTimeout(600);
  await page.$eval('.cal-scroll',e=>{e.scrollTop=0;}); await page.waitForTimeout(200);
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,`kalender-idag-${bredde}.png`)});
  // Dagens 09:00 (passert, ikke markert)
  await page.evaluate(id=>openDetalj(id),UUID(1)); await page.waitForTimeout(250);
  let d=await detalj(page);
  sjekk(d&&d.knapp==='Kom ikke'&&d.kh>=44,`${k}: passert i dag → «Kom ikke» (≥ 44 px)`,JSON.stringify(d));
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,`kalender-detalj-for-${bredde}.png`)});
  const statsFor=s.stats;
  await page.click('#bkDetailBackdrop [data-ki="paa"]'); await page.waitForTimeout(500);
  d=await detalj(page);
  sjekk(JSON.stringify(s.patch.at(-1))===JSON.stringify({id:UUID(1),status:'ikke_mott'}),`${k}: PATCH ikke_mott`,JSON.stringify(s.patch));
  sjekk(s.stats>statsFor,`${k}: /stats hentes på nytt`,`${statsFor}→${s.stats}`);
  sjekk(d&&d.tag==='Kom ikke'&&d.knapp==='Angre'&&/rgb\(224, 108, 99\)/.test(d.tagFarge),`${k}: merkelapp «Kom ikke» (rød) + Angre`,JSON.stringify(d));
  const blokk=await page.$eval(`.cal-block[data-id="${UUID(1)}"]`,e=>[e.classList.contains('noshow'),getComputedStyle(e).borderLeftColor].join(' '));
  sjekk(/^true rgb\(224, 108, 99\)/.test(blokk),`${k}: kalenderblokka får .noshow i samme rød`,blokk);
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,`kalender-detalj-etter-${bredde}.png`)});
  await page.click('#bkDetailBackdrop [data-ki="av"]'); await page.waitForTimeout(500);
  d=await detalj(page);
  sjekk(JSON.stringify(s.patch.at(-1))===JSON.stringify({id:UUID(1),status:'bekreftet'})&&d.knapp==='Kom ikke',`${k}: Angre → bekreftet, knappen tilbake`,JSON.stringify([s.patch.at(-1),d]));
  await page.evaluate(()=>lukkDetalj());
  // Kommende (14:30) → ingen knapp
  await page.evaluate(id=>openDetalj(id),UUID(5)); await page.waitForTimeout(200);
  d=await detalj(page); sjekk(d&&d.knapp===null,`${k}: kommende time → ingen knapp`,JSON.stringify(d));
  await page.evaluate(()=>lukkDetalj());
  // Pågående (13:00, startet 20 min siden) → knapp
  await page.evaluate(id=>openDetalj(id),UUID(4)); await page.waitForTimeout(200);
  d=await detalj(page); sjekk(d&&d.knapp==='Kom ikke',`${k}: pågående time → «Kom ikke»`,JSON.stringify(d));
  await page.evaluate(()=>lukkDetalj());
  // I går: gå til dagen, 11:00 allerede markert
  await page.evaluate(()=>calPrev()); await page.waitForTimeout(300);
  await page.$eval('.cal-scroll',e=>{e.scrollTop=0;}); await page.waitForTimeout(200);
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,`kalender-igaar-${bredde}.png`)});
  await page.evaluate(id=>openDetalj(id),UUID(9)); await page.waitForTimeout(200);
  d=await detalj(page); sjekk(d&&d.tag==='Kom ikke'&&d.knapp==='Angre',`${k}: tidligere dag, markert → merkelapp + Angre`,JSON.stringify(d));
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,`kalender-igaar-detalj-${bredde}.png`)});
  await page.evaluate(()=>lukkDetalj());
  await page.evaluate(id=>openDetalj(id),UUID(8)); await page.waitForTimeout(200);
  d=await detalj(page); sjekk(d&&d.knapp==='Kom ikke',`${k}: tidligere dag, ikke markert → «Kom ikke»`,JSON.stringify(d));
  sjekk(s.errs.length===0,`${k}: ingen pageerror`,s.errs.join(' | '));
  await ctx.close();
}

// ── 4) Lys modus (fargen i detaljflaten), 375 ─────────────────────────────────────────────────────────
{ const {ctx,page,s}=await nySide(375,{bookinger:REALISTISK(),stats:STATS},{tema:'light'});
  await page.click('#calOpenUpcoming'); await page.waitForTimeout(600);
  await page.evaluate(id=>openDetalj(id),UUID(2)); await page.waitForTimeout(250);
  const farge=await page.$eval('#bkDetailBackdrop .bk-detail-head .tag',e=>getComputedStyle(e).color);
  sjekk(/rgb\(184, 67, 58\)/.test(farge),'lys: merkelapp #b8433a',farge);
  await page.mouse.move(0,0); await page.screenshot({path:path.join(OUT,'kalender-detalj-lys-375.png')});
  sjekk(s.errs.length===0,'lys: ingen pageerror',s.errs.join(' | '));
  await ctx.close();
}

await browser.close(); server.close();
sjekk(prodSluppet===0,'ingen request forbi mocken (prod)',prodSluppet);
console.table(rapport);
console.log(feil?`✗ ${feil} avvik`:'OK ✓ — alle sjekker grønne'); console.log('Skjermbilder:',OUT);
if(feil) process.exitCode=1;

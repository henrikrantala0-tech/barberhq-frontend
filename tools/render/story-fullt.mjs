// tools/render/story-fullt.mjs — «Lag story» når ingen dager har ledige tider (backend story-storre, ee20605).
//   Oversikt (steg 5, 29.11): /story/ledige-timer/data neste_ledige → «Neste ledige: torsdag 10:00» nederst i boksen i
//   I DAG; neste_ledige null + apne_dager_7 > 0 → dempet «Fullbooket de neste dagene.»; stengt / eldre backend / ingen
//   tjeneste / feil → ingenting. «Lag story» ved siden av BARE ved /ledige vis_banner (dagen svakere enn vanlig), aldri
//   ved fullbooket/stengt. Den gamle lenka/linja i I DAG finnes ikke. Generatoren: preview 409 {kode:'ingen_ledige_tider'} → #storyFeil med egen
//   tekst, iframen skjult (ikke rått JSON).
// Alt under /api/** mockes; ingen request når api.trybarberhq.com (forsøk === fanget).
//   node tools/render/story-fullt.mjs   → .render-ut/story-fullt/*.png
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT  = path.resolve(import.meta.dirname, '../../.render-ut/story-fullt');
fs.mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'};
const server=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end('404');return;}
    r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(b);});});
await new Promise(r=>server.listen(0,r));
const PORT=server.address().port;

const billing={subscription_status:null,page_status:'live',plan:null,effective_plan:'basis',effective_plan_grunn:'gratis',
  needs_attention:false,cancel_at_period_end:false,current_period_end:null,sms_saldo:0,sms_paaminnelser_sendes:false,
  sms_pakker:[],sms_pakke_kan_kjopes:false,sms_tilbud_avvist_at:null,trial_days_left:null,trial_ends_at:null};
// neste_ledige / apne_dager_7 (backend 29.11): første ledige tid de neste 7 dagene, fra samme dagliste som storyen.
const FULLT={tjenester:1,tjeneste_id:'s1',valgt_dager:4,har_ledige:false,apne_dager:5,tilgjengelige_dager:0,oppdatert:'Oppdatert ons 13:00',dager:[],
  neste_ledige:null,apne_dager_7:5};
const LEDIG={tjenester:1,tjeneste_id:'s1',valgt_dager:4,har_ledige:true,tilgjengelige_dager:7,oppdatert:'Oppdatert ons 13:00',dager:[{dato:'2026-10-15',overskrift:'Tor 15.10',tekst:'10:00, 11:00'}],
  neste_ledige:{dato:'2026-10-15',tid:'10:00'},apne_dager_7:7};   // 15.10.2026 er en torsdag (ikke i dag/i morgen) → «torsdag 10:00»
// Alle dager stengt (apne_dager_7:0): ikke «fullbooket» → ingenting. Eldre backend uten feltene → ingenting (ingen påstand uten dekning).
const STENGT={tjenester:1,tjeneste_id:'s1',valgt_dager:4,har_ledige:false,apne_dager:0,tilgjengelige_dager:0,oppdatert:'',dager:[],neste_ledige:null,apne_dager_7:0};
const FULLT_UTEN_FELT={tjenester:1,tjeneste_id:'s1',valgt_dager:4,har_ledige:false,tilgjengelige_dager:0,oppdatert:'',dager:[]};
const UTEN_TJENESTE={tjenester:0,valgt_dager:4,har_ledige:false,tilgjengelige_dager:0,dager:[],oppdatert:''};
const INGEN_LEDIGE={error:'Ingen ledige tider de neste dagene — ingen story å lage.',kode:'ingen_ledige_tider'};

let prodForsok=0, prodFanget=0;
const browser=await chromium.launch();
async function nySide(bredde,{data,dataStatus=200,visBanner=true,preview409=false}){
  const page=await browser.newPage({viewport:{width:bredde,height:900},deviceScaleFactor:2});
  const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('dialog',d=>d.dismiss());
  page.on('request',q=>{ if(new URL(q.url()).hostname==='api.trybarberhq.com') prodForsok++; });
  await page.route(u=>u.hostname==='api.trybarberhq.com',r=>{ prodFanget++; return r.abort(); });
  await page.route('**/api/**',async route=>{
    const req=route.request(), u=new URL(req.url()), p=u.pathname;
    if(u.hostname==='api.trybarberhq.com') prodFanget++;
    const json=(o,s=200)=>route.fulfill({status:s,contentType:'application/json',body:JSON.stringify(o)});
    if(p==='/api/dashboard/billing/status') return json(billing);
    if(p==='/api/dashboard/profile') return json({hasPassword:true,name:'Henrik',shop:'Grand Barber',email:'h@g.no',slug:'grand-barber'});
    if(p==='/api/dashboard/ledige') return json({antall:3,vis_banner:visBanner});
    if(p.endsWith('/story/ledige-timer/data')) return dataStatus===200?json(data):json({error:'x'},dataStatus);
    if(p.endsWith('/story/ledige-timer/preview')) return preview409?json(INGEN_LEDIGE,409)
      : route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<!doctype html><body style="background:#111"><div id="days"></div></body>'});
    if(p==='/api/dashboard/preview') return route.fulfill({status:200,contentType:'text/html',body:'<html></html>'});
    return json(/images|recent|services|hours|referrals|winback|rebooking|bookings/.test(p)?[]:{});
  });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`,{waitUntil:'networkidle'});
  await page.waitForTimeout(500);
  return {page,errs};
}
const synlig=(page,sel)=>page.$eval(sel,e=>e.offsetParent!==null).catch(()=>false);
const rapport=[]; const bilder=[];
const push=(n,f,errs)=>rapport.push({sjekk:n,resultat:f.length?'✗ '+f.join(' | '):'OK ✓',jsfeil:errs.length?errs.join('; '):'ingen'});

// Oversikt (steg 5, 29.11): «Neste ledige» nederst i boksen i I DAG / «Fullbooket de neste dagene.». «Lag story» ved siden av
// BARE når /ledige gir vis_banner (i dag eller i morgen svakere enn vanlig). Den gamle lenka/linja i I DAG finnes ikke.
const OVERSIKT=[
  {id:'fullt',         opts:{data:FULLT},                 knapp:false, neste:null,            fullt:true,  bilde:true},
  {id:'ledig',         opts:{data:LEDIG},                 knapp:true,  neste:'torsdag 10:00', fullt:false, bilde:true},
  {id:'ledig-uten-banner', opts:{data:LEDIG,visBanner:false}, knapp:false, neste:'torsdag 10:00', fullt:false, bilde:true},
  {id:'stengt',        opts:{data:STENGT,visBanner:false}, knapp:false, neste:null,           fullt:false, bilde:true},
  {id:'stengt-banner', opts:{data:STENGT},                knapp:false, neste:null,            fullt:false},   // svak dag hjelper ikke uten ledige tider
  {id:'fullt-banner',  opts:{data:FULLT},                 knapp:false, neste:null,            fullt:true},    // fullbooket → aldri «Lag story»
  {id:'fullt-uten-felt',opts:{data:FULLT_UTEN_FELT},      knapp:false, neste:null,            fullt:false},
  {id:'uten-tjeneste', opts:{data:UTEN_TJENESTE},         knapp:false, neste:null,            fullt:false},
  {id:'data-feil',     opts:{data:null,dataStatus:500},   knapp:false, neste:null,            fullt:false},
];
for(const w of [320,375]){
  for(const c of OVERSIKT){
    if(w===320&&!c.bilde) continue;
    const {page,errs}=await nySide(w,c.opts);
    const f=[];
    const m={knapp:await synlig(page,'#upcomingList .kl-story'), fullt:await synlig(page,'#upcomingList .kl-fullt'),
      neste:await page.$eval('#upcomingList .kl-neste-tid',e=>e.offsetParent!==null?e.textContent:null).catch(()=>null),
      gammel:await page.$$eval('#storyOpenOversikt, #storyLedigeLinje, #storyFullt',e=>e.length)};
    for(const k of ['knapp','fullt','neste']) if(m[k]!==c[k]) f.push(`${k}=${m[k]}`);
    if(m.gammel) f.push('den gamle lenka/linja i I DAG finnes fortsatt');
    if(c.fullt){
      const t=await page.$eval('#upcomingList .kl-fullt',e=>e.textContent.trim());
      if(t!=='Fullbooket de neste dagene.') f.push(`tekst «${t}»`);
      const farge=await page.$eval('#upcomingList .kl-fullt',e=>getComputedStyle(e).color);
      const mut=await page.evaluate(()=>{ const s=document.createElement('span'); s.style.color='var(--mut)'; document.body.appendChild(s); const c=getComputedStyle(s).color; s.remove(); return c; });
      if(farge!==mut) f.push(`ikke dempet (${farge})`);
    }
    if(c.bilde){
      // Uten «Neste ledige»/«Fullbooket» (stengt): sentrer på periodevelgeren rett under, så tomrommet synes.
      await page.$eval((c.fullt||c.neste)?'#upcomingList .kl':'#segs',e=>e.scrollIntoView({block:'center'})); await page.waitForTimeout(200);
      const fil=path.join(OUT,`oversikt-${c.id}-${w}.png`); await page.screenshot({path:fil}); bilder.push(fil);
    }
    push(`${w} Oversikt ${c.id}`,f,errs); await page.close();
  }
  // Generatoren: 409 ingen_ledige_tider. apne_dager:0 (alle stengt) → egen tekst; > 0 eller mangler → «Fullt».
  const FULLT_TEKST='Fullt de neste dagene. Det er ingen ledige tider å lage story av.';
  for(const [id,data,vent,bilde] of [['409',FULLT,FULLT_TEKST,true],['409-stengt',STENGT,'Du har stengt alle de neste dagene.',true],['409-uten-felt',FULLT_UTEN_FELT,FULLT_TEKST,false]]){
    if(!bilde&&w===320) continue;
    const {page,errs}=await nySide(w,{data,preview409:true});
    await page.evaluate(()=>window.aapneStory&&window.aapneStory()); await page.waitForTimeout(1500);
    const f=[];
    const t=await page.$eval('#storyFeil',e=>getComputedStyle(e).display!=='none'?e.textContent.trim():'—');
    if(t!==vent) f.push(`storyFeil «${t}»`);
    if(await page.$eval('#storyFrame',e=>getComputedStyle(e).visibility!=='hidden')) f.push('iframen (rått JSON) synes');
    if(bilde){ const fil=path.join(OUT,`generator-${id}-${w}.png`); await page.screenshot({path:fil}); bilder.push(fil); }
    push(`${w} generator ${id}`,f,errs); await page.close();
  }
}
await browser.close(); server.close();
rapport.push({sjekk:'ingen request når prod',resultat:prodForsok===prodFanget?'OK ✓':`✗ ${prodForsok} forsøk, ${prodFanget} fanget`,jsfeil:'—'});
console.table(rapport);
console.log('Bilder:\n'+bilder.join('\n'));
process.exit(rapport.some(r=>r.resultat.startsWith('✗')||(r.jsfeil!=='ingen'&&r.jsfeil!=='—'))?1:0);

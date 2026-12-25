// tools/render/stolper-dybde.mjs — stolpene (grafstil, standard Gradient) + entré-animasjonen i den FELLES stolpen.
//
// Begge diagrammene (Oversikt #chartBars og Vekst #trend) tegnes av grafStolpe/.stolpe og animeres av stolpeEntre.
// Utseendet per stil (Gradient/Kontur/Enkel, lys/mørk, Konto-valget) vaktes av tools/render/grafstil.mjs; HER: standardstilen
// (ingen grafstil fra backend → Gradient) og animasjonen. «Myk 3D» (G, 27.11) er erstattet av grafstilene (Henrik 04.12.2026).
// Vakter:
//   • Gradient: Oversikt-stolpene i gradienten (festet til grafen), radius 3 i toppen / 0 i bunnen, toppkant på avsluttede dager,
//     ingen på dagens; Vekst: avsluttede måneder i aksent med fade + toppkant, inneværende i gradienten, rekorden i 9c-gull
//     (#d4a03f) uten glød; Oversikt ingen gull; 0-stolper uten bilde og skygge
//   • ingen rester av den gamle stolpen eller prototypen (stolpeHtml, colorForRatio, STOLPE_GULL, --stolpe-farge, proto-vekst …)
//   • hakking: Chrome-sporing under entréen — alle overganger composited (bare transform/opacity), ingen layout midt i
//     animasjonen, jevne bildeintervaller
//   • animasjon: venter under bretten (IntersectionObserver), starter når diagrammet kommer til syne; scaleY 0→1,
//     700 ms, cubic-bezier(.2,.8,.2,1), 60 ms mellom stolpene; tallene (.mval) toner inn når stolpen er oppe; bare
//     transform/opacity; kjører igjen ved periodebytte og når man går tilbake til fanen; reduced motion → ferdige stolper
//   • ingen pageerror, ingen request forbi mocken
// Skjermbilder (mørk): per bredde 320/375/1280 ett ark med Oversikt og Vekst → .render-ut/stolper-dybde/stolper-<bredde>.png
//   (exit 1 ved avvik)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT  = path.resolve(import.meta.dirname, '../../.render-ut/stolper-dybde');
fs.rmSync(OUT, { recursive:true, force:true }); fs.mkdirSync(OUT, { recursive:true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

// Fast «nå»: torsdag 31.12.2026 10:00 Oslo. Siste uke = 25.–31. des, alle fargetrinn.
const NAA = new Date('2026-12-31T09:00:00Z');
const DES = { 18:3200, 19:0, 20:800, 21:1600, 22:2400, 23:0, 24:2800, 25:600, 26:1400, 27:0, 28:2000, 29:3000, 30:3600, 31:4000, 10:1200, 12:2600, 14:1800 };
const daily = Object.entries(DES).filter(([,kr]) => kr>0).map(([d,kr]) => ({ day:'2026-12-'+String(d).padStart(2,'0'), revenue:kr, count:Math.round(kr/400), new:1, returning:Math.max(0,Math.round(kr/400)-1) }));
const STATS = { daily, months_with_data:['2026-11','2026-12'], current_week_revenue:9000, best_week_revenue:12000, best_week_start:'2026-11-09', weekly_revenue:[],
  months:[{ym:'2026-07',customers:14},{ym:'2026-08',customers:22},{ym:'2026-09',customers:18},{ym:'2026-10',customers:31},{ym:'2026-11',customers:40},{ym:'2026-12',customers:27}],
  record_customers_month:{ym:'2026-11',customers:40}, completed_all_time:152 };
const BOOKINGER = [
  { id:1, name:'Jonas Berg', service:'Fade', start:'2026-12-31T13:00:00Z', end:'2026-12-31T13:40:00Z', status:'bekreftet', kilde:'bookingside' },
  { id:2, name:'Emre Yilmaz', service:'Skin fade', start:'2027-01-02T10:00:00Z', end:'2027-01-02T10:45:00Z', status:'bekreftet', kilde:'bookingside' },
];

const browser = await chromium.launch();
const sjekker = []; const sjekk = (navn, ok, detalj='') => sjekker.push({ navn, ok:!!ok, detalj });
let forbi = 0;

async function aapne({ bredde, hoyde=900, bevegelse=false }) {
  const ctx = await browser.newContext({ viewport:{ width:bredde, height:hoyde }, deviceScaleFactor:2, reducedMotion: bevegelse ? 'no-preference' : 'reduce' });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.clock.setFixedTime(NAA);
  await page.addInitScript(() => { try { localStorage.setItem('bhq-theme','dark'); } catch(e){} });
  await page.route('https://api.trybarberhq.com/**', r => { if (new URL(r.request().url()).pathname.startsWith('/api/')) return r.fallback(); forbi++; return r.abort(); });
  await page.route('**/api/**', route => { const p = new URL(route.request().url()).pathname;
    const J = o => route.fulfill({ status:200, contentType:'application/json', body:JSON.stringify(o) });
    if (route.request().method() !== 'GET') return J({ ok:true });
    if (p === '/api/dashboard/profile') return J({ hasPassword:true, name:'Henrik', shop:'Grand Barber', slug:'grand-barber' });
    if (p === '/api/dashboard/billing/status') return J({ effective_plan:'vekst', effective_plan_grunn:'subscription', subscription_status:'active', plan:'vekst', page_status:'live', needs_attention:false });
    if (p === '/api/dashboard/stats') return J(STATS);
    if (p === '/api/dashboard/bookings') return J(BOOKINGER);
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking:true, har_booking:true });
    if (p === '/api/dashboard/ledige') return J({ antall:0, vis_banner:false });
    if (/date-overrides/.test(p)) return J({ overrides: [] });   // backendens form
    return J(/images|recent|services|hours|referrals|customers|winback|loyalty/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil:'domcontentloaded' });
  await page.waitForSelector('#chartBars .cbar-col');
  await page.evaluate(() => document.fonts && document.fonts.ready); await page.waitForTimeout(300);
  return { ctx, page, errs };
}

// Klasser, bilde, farge og skygge per stolpe.
const MAAL = sel => [...document.querySelectorAll(sel+' .stolpe')].map(e => {
  const c = getComputedStyle(e);
  return { null:e.classList.contains('null'), rekord:e.classList.contains('rekord'), aktiv:e.classList.contains('gs-aktiv'), avs:e.classList.contains('gs-avs'),
    bilde:c.backgroundImage, farge:c.backgroundColor, filter:c.filter, skygge:c.boxShadow, rTopp:c.borderTopLeftRadius, rBunn:c.borderBottomLeftRadius };
});
const TOPPKANT = 'rgba(255, 255, 255, 0.5) 0px 1.5px 0px 0px inset';
function sjekkNull(tag, liste) {
  sjekk(`${tag}: radius 3 i toppen / 0 i bunnen`, liste.filter(b=>!b.null).every(b => b.rTopp==='3px' && b.rBunn==='0px'), JSON.stringify(liste.map(b=>b.rTopp)));
  sjekk(`${tag}: 0-stolper uten bilde og skygge`, liste.filter(b=>b.null).every(b => b.bilde==='none' && b.skygge==='none'));
}

// ── 1) Stilen (G) + skjermbilder: 320/375/1280 ───────────────────────────────────────────────────────
for (const bredde of [320,375,1280]) {
  const { ctx, page, errs } = await aapne({ bredde });
  await page.addStyleTag({ content:'.bunn-nav{display:none!important}' });   // sticky bunn-nav skal ikke ligge over utsnittet
  const tag = `${bredde}`;
  if (bredde===375) {
    const rester = await page.evaluate(async () => { const t = await (await fetch(location.pathname)).text();
      return [...new Set(t.match(/stolpeHtml|stolpeFarge|stolpeFyll|colorForRatio|STOLPE_GULL|--stolpe-farge|data-stolpe|--stolpe-mix|--dybde|stolpeFra|stolpeTil|ProtoVekst|proto-vekst/g) || [])].join(','); });
    sjekk('ingen rester av den gamle stolpen, variantene eller prototypen i dashbordet', !rester, rester);
  }
  const ov = await page.evaluate(MAAL, '#chartBars');
  sjekkNull(`${tag} Oversikt`, ov);
  const ovMed = ov.filter(b => !b.null);
  sjekk(`${tag} Oversikt (Gradient): alle stolpene i gradienten, toppkant på avsluttede dager, ingen på dagens`,
    ovMed.length>0 && ovMed.every(b => /linear-gradient/.test(b.bilde) && /rgb\(62, 207, 126\)/.test(b.bilde)) && ovMed.filter(b=>b.avs).every(b => b.skygge===TOPPKANT) && ovMed.filter(b=>b.aktiv).every(b => b.skygge==='none'),
    JSON.stringify(ovMed.map(b => [b.avs, b.aktiv, b.skygge]).slice(0,3)));
  sjekk(`${tag} Oversikt: ingen gullstolpe, ingen glød`, ov.every(b => !b.rekord && b.filter==='none'));
  const ovFil = path.join(OUT, `_ov-${bredde}.png`);
  const r0 = await page.evaluate(() => { const a=document.getElementById('segs').getBoundingClientRect(), b=document.querySelector('.chart-wrap').getBoundingClientRect(), p=document.getElementById('oversikt').getBoundingClientRect();
    return { x:p.left, w:p.width, y:a.top+scrollY, h:b.bottom-a.top }; });
  const w = Math.min(bredde, r0.w+32);
  await page.screenshot({ path:ovFil, fullPage:true, clip:{ x:Math.max(0,r0.x-16), y:r0.y-16, width:w, height:r0.h+32 } });
  await page.evaluate(() => switchPanel('vekst')); await page.waitForSelector('#trend .mcol'); await page.waitForTimeout(400);
  const vk = await page.evaluate(MAAL, '#trend');
  sjekkNull(`${tag} Vekst`, vk);
  const gull = vk.filter(b => b.rekord), avs = vk.filter(b => b.avs), akt = vk.filter(b => b.aktiv);
  sjekk(`${tag} Vekst: gull bare på rekordmåneden — 9c-gull (#d4a03f, satin + toppkant), ingen glød`, gull.length===1 && gull[0].farge==='rgb(212, 160, 63)' && /repeating-linear-gradient/.test(gull[0].bilde)
    && /rgba\(255, 232, 178, 0\.8\) 0px 1\.5px 0px 0px inset/.test(gull[0].skygge) && vk.every(b => b.filter==='none'), JSON.stringify(gull.map(b=>[b.farge,b.filter])));
  sjekk(`${tag} Vekst (Gradient): avsluttede i aksent med fade + toppkant, inneværende i gradienten uten toppkant`,
    avs.length>0 && avs.every(b => /^linear-gradient\(rgb\(77, 139, 255\)/.test(b.bilde) && /inset/.test(b.skygge)) && akt.length===1 && /rgb\(62, 207, 126\)/.test(akt[0].bilde) && akt[0].skygge==='none',
    JSON.stringify([avs[0] && avs[0].bilde.slice(0,60), akt[0] && akt[0].skygge]));
  const vkFil = path.join(OUT, `_vk-${bredde}.png`);
  const r1 = await page.evaluate(() => { const a=document.getElementById('vekstTrendH').getBoundingClientRect(), b=document.getElementById('trend').getBoundingClientRect(), p=document.getElementById('vekst').getBoundingClientRect();
    return { x:p.left, w:p.width, y:a.top+scrollY, h:b.bottom-a.top }; });
  await page.screenshot({ path:vkFil, fullPage:true, clip:{ x:Math.max(0,r1.x-16), y:r1.y-16, width:w, height:r1.h+32 } });
  sjekk(`${tag}: ingen pageerror`, errs.length===0, errs.join(' | ').slice(0,160));
  await ctx.close();
  // Ark: Oversikt | Vekst, på sidens egen bakgrunn.
  const b64 = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
  const c2 = await browser.newContext({ viewport:{ width:w*2+90, height:400 }, deviceScaleFactor:2 }); const pg = await c2.newPage();
  const celle = (t, f) => `<div><div style="font-size:12.5px;margin:0 0 8px;opacity:.65">${t}</div><img src="${b64(f)}" style="width:${w}px;display:block"></div>`;
  await pg.setContent(`<html><body style="margin:0;background:#0a0a0a;font-family:Inter,system-ui,sans-serif;color:#fff">
    <div style="padding:14px 30px 4px;font-size:15px;font-weight:600">Stolper ${bredde} px — myk 3D (G), mørk</div>
    <div style="display:grid;grid-template-columns:${w}px ${w}px;gap:24px 30px;padding:12px 30px 24px">
      ${celle('Oversikt (Siste uke)', ovFil)}${celle('Vekst (Kunder per måned)', vkFil)}
    </div></body></html>`);
  await pg.waitForTimeout(150);
  await pg.screenshot({ path:path.join(OUT, `stolper-${bredde}.png`), fullPage:true }); await c2.close();
  fs.rmSync(ovFil, { force:true }); fs.rmSync(vkFil, { force:true });
}

// ── 1c) Hakking — Chrome-sporing under entréen på Vekst ─────────────────────────────────────────────────
// Krav: alle overganger kjører på compositoren (compositeFailed 0 — bare transform/opacity, skyggene statiske), ingen
// layout midt i animasjonen, og jevne bildeintervaller (headless uten GPU: grensene er romslige).
{
  const { ctx, page, errs } = await aapne({ bredde:375, hoyde:900, bevegelse:true });
  await page.evaluate(() => switchPanel('vekst')); await page.waitForSelector('#trend .mcol'); await page.evaluate(() => scrollTo(0,0));
  await page.waitForTimeout(2500);   // første entré ferdig
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Tracing.start', { categories:'devtools.timeline,blink.animations', transferMode:'ReturnAsStream' });
  await page.evaluate(() => { window.__rammer=[]; let sist=performance.now(); (function f(t){ window.__rammer.push(t-sist); sist=t; if(window.__rammer.length<200) requestAnimationFrame(f); })(performance.now());
    stolpeEntre(document.getElementById('trend')); });
  await page.waitForTimeout(1700);
  const ferdig = new Promise(r => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); const { stream } = await ferdig;
  let data='', c; do { c = await cdp.send('IO.read', { handle:stream }); data += c.data; } while (!c.eof);
  const ev = (j => Array.isArray(j) ? j : j.traceEvents)(JSON.parse(data));
  const t0 = Math.min(...ev.filter(e => e.name==='UpdateLayoutTree' || e.name==='Layout').map(e => e.ts));
  const iMidten = e => (e.ts - t0)/1000 > 150 && (e.ts - t0)/1000 < 1250;   // etter oppstart, gjennom stolpene og tallene, før ryddingen
  const layout = ev.filter(e => e.name==='Layout' && e.ph==='X' && iMidten(e)).length;
  const feilet = ev.filter(e => e.args && e.args.data && e.args.data.compositeFailed).map(e => e.args.data.compositeFailed);
  const rammer = await page.evaluate(() => window.__rammer.slice(3, 60));
  const sortert = [...rammer].sort((a,b)=>a-b), p95 = sortert[Math.floor(sortert.length*0.95)], maks = sortert[sortert.length-1];
  const tr = await page.evaluate(() => [...document.querySelectorAll('#trend .stolpe, #trend .mval')].every(e => !e.style.transition || /^(transform|opacity) /.test(e.style.transition)));
  console.log(`  hakking: p95 ${p95.toFixed(1)} ms, maks ${maks.toFixed(1)} ms, layout ${layout}, ikke-composited ${feilet.length}`);
  sjekk('hakking: alle overganger på compositoren, bare transform/opacity, ingen layout midt i animasjonen', feilet.length===0 && tr && layout===0, `feilet ${feilet.join(',')}, layout ${layout}`);
  sjekk(`hakking: jevne bildeintervaller (p95 ${p95.toFixed(1)} ms, maks ${maks.toFixed(1)} ms)`, p95 < 25 && maks < 50, `p95 ${p95.toFixed(1)} / maks ${maks.toFixed(1)}`);
  sjekk('hakking: ingen pageerror', errs.length===0, errs.join(' | '));
  await ctx.close();
}

// ── 2) Animasjon ─────────────────────────────────────────────────────────────────────────────────────
const skala = (sel) => [...document.querySelectorAll(sel+' .stolpe')].map(e => { const t = getComputedStyle(e).transform; if (t==='none') return 1; const m = t.match(/matrix\(([^)]+)\)/); return m ? +m[1].split(',')[3] : 1; });
{
  const { ctx, page, errs } = await aapne({ bredde:375, hoyde:560, bevegelse:true });
  const under = await page.evaluate(() => document.getElementById('chartBars').getBoundingClientRect().top > innerHeight);
  sjekk('animasjon: Oversikt-diagrammet ligger under bretten ved lasting (forutsetning)', under);
  await page.waitForTimeout(1200);
  const foer = await page.evaluate(skala, '#chartBars');
  sjekk('animasjon: venter under bretten — stolpene står på 0 til diagrammet synes', foer.every(v => v===0), foer.join(','));
  await page.evaluate(() => document.getElementById('chartBars').scrollIntoView({ block:'center' }));
  await page.waitForTimeout(80);
  const tr = await page.evaluate(() => [...document.querySelectorAll('#chartBars .stolpe')].map(e => e.style.transition));
  sjekk('animasjon: 700 ms, cubic-bezier(.2,.8,.2,1), 60 ms mellom stolpene, bare transform',
    tr.every((t,i) => t===`transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1)${i?' '+i*60+'ms':''}`), tr.slice(0,3).join(' | '));
  await page.waitForTimeout(250);
  const midt = await page.evaluate(skala, '#chartBars');
  sjekk('animasjon: én etter én (første er lenger oppe enn siste underveis)', midt[0] > midt[midt.length-1], midt.map(v=>v.toFixed(2)).join(','));
  await page.waitForTimeout(1400);
  const etter = await page.evaluate(skala, '#chartBars');
  const rydd = await page.evaluate(() => [...document.querySelectorAll('#chartBars .stolpe')].every(e => !e.style.transition && !e.style.transform));
  sjekk('animasjon: ferdig på skala 1, inline-stilene ryddet', etter.every(v => v===1) && rydd, etter.join(','));
  // Periodebytte → kjører igjen.
  await page.click('#segs [data-p="2uker"]'); await page.waitForTimeout(60);
  const p2 = await page.evaluate(skala, '#chartBars');
  sjekk('periodebytte (Siste 2 uker): animasjonen kjører igjen', p2.length===14 && p2[p2.length-1] < 1, p2.map(v=>v.toFixed(2)).join(','));
  await page.waitForTimeout(2000);
  // Vekst: tallene toner inn etter stolpen.
  await page.evaluate(() => switchPanel('vekst')); await page.waitForSelector('#trend .mcol');
  await page.evaluate(() => window.scrollTo(0,0)); await page.waitForTimeout(80);
  const vt = await page.evaluate(() => [...document.querySelectorAll('#trend .mcol')].map(c => ({ bar:c.querySelector('.stolpe').style.transition, tall:c.querySelector('.mval')?.style.transition || '' })));
  sjekk('Vekst: samme entré (700 ms / 60 ms), tallene toner inn når stolpen er oppe (opacity, forsinkelse = stolpens + 700 ms)',
    vt.every((v,i) => v.bar===`transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1)${i?' '+i*60+'ms':''}` && (!v.tall || v.tall===`opacity 250ms ${i*60+700}ms`)), JSON.stringify(vt.slice(0,2)));
  await page.waitForTimeout(150);
  const tallTidlig = await page.evaluate(() => [...document.querySelectorAll('#trend .mval')].map(e => +getComputedStyle(e).opacity));
  sjekk('Vekst: tallene er skjult mens stolpene vokser', tallTidlig.every(v => v < 0.05), tallTidlig.join(','));
  await page.waitForTimeout(1600);
  const tallSent = await page.evaluate(() => [...document.querySelectorAll('#trend .mval')].map(e => +getComputedStyle(e).opacity));
  const vkEtter = await page.evaluate(skala, '#trend');
  sjekk('Vekst: til slutt står stolpene og tallene ferdige', tallSent.every(v => v===1) && vkEtter.every(v => v===1), tallSent.join(',')+' / '+vkEtter.join(','));
  // Tilbake til Oversikt med SAMME tall → stolpene står ferdige, ingen ny entré (Henrik 30.11). Endrede tall → vokser opp:
  // vaktes i siste-bookinger.mjs (fanebytte-sjekkene).
  await page.evaluate(() => switchPanel('oversikt')); await page.waitForTimeout(80);
  await page.evaluate(() => document.getElementById('chartBars').scrollIntoView({ block:'center' })); await page.waitForTimeout(100);
  const tilbake = await page.evaluate(skala, '#chartBars');
  sjekk('tilbake til Oversikt, like tall: ingen ny animasjon', tilbake.length>0 && tilbake.every(v => v===1), tilbake.map(v=>v.toFixed(2)).join(','));
  sjekk('animasjon: ingen pageerror', errs.length===0, errs.join(' | ').slice(0,160));
  await ctx.close();
}
{ // Reduced motion: ferdige stolper med en gang, tallene synlige, ingen inline-animasjon.
  const { ctx, page, errs } = await aapne({ bredde:375, hoyde:560 });
  const ov = await page.evaluate(skala, '#chartBars');
  await page.evaluate(() => switchPanel('vekst')); await page.waitForSelector('#trend .mcol'); await page.waitForTimeout(50);
  const vk = await page.evaluate(skala, '#trend'), tall = await page.evaluate(() => [...document.querySelectorAll('#trend .mval')].map(e => +getComputedStyle(e).opacity));
  sjekk('reduced motion: stolpene står ferdige uten animasjon, tallene synlige', ov.every(v=>v===1) && vk.every(v=>v===1) && tall.every(v=>v===1), ov.join(',')+' / '+vk.join(',')+' / '+tall.join(','));
  sjekk('reduced motion: ingen pageerror', errs.length===0, errs.join(' | '));
  await ctx.close();
}

await browser.close(); server.close();
sjekk('ingen request forbi mocken', forbi===0, forbi);
const feil = sjekker.filter(s => !s.ok);
for (const s of sjekker) console.log((s.ok?'✓ ':'✗ ')+s.navn+(s.ok||!s.detalj?'':'  — '+s.detalj));
console.log(`\n${sjekker.length-feil.length}/${sjekker.length} sjekker grønne. Skjermbilder: ${OUT}`);
process.exit(feil.length ? 1 : 0);

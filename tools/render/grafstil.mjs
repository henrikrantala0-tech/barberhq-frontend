// tools/render/grafstil.mjs — stolpene i Oversikt og Vekst med de tre grafstilene (Henrik 04.12.2026, godkjent prototype).
//
// Erstatter stolper-felles.mjs (colorForRatio/«samme farge for samme ratio» er borte). Vakter, mot mock (ingen kall når prod):
//   • Stilene (Gradient / Kontur / Enkel) i mørk og lys modus, 320 og 375: Oversikt i Siste uke, Siste 2 uker og Denne mnd og
//     Vekst — bildet/fargen per stil, toppkant på avsluttede, ingen på den aktive, spor (mørk #17191c / lys #ececef), skillelinjer,
//     Kontur-fyllet, ingen gull i Oversikt, ingen sideveis scroll.
//   • Toppen av gradienten i Oversikt = medianen av de fem beste dagene i daily[] (en unormal toppdag påvirker den ikke);
//     i Vekst = beste måned i visningen.
//   • Vekst teller besøk (months[].klipp) og kaller dem «besøk» overalt (26.12.2026), bare «Kommer tilbake» er personer: «Besøk per måned», «Besøk i snitt per måned»,
//     «Kommer tilbake», «Besøk totalt»; trykk-kortet «N besøk», nye/gjengangere, endring fra forrige måned og «Holder tempoet».
//     Ordet «klipp» står ingen steder i Vekst-grafen, kortene eller trykk-kortet.
//   • Rekorden = beste AVSLUTTEDE måned (9c-gull #d4a03f); går inneværende måned forbi, beholder den gradienten.
//   • «Besøk i snitt per måned» = avsluttede måneder fra første måned med data (tomme med, inneværende ikke); grafen starter på
//     første måned med data (maks 6), aldri tomme måneder før start.
//   • Nye barbere: UKER FØRST, SÅ MÅNEDER — under to hele kalendermåneder «Besøk per uke» (daily[], mandag–søndag, «U48», maks 8
//     under 720 px / 12 ellers, samme stilregler, ingen gull, toppen = beste uke), første uke uten spor, ingen data = tom aktiv
//     stolpe + én linje, kortene «Besøk i snitt per uke»/«Beste uke» og «Besøk denne uka», trykk-kortet per uke; ved to hele
//     måneder byttes det til «Besøk per måned» med gull.
//   • Konto → Utseende → Grafstil: tre fliser på én rad (også 320), valget gjelder med en gang og lagres med PUT /settings
//     {grafstil}; feil → tilbake + melding; piltaster; eldre backend uten feltet → raden skjult, Gradient, ingen PUT.
//   • Første tegning venter på /profile (ingen Gradient-blink for en Kontur-barber).
//   • Gløden: flyt i Gradient/Enkel, stråle i Kontur; keyframes bare transform/opacity; glans-kjeden har aldri mer enn én timer
//     (fanebytte), står stille i bakgrunnen; reduced motion: ingen glød, ingen glans.
// Skjermbilder → .render-ut/grafstil/  (TESTDATA, ikke ekte data).   node tools/render/grafstil.mjs   (exit 1 ved avvik)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '../../site');
const OUT  = path.resolve(import.meta.dirname, '../../.render-ut/grafstil');
fs.rmSync(OUT, { recursive:true, force:true }); fs.mkdirSync(OUT, { recursive:true });
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

// «Nå»: torsdag 17.12.2026 kl. 11 Oslo. 90 dager med dager; fem beste: 9000 (unormal) · 4200 · 4000 · 3900 · 3800 → median 4000.
const NAA = new Date('2026-12-17T10:00:00Z');
const dag = (d) => { const x = new Date(Date.UTC(2026, 11, 17)); x.setUTCDate(x.getUTCDate() - d); return x.toISOString().slice(0, 10); };
const daily = [];
for (let d = 89; d >= 0; d--) { const wd = new Date(dag(d) + 'T12:00:00Z').getUTCDay(); if (wd === 0) continue;
  let kr = 1200 + ((d * 389) % 1700); if (d === 40) kr = 9000; if (d === 12) kr = 4200; if (d === 20) kr = 4000; if (d === 2) kr = 3900; if (d === 55) kr = 3800; if (d === 0) kr = 1100;
  daily.push({ day:dag(d), revenue:kr, count:Math.round(kr / 400), new:1, returning:Math.max(0, Math.round(kr / 400) - 1) }); }
const TOPP = 4000;
// Vekst: klipp ≠ customers (grafen skal telle besøk). Rekord (avsluttet) = okt 180.
const MND = (klippDes) => [ { ym:'2026-07', klipp:120, customers:80, nye:30 }, { ym:'2026-08', klipp:150, customers:95, nye:25 }, { ym:'2026-10', klipp:180, customers:110, nye:22 },
  { ym:'2026-11', klipp:160, customers:100, nye:20 }, { ym:'2026-12', klipp:klippDes, customers:60, nye:12 } ];
const statsMed = (klippDes) => ({ daily, months:MND(klippDes), months_with_data:['2026-07','2026-08','2026-10','2026-11','2026-12'], completed_all_time:1440,
  kommer_tilbake:{ tilbake:30, av:45 }, record_customers_month:{ ym:'2026-10', customers:110 }, current_week_revenue:8000, best_week_revenue:20000, best_week_start:'2026-10-05', weekly_revenue:[] });
const HOURS = [1,2,3,4,5,6].map(wd => ({ weekday:wd, is_closed:false, open_time:'09:00', close_time:'17:00', breaks:[] })).concat([{ weekday:0, is_closed:true, open_time:null, close_time:null, breaks:[] }]);

const browser = await chromium.launch();
const sjekker = []; const sjekk = (navn, ok, detalj = '') => sjekker.push({ navn, ok:!!ok, detalj:String(detalj).slice(0, 300) });
let forbi = 0;

async function aapne({ bredde = 375, tema = 'dark', grafstil = 'gradient', klippDes = 90, bevegelse = false, putFeil = false, profilForsink = 0, stats = null } = {}) {
  const ctx = await browser.newContext({ viewport:{ width:bredde, height:900 }, deviceScaleFactor:2, reducedMotion: bevegelse ? 'no-preference' : 'reduce', isMobile:true, hasTouch:true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.clock.setFixedTime(NAA);
  await page.addInitScript(t => { try { localStorage.setItem('bhq-theme', t); } catch (e) {} }, tema);
  const put = []; let lagret = grafstil;
  await page.route('https://api.trybarberhq.com/**', r => { if (new URL(r.request().url()).pathname.startsWith('/api/')) return r.fallback(); forbi++; return r.abort(); });
  await page.route('**/api/**', async route => { const req = route.request(), p = new URL(req.url()).pathname, m = req.method();
    const J = (o, s = 200) => route.fulfill({ status:s, contentType:'application/json', body:JSON.stringify(o) });
    if (p === '/api/dashboard/settings' && m === 'PUT') { const b = JSON.parse(req.postData() || '{}'); put.push(b);
      if (putFeil) return J({ error:'feil' }, 500); if (b.grafstil) lagret = b.grafstil; return J({ ok:true, grafstil:lagret }); }
    if (m !== 'GET') return J({ ok:true });
    if (p === '/api/dashboard/profile') { if (profilForsink) await new Promise(r => setTimeout(r, profilForsink));
      const pr = { hasPassword:true, name:'Test', shop:'Testbarber', slug:'testbarber' }; if (grafstil !== null) pr.grafstil = lagret; return J(pr); }
    if (p === '/api/dashboard/billing/status') return J({ effective_plan:'vekst', effective_plan_grunn:'subscription', subscription_status:'active', plan:'vekst', page_status:'live', needs_attention:false, sms_pakke_kan_kjopes:false });
    if (p === '/api/dashboard/stats') return J(stats || statsMed(klippDes));
    if (p === '/api/dashboard/hours') return J(HOURS);
    if (p === '/api/dashboard/date-overrides') return J({ overrides:[] });
    if (p === '/api/dashboard/settings') return J(Object.assign({ sms_paaminnelse_enabled:true, sms_rebooking_enabled:false, rebooking_interval_days:35 }, grafstil !== null ? { grafstil:lagret } : {}));
    if (p === '/api/dashboard/aktivering') return J({ har_bookingside_booking:true, har_booking:true });
    if (p === '/api/dashboard/ledige') return J({ antall:0, vis_banner:false });
    return J(/images|bookings|recent|services|referrals|customers|winback|loyalty|sms-logg/.test(p) ? [] : {}); });
  await page.goto(`http://localhost:${PORT}/no/dashboard.html`, { waitUntil:'domcontentloaded' });
  if (!stats || stats.daily.length) await page.waitForSelector('#chartBars .stolpe', { state:'attached' }); else await page.waitForTimeout(1200);
  await page.addStyleTag({ content:'.bunn-nav{display:none!important}' });
  await page.waitForTimeout(400);
  return { ctx, page, errs, put };
}
const periode = async (page, p) => { if (p === 'maaned') { await page.click('#maanedBtn'); await page.click('#maanedMeny [data-ym=""]'); } else if (p !== 'uke') await page.click(`#segs [data-p="${p}"]`);
  await page.waitForFunction(n => document.querySelectorAll('#chartBars .stolpe').length === n, p === 'uke' ? 7 : p === '2uker' ? 14 : 17); await page.waitForTimeout(150); };
const vekst = async page => { await page.evaluate(() => switchPanel('vekst')); await page.waitForSelector('#trend .mcol'); await page.waitForTimeout(250); };
const LES = sel => [...document.querySelectorAll(sel + ' .stolpe')].map(e => { const c = getComputedStyle(e), f = getComputedStyle(e, '::before'), kol = e.closest('.cbar-col,.mcol'), sp = kol && kol.querySelector('.gs-spor'), sk = kol && kol.querySelector('.cbar-spor,.mspor');
  const glod = [...e.querySelectorAll('.gs-glod')].filter(g => getComputedStyle(g).display !== 'none').map(g => g.className.replace('gs-glod ', '').split(' ')[0]);
  return { kl:e.className, null:e.classList.contains('null'), aktiv:e.classList.contains('gs-aktiv'), avs:e.classList.contains('gs-avs'), rekord:e.classList.contains('rekord'),
    bilde:c.backgroundImage, farge:c.backgroundColor, skygge:c.boxShadow, kant:c.borderLeftWidth + ' ' + c.borderLeftColor, for:f.content !== 'none' ? f.backgroundColor : null, forBilde:f.content !== 'none' ? f.backgroundImage : null, forMaske:f.content !== 'none' ? (f.maskImage || f.webkitMaskImage || 'none') : null, filter:c.filter,
    spor:sp ? [getComputedStyle(sp).backgroundColor, getComputedStyle(sp).opacity] : null, skille:sk ? getComputedStyle(sk, '::before').backgroundColor : null, glod, tall:(kol.querySelector('.mval') || {}).textContent || null,
    etter:getComputedStyle(e, '::after').backgroundImage, andel:e.getBoundingClientRect().width / ((kol.querySelector('.mspor,.cbar-spor') || kol).getBoundingClientRect().width || 1), bredde:e.getBoundingClientRect().width }; });
const GRONN = 'rgb(62, 207, 126)', LYSGRONN = 'rgb(198, 247, 218)', MORKGRONN = 'rgb(47, 179, 108)', LYSEBLAA = 'rgb(63, 176, 255)';
const AKSENT_FADE = /^linear-gradient\(rgb\(77, 139, 255\) 0%, rgb\(77, 139, 255\) 22%/;
function stilSjekk(tag, stil, tema, liste, flate) {
  const med = liste.filter(b => !b.null && !b.rekord), avs = med.filter(b => b.avs), akt = med.filter(b => b.aktiv);
  const lys = tema === 'light', grad = b => b.bilde.includes(GRONN) && b.bilde.includes(lys ? MORKGRONN : LYSGRONN) && !b.bilde.includes(lys ? LYSGRONN : MORKGRONN)
    && (lys ? b.bilde.includes('rgb(58, 99, 200)') && !b.bilde.includes('rgb(26, 42, 92)')   // lys: bunnen er middels mørk blå
            : b.bilde.startsWith('linear-gradient(to top, rgba(42, 74, 156, 0) 0%') && !b.bilde.includes('rgb(26, 42, 92)') && b.farge === 'rgba(0, 0, 0, 0)');   // mørk: bunnen toner ut til gjennomsiktig (18.12.2026), ingen fast farge under
  // Kontur (18.12.2026): stolpen = fyllet (samme blå gradient med lav alfa, rett på flaten), kanten = ring i ::before (maske) med den
  // blå gradienten. Ingen dekkende flate: ::before har ingen bakgrunnsfarge, stolpen ingen bakgrunnsfarge.
  const blaa = b => b.bilde.includes(LYSEBLAA.replace('rgb', 'rgba').replace(')', ', ' + (lys ? '0.16' : '0.24') + ')')) && !b.bilde.includes(GRONN) && b.farge === 'rgba(0, 0, 0, 0)'
    && (b.forBilde || '').includes(LYSEBLAA) && /linear-gradient/.test(b.forMaske || '') && b.for === 'rgba(0, 0, 0, 0)'
    && (lys || b.forBilde.startsWith('linear-gradient(to top, rgba(42, 74, 156, 0) 0%')), fyll = lys ? 'fyll 16 % blå' : 'fyll 24 % blå, bunnen gjennomsiktig';
  if (stil === 'gradient') {
    if (flate === 'ov') sjekk(`${tag}: alle stolpene i gradienten (${lys ? 'slutter på #2fb36c' : 'lys grønn øverst'}), toppkant på avsluttede`, med.every(grad) && avs.every(b => /0px 1\.5px 0px 0px inset/.test(b.skygge)), JSON.stringify(med.map(b => b.bilde.slice(0, 50))));
    else sjekk(`${tag}: avsluttede i aksent med fade + toppkant, inneværende i gradienten`, avs.every(b => AKSENT_FADE.test(b.bilde) && /inset/.test(b.skygge)) && akt.every(grad), JSON.stringify(avs.map(b => b.bilde.slice(0, 50))));
  } else if (stil === 'kontur') {
    if (flate === 'ov') sjekk(`${tag}: kontur i blå gradient (ingen grønn), fyll ${fyll}, ingen lys toppkant`, med.every(b => blaa(b) && b.skygge === 'none'), JSON.stringify(med.map(b => [b.bilde.slice(0, 60), b.farge, (b.forBilde || '').slice(0, 50), b.forMaske])));
    else sjekk(`${tag}: avsluttede = kontur i aksent som lysner mot toppen (ingen toppkant/ramme), inneværende kontur i blå gradient med fyll`, avs.every(b => b.bilde === 'none' && (b.farge.startsWith('color(srgb') || b.farge.startsWith('rgba(')) && (b.forBilde || '').startsWith('linear-gradient(to top, rgb(77, 139, 255) 0%, rgb(77, 139, 255) 55%') && /linear-gradient/.test(b.forMaske || '') && b.kant.startsWith('0px') && b.skygge === 'none') && akt.every(blaa), JSON.stringify(avs.map(b => [b.bilde.slice(0, 30), b.farge, (b.forBilde || '').slice(0, 40)]).concat(akt.map(b => [b.bilde.slice(0, 40), b.forMaske]))));
  } else sjekk(`${tag}: alle i aksent med fade, toppkant på avsluttede`, med.every(b => AKSENT_FADE.test(b.bilde)) && avs.every(b => /inset/.test(b.skygge)), JSON.stringify(med.map(b => b.bilde.slice(0, 50))));
  const tre = b => b.etter.includes('linear-gradient(90deg');
  sjekk(`${tag}: svak 3D ${stil === 'kontur' ? 'ikke i Kontur' : 'på alle stolpene'} (aldri på gullet)`, liste.filter(b => !b.null).every(b => tre(b) === (stil !== 'kontur' && !b.rekord)), JSON.stringify(liste.map(b => [b.kl, tre(b)])));
  if (flate === 'vk') {
    const medFade = b => !(stil === 'enkel' && !b.rekord) && !(stil === 'gradient' && b.avs);
    sjekk(`${tag}: stolpene ~65 % av kolonnen (maks 62 px)`, liste.filter(b => !b.null).every(b => Math.abs(b.andel - .65) < .02 || Math.abs(b.bredde - 62) < .6), JSON.stringify(liste.map(b => +b.andel.toFixed(3))));
    sjekk(`${tag}: subtil fade mot bakgrunnen nederst (også gullet), ikke dobbel på stolper med aksent-fade`, liste.filter(b => !b.null).every(b => medFade(b) === b.etter.startsWith('linear-gradient(to top')), JSON.stringify(liste.map(b => [b.kl, b.etter.slice(0, 30)])));
  }
  sjekk(`${tag}: aktiv stolpe uten toppkant, spor ${lys ? '#ececef' : '#17191c'} bak, glød ${stil === 'kontur' ? 'stråle' : 'flyt'}`, akt.length === 1 && akt[0].skygge === 'none'
    && liste.some(b => b.spor && b.spor[0] === (lys ? 'rgb(236, 236, 239)' : 'rgb(23, 25, 28)') && b.spor[1] === '1'), JSON.stringify(akt.map(b => [b.skygge, b.glod])) + JSON.stringify(liste.map(b => b.spor).filter(Boolean)));
  sjekk(`${tag}: skillelinjer ${lys ? 'svake mørke' : 'svake lyse'}`, liste.slice(1).every(b => b.skille === (lys ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.055)')), JSON.stringify(liste.map(b => b.skille)));
}

// ── 1) stilene × tema × bredde ──
const bilder = [];
for (const stil of ['gradient', 'kontur', 'enkel']) for (const tema of ['dark', 'light']) for (const bredde of [375, 320]) {
  const { ctx, page, errs } = await aapne({ bredde, tema, grafstil:stil }); const t0 = `${stil} ${tema === 'light' ? 'lys' : 'mørk'} ${bredde}`;
  sjekk(`${t0}: data-grafstil=${stil} fra /profile`, await page.evaluate(() => document.documentElement.getAttribute('data-grafstil')) === stil);
  for (const p of ['uke', '2uker', 'maaned']) {
    await periode(page, p);
    const ov = await page.evaluate(LES, '#chartBars'), tag = `${t0} Oversikt ${p}`;
    const gh = await page.evaluate(() => { const cb = document.getElementById('chartBars'); return { gh:parseFloat(getComputedStyle(cb).getPropertyValue('--graf-h')), mx:Math.max(...window.chartDays.map(d => d.kr)) }; });
    sjekk(`${tag}: toppen = medianen av de fem beste dagene (${TOPP} kr, ikke den unormale 9000)`, Math.abs(gh.gh - 110 * TOPP / gh.mx) < 0.6, JSON.stringify(gh));
    stilSjekk(tag, stil, tema, ov, 'ov');
    sjekk(`${tag}: ingen gull i Oversikt`, ov.every(b => !b.rekord));
    if (bredde === 375 && stil === 'gradient' && p === 'uke') bilder.push([`${t0} Oversikt`, await klipp(page, '.chart-wrap', `ov-${stil}-${tema}-${bredde}-${p}.png`)]);
    if (bredde === 375 || p === 'maaned') await klipp(page, '.chart-wrap', `ov-${stil}-${tema}-${bredde}-${p}.png`);
  }
  sjekk(`${t0} Oversikt: ingen sideveis scroll`, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) === 0);
  await vekst(page);
  const vk = await page.evaluate(LES, '#trend'), tag = `${t0} Vekst`;
  stilSjekk(tag, stil, tema, vk, 'vk');
  const gull = vk.filter(b => b.rekord);
  sjekk(`${tag}: rekorden (okt, 180 besøk) i 9c-gull, ingen glød`, gull.length === 1 && gull[0].tall === '180' && gull[0].farge === 'rgb(212, 160, 63)' && gull[0].filter === 'none', JSON.stringify(gull));
  sjekk(`${tag}: tallene over stolpene er besøk (months[].klipp)`, JSON.stringify(vk.map(b => b.tall)) === JSON.stringify(['120', '150', null, '180', '160', '90']), JSON.stringify(vk.map(b => b.tall)));
  sjekk(`${tag}: ingen sideveis scroll`, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) === 0);
  await klipp(page, '#vekstStats|#trendWrap', `vk-${stil}-${tema}-${bredde}.png`);
  if (bredde === 375) { await page.evaluate(() => switchPanel('abonnement')); await page.waitForSelector('#grafstilRad:not([hidden])'); await klipp(page, '#grafstilRad', `konto-${stil}-${tema}-${bredde}.png`); }
  sjekk(`${t0}: ingen pageerror`, errs.length === 0, errs.join(' | ')); await ctx.close();
}
async function klipp(page, sel, fil) {
  const r = await page.evaluate(s => { const [a, b] = s.split('|').map(x => document.querySelector(x)); a.scrollIntoView({ block:'center' }); const ra = a.getBoundingClientRect(), rb = (b || a).getBoundingClientRect(); return { y:ra.top - 12, h:rb.bottom - ra.top + 24 }; }, sel);
  await page.waitForTimeout(60); const f = path.join(OUT, fil);
  await page.screenshot({ path:f, clip:{ x:0, y:Math.max(0, r.y), width:page.viewportSize().width, height:Math.min(r.h, 900) } }); return f;
}

// ── 2) Vekst: tekstene, trykk-kortet og rekordregelen ──
{ const { ctx, page, errs } = await aapne({}); await vekst(page);
  const t = await page.evaluate(() => ({ h:document.getElementById('vekstTrendH').textContent, kpi:[...document.querySelectorAll('#vekstStats .l')].map(e => e.textContent.trim()),
    // toLocaleString gir hardt mellomrom i «1 440» → normaliseres
    v:[...document.querySelectorAll('#vekstStats .v')].map(e => e.textContent.replace(/\s/g, ' ').trim()), sub:(document.querySelector('#vekstStats .sub') || {}).textContent }));
  sjekk('Vekst: «Besøk per måned» og kortene «Besøk i snitt per måned», «Kommer tilbake», «Besøk totalt»', t.h === 'Besøk per måned' && JSON.stringify(t.kpi) === JSON.stringify(['Besøk i snitt per måned', 'Kommer tilbake', 'Besøk totalt']), JSON.stringify(t));
  sjekk('Vekst: snitt = besøk ÷ AVSLUTTEDE måneder fra første måned, tomme med (jul–nov: 610 ÷ 5 = 122; ikke desember), beste måned = rekorden (oktober med 180), totalt 1 440', t.v[0] === '122' && t.sub === 'Beste måned: oktober med 180' && t.v[2] === '1 440', JSON.stringify(t));
  const kort = async i => { await page.evaluate(i => { document.querySelectorAll('#trend .mcol')[i].click(); }, i); await page.waitForTimeout(100);
    return page.evaluate(() => ({ sel:document.getElementById('trendWrap').classList.contains('sel'), dag:document.getElementById('trendHudDag').textContent, n:document.getElementById('trendHudN').textContent,
      enh:document.querySelector('#trendHud .hud-cuts').textContent, nye:document.getElementById('trendHudNye').textContent, gj:document.getElementById('trendHudGj').textContent, en:document.getElementById('trendHudEndring').textContent })); };
  const nov = await kort(4);
  sjekk('trykk-kortet (nov): «160 besøk», 20 nye, 140 gjengangere, «−20 besøk fra okt»', nov.sel && nov.dag === 'november 2026' && nov.n === '160' && nov.enh === 'besøk' && nov.nye === '20 nye' && nov.gj === '140 gjengangere' && nov.en === '−20 besøk fra okt', JSON.stringify(nov));
  await page.waitForTimeout(600);   // /hours er hentet
  const des = await kort(5);
  sjekk('trykk-kortet (des, inneværende): «90 kunder» og «Holder tempoet: ca. …»', des.n === '90' && /^Holder tempoet: ca\. \d+$/.test(des.en), JSON.stringify(des));
  const jul = await kort(0);
  sjekk('trykk-kortet (jul, første måned): ingen endringslinje', jul.n === '120' && jul.en === '', JSON.stringify(jul));
  await kort(0); sjekk('trykk-kortet: nytt trykk på samme stolpe lukker', !(await page.evaluate(() => document.getElementById('trendWrap').classList.contains('sel'))));
  const ord = await page.evaluate(() => { document.querySelectorAll('#trend .mcol')[3].click(); return ['#vekstStats', '#vekstTrendH', '#trendSub', '#trendWrap'].map(s => document.querySelector(s).textContent).join(' '); });
  sjekk('Vekst: ordet «klipp» står ingen steder i grafen, kortene eller trykk-kortet', !/klipp/i.test(ord), ord.match(/.{20}klipp.{20}/i));
  sjekk('Vekst (tekster): ingen pageerror', errs.length === 0, errs.join(' | ')); await ctx.close(); }
{ const { ctx, page } = await aapne({ klippDes:200 }); await vekst(page);
  const vk = await page.evaluate(LES, '#trend'), sub = await page.evaluate(() => document.querySelector('#vekstStats .sub').textContent);
  sjekk('rekordregelen: inneværende måned (200) forbi rekorden — beholder gradienten, gullet står på okt (180) til måneden er over', vk[5].aktiv && !vk[5].rekord && vk[3].rekord && sub === 'Beste måned: oktober med 180', JSON.stringify([vk[5].kl, vk[3].kl, sub]));
  await ctx.close(); }

// ── 2b) Nye barbere: uker først, så måneder ──
// Testdata fra en startdag til «nå» (17.12.2026, torsdag i uke 51): søndag stengt, 1–5 besøk per dag. Forventet per uke regnes
// her uavhengig av dashbordet (ISO-uke, mandag–søndag).
function statsFra(fra, kommer_tilbake = null) {
  const dl = [];
  for (let x = new Date(fra + 'T00:00:00Z'); x <= new Date('2026-12-17T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1)) {
    if (x.getUTCDay() === 0) continue; const n = Math.floor((x - Date.UTC(2026, 0, 1)) / 864e5), c = 1 + (n * 7) % 5;
    dl.push({ day:x.toISOString().slice(0, 10), revenue:c * 400, count:c, new:n % 3 === 0 ? 1 : 0, returning:c - (n % 3 === 0 ? 1 : 0) }); }
  const mnd = {}; for (const d of dl) { const m = mnd[d.day.slice(0, 7)] ||= { ym:d.day.slice(0, 7), klipp:0, customers:0, nye:0 }; m.klipp += d.count; m.customers += d.count; m.nye += d.new; }
  const months = Object.values(mnd), sum = dl.reduce((a, d) => a + d.count, 0);
  return { daily:dl, months, months_with_data:months.map(m => m.ym), completed_all_time:sum, kommer_tilbake, record_customers_month:null,
    current_week_revenue:0, best_week_revenue:0, best_week_start:null, weekly_revenue:[] };
}
const STATS_TOM = { daily:[], months:[], months_with_data:[], completed_all_time:0, kommer_tilbake:null, record_customers_month:null, current_week_revenue:0, best_week_revenue:0, best_week_start:null, weekly_revenue:[] };
function isoUke(key) { const t = new Date(key + 'T00:00:00Z'), n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); }
function forventUker(stats) { const u = new Map();
  for (const d of stats.daily) { const t = new Date(d.day + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); const k = t.toISOString().slice(0, 10);
    const w = u.get(k) || { start:k, uke:isoUke(k), c:0, nye:0 }; w.c += d.count; w.nye += d.new; u.set(k, w); }
  return [...u.values()]; }
// «Kommer tilbake» krever minst 10 kunder med første besøk for minst 6 uker siden (kommerTilbakeStat) — gjelder også ukevisningen.
const UKER7 = statsFra('2026-11-02', { tilbake:9, av:14 }), UKER12 = statsFra('2026-10-01'), FORSTE = statsFra('2026-12-14', { tilbake:0, av:0 }), BYTTE = statsFra('2026-09-01', { tilbake:31, av:52 });
const LES_UKE = () => ({ h:document.getElementById('vekstTrendH').textContent, sub:document.getElementById('trendSub').textContent,
  lbl:[...document.querySelectorAll('#trend .mlbl')].map(e => e.textContent), tall:[...document.querySelectorAll('#trend .mcol')].map(c => (c.querySelector('.mval') || {}).textContent || null),
  hoyde:[...document.querySelectorAll('#trend .stolpe')].map(e => Math.round(e.getBoundingClientRect().height)), gh:parseFloat(getComputedStyle(document.getElementById('trend')).getPropertyValue('--graf-h')),
  spor:document.querySelectorAll('#trend .gs-spor').length, gull:document.querySelectorAll('#trend .gull, #trend .rekord, #trend .rekord-gull').length,
  tomStolpe:document.querySelectorAll('#trend .uke-tom-stolpe').length, linje:document.getElementById('vekstTomLinje').checkVisibility() ? document.getElementById('vekstTomLinje').textContent : null,
  kpiVis:document.getElementById('vekstStats').checkVisibility(), kpi:[...document.querySelectorAll('#vekstStats .l')].map(e => e.textContent.trim()),
  v:[...document.querySelectorAll('#vekstStats .v')].map(e => e.textContent.replace(/\s/g, ' ').trim()), kpiSub:[...document.querySelectorAll('#vekstStats .sub')].map(e => e.textContent),
  side:document.documentElement.scrollWidth - innerWidth });
// Stilene × tema × 320/375 — ny konto, 7 uker (alle får plass)
const e7 = forventUker(UKER7);
for (const stil of ['gradient', 'kontur', 'enkel']) for (const tema of ['dark', 'light']) for (const bredde of [375, 320]) {
  const { ctx, page, errs } = await aapne({ bredde, tema, grafstil:stil, stats:UKER7 }); await vekst(page);
  const tag = `${stil} ${tema === 'light' ? 'lys' : 'mørk'} ${bredde} Vekst-uker`, vk = await page.evaluate(LES, '#trend'), m = await page.evaluate(LES_UKE);
  stilSjekk(tag, stil, tema, vk, 'vk');
  // Henrik 14.12.2026: en uke med 1 kunde forsvant nesten. Fargeovergangen på inneværende uke følger stolpens EGEN høyde (ikke
  // grafens), og uttoningen nederst dekker høyst halve stolpen — på alle stolpene i Vekst.
  const lav = await page.evaluate(() => { const a = document.querySelector('#trend .stolpe.gs-aktiv'), alle = [...document.querySelectorAll('#trend .stolpe:not(.null)')];
    return { str: a ? getComputedStyle(a).backgroundSize : null, fade: alle.map(e => getComputedStyle(e).getPropertyValue('--gs-fade-lag')) }; });
  if (stil !== 'enkel') sjekk(`${tag}: fargeovergangen på inneværende uke følger stolpens egen høyde`, lav.str === '100% 100%', lav.str);
  sjekk(`${tag}: uttoningen nederst dekker høyst halve stolpen`, // stolper med aksent-fade (avsluttede i Gradient, alle i Enkel) har bevisst ingen
    (stil === 'enkel' || lav.fade.some(f => f.trim() !== 'none')) && lav.fade.filter(f => f.trim() !== 'none').every(f => /transparent min\(22px, ?50%\)/.test(f)), lav.fade.join(' | '));
  sjekk(`${tag}: «Besøk per uke», 7 stolper U45–U51, tallene = besøk per uke`, m.h === 'Besøk per uke' && m.sub === 'Siste 7 uker.' && JSON.stringify(m.lbl) === JSON.stringify(e7.map(w => 'U' + w.uke))
    && JSON.stringify(m.tall) === JSON.stringify(e7.map(w => String(w.c))), JSON.stringify(m));
  const best = Math.max(...e7.map(w => w.c));
  sjekk(`${tag}: toppen = beste uke (${best}) — den stolpen er full høyde, ingen gull`, m.gh === 120 && m.hoyde[e7.findIndex(w => w.c === best)] === 120 && m.gull === 0 && vk.every(b => !b.rekord), JSON.stringify([m.gh, m.hoyde, m.gull]));
  sjekk(`${tag}: ingen sideveis scroll`, m.side === 0);
  if (stil === 'gradient') await klipp(page, '#vekstStats|#trendWrap', `TESTDATA-uker-ny-${tema}-${bredde}.png`);
  sjekk(`${tag}: ingen pageerror`, errs.length === 0, errs.join(' | ')); await ctx.close();
}
// Kortene og trykk-kortet (7 uker)
{ const { ctx, page, errs } = await aapne({ stats:UKER7 }); await vekst(page);
  const m = await page.evaluate(LES_UKE), ferdige = e7.slice(0, -1), b = ferdige.reduce((x, w) => w.c > x.c ? w : x);
  const snitt = Math.round(ferdige.reduce((a, w) => a + w.c, 0) / ferdige.length);
  sjekk(`uker: kortene «Besøk i snitt per uke» (${snitt}, avsluttede uker) med «Beste uke: uke ${b.uke} med ${b.c}», «Kommer tilbake» (9 av 14 → 64 %), «Besøk totalt»`, JSON.stringify(m.kpi) === '["Besøk i snitt per uke","Kommer tilbake","Besøk totalt"]' && m.v[1] === '64 %'
    && m.v[0] === String(snitt) && m.kpiSub[0] === `Beste uke: uke ${b.uke} med ${b.c}` && m.v[2] === UKER7.completed_all_time.toLocaleString('no-NO').replace(/\s/g, ' '), JSON.stringify(m));
  const kort = async i => { await page.evaluate(i => document.querySelectorAll('#trend .mcol')[i].click(), i); await page.waitForTimeout(100);
    return page.evaluate(() => ({ sel:document.getElementById('trendWrap').classList.contains('sel'), dag:document.getElementById('trendHudDag').textContent, n:document.getElementById('trendHudN').textContent,
      nye:document.getElementById('trendHudNye').textContent, gj:document.getElementById('trendHudGj').textContent, en:document.getElementById('trendHudEndring').textContent })); };
  const w5 = e7[5], w4 = e7[4], k5 = await kort(5), d = w5.c - w4.c;
  const dm = k => { const s = new Date(k + 'T00:00:00Z'), e = new Date(s); e.setUTCDate(e.getUTCDate() + 6); return `${s.getUTCDate()}.${s.getUTCMonth() + 1}–${e.getUTCDate()}.${e.getUTCMonth() + 1}`; };
  const enForv = d === 0 ? `Like mange som uke ${w4.uke}` : `${d > 0 ? '+' : '−'}${Math.abs(d)} besøk fra uke ${w4.uke}`;
  sjekk(`trykk-kortet (uke ${w5.uke}): «uke ${w5.uke} · ${dm(w5.start)}», ${w5.c} kunder, nye/gjengangere, «${enForv}»`, k5.sel && k5.dag === `uke ${w5.uke} · ${dm(w5.start)}` && k5.n === String(w5.c)
    && k5.nye === `${w5.nye} nye` && k5.gj === `${w5.c - w5.nye} gjengangere` && k5.en === enForv, JSON.stringify(k5));
  const k6 = await kort(6); sjekk('trykk-kortet (inneværende uke): «Uka er ikke over ennå»', k6.en === 'Uka er ikke over ennå' && k6.dag.startsWith('uke 51 · 14.12–20.12'), JSON.stringify(k6));
  const k0 = await kort(0); sjekk('trykk-kortet (første uke): ingen endringslinje', k0.n === String(e7[0].c) && k0.en === '', JSON.stringify(k0));
  const ord = await page.evaluate(() => ['#vekstStats', '#vekstTrendH', '#trendSub', '#trendWrap'].map(s => document.querySelector(s).textContent).join(' '));
  sjekk('uker: ordet «klipp» står ingen steder', !/klipp/i.test(ord));
  sjekk('uker (kort): ingen pageerror', errs.length === 0, errs.join(' | ')); await ctx.close(); }
// Maks 8 uker under 720 px (den eldste faller ut), 12 ellers
{ const e12 = forventUker(UKER12);
  for (const [bredde, n] of [[320, 8], [375, 8], [1280, 12]]) { const { ctx, page } = await aapne({ bredde, stats:UKER12 }); await vekst(page); const m = await page.evaluate(LES_UKE);
    sjekk(`uker ${bredde}: ${n} stolper (${e12.length} uker med data), de nyeste — U${e12.at(-n).uke}–U51`, m.lbl.length === n && JSON.stringify(m.lbl) === JSON.stringify(e12.slice(-n).map(w => 'U' + w.uke)) && m.sub === `Siste ${n} uker.` && m.side === 0, JSON.stringify(m.lbl));
    await ctx.close(); } }
// Første uke: bare den aktive stolpen, uten spor
for (const tema of ['dark', 'light']) { const { ctx, page, errs } = await aapne({ tema, stats:FORSTE }); await vekst(page); const m = await page.evaluate(LES_UKE), vk = await page.evaluate(LES, '#trend');
  sjekk(`første uke (${tema}): én aktiv stolpe, ingen spor, «Din første uke.», kortet «Besøk denne uka» + «din første uke»`, vk.length === 1 && vk[0].aktiv && m.spor === 0 && m.sub === 'Din første uke.'
    && JSON.stringify(m.kpi) === '["Besøk denne uka","Besøk totalt"]' && m.v[0] === String(forventUker(FORSTE)[0].c) && m.kpiSub[0] === 'din første uke' && m.linje === null, JSON.stringify([m, vk.map(b => b.kl)]));
  await klipp(page, '#vekstStats|#trendWrap', `TESTDATA-uker-forste-${tema}-375.png`);
  sjekk(`første uke (${tema}): ingen pageerror`, errs.length === 0, errs.join(' | ')); await ctx.close(); }
// Ingen data: tom aktiv stolpe + én linje, ingen kort
for (const bredde of [320, 375]) { const { ctx, page, errs } = await aapne({ bredde, stats:STATS_TOM }); await vekst(page); const m = await page.evaluate(LES_UKE);
  sjekk(`ingen data ${bredde}: «Besøk per uke» med en tom aktiv stolpe og «Her kommer kundene dine, uke for uke.», ingen kort`, m.h === 'Besøk per uke' && m.tomStolpe === 1 && m.hoyde.length === 0
    && m.linje === 'Her kommer kundene dine, uke for uke.' && !m.kpiVis && m.lbl.length === 1 && m.side === 0, JSON.stringify(m));
  const t = await page.evaluate(() => { document.querySelector('#trend .mcol').click(); return document.getElementById('trendWrap').classList.contains('sel'); });
  sjekk(`ingen data ${bredde}: den tomme stolpen åpner ikke trykk-kortet`, !t);
  if (bredde === 375) await klipp(page, '#vekstTrendH|#vekstTomLinje', `TESTDATA-uker-tom-dark-375.png`);
  sjekk(`ingen data ${bredde}: ingen pageerror`, errs.length === 0, errs.join(' | ')); await ctx.close(); }
// Byttet: én hel måned (nov) → fortsatt uker; to hele måneder (okt + nov) → «Besøk per måned» med gull på beste avsluttede måned
{ const { ctx, page } = await aapne({ stats:UKER12 }); await vekst(page);
  sjekk('byttet: data fra oktober (én hel måned, november) → fortsatt uker', (await page.evaluate(LES_UKE)).h === 'Besøk per uke'); await ctx.close(); }
for (const tema of ['dark', 'light']) { const { ctx, page, errs } = await aapne({ tema, stats:BYTTE }); await vekst(page); const m = await page.evaluate(LES_UKE), vk = await page.evaluate(LES, '#trend');
  const avs = BYTTE.months.filter(x => x.ym !== '2026-12'), rek = avs.reduce((a, x) => x.klipp > a.klipp ? x : a), snittM = Math.round(avs.reduce((a, x) => a + x.klipp, 0) / avs.length);
  sjekk(`byttet (${tema}): data fra september (to hele måneder) → «Besøk per måned» som starter i september (sep–des, ingen måneder før start), gull på beste avsluttede måned (${rek.ym}, ${rek.klipp}), «Besøk i snitt per måned» ${snittM} (sep–nov, ikke desember), «Kommer tilbake»`,
    m.h === 'Besøk per måned' && m.sub === 'Siste 4 måneder.' && m.lbl.join() === 'sep,okt,nov,des' && m.linje === null && JSON.stringify(m.kpi) === '["Besøk i snitt per måned","Kommer tilbake","Besøk totalt"]' && m.v[0] === String(snittM)
    && vk.filter(b => b.rekord).length === 1 && vk.find(b => b.rekord).tall === String(rek.klipp), JSON.stringify([m.h, m.lbl, m.kpi, vk.map(b => [b.tall, b.rekord])]));
  await klipp(page, '#vekstStats|#trendWrap', `TESTDATA-uker-byttet-${tema}-375.png`);
  sjekk(`byttet (${tema}): ingen pageerror`, errs.length === 0, errs.join(' | ')); await ctx.close(); }

// ── 3) Konto → Grafstil ──
for (const bredde of [320, 375]) for (const tema of ['dark', 'light']) {
  const { ctx, page, errs, put } = await aapne({ bredde, tema }); await page.evaluate(() => switchPanel('abonnement')); await page.waitForSelector('#grafstilRad:not([hidden])');
  const m = await page.evaluate(() => { const f = [...document.querySelectorAll('#grafstilValg .sms-flis')], r = f.map(x => x.getBoundingClientRect());
    return { n:f.length, rad:new Set(r.map(x => Math.round(x.top))).size, side:document.documentElement.scrollWidth - innerWidth, navn:f.map(x => x.textContent.trim()), valgt:f.map(x => x.getAttribute('aria-checked')),
      mini:f.map(x => x.querySelectorAll('.gs-mini i').length), gull:document.querySelectorAll('#grafstilRad .rekord,#grafstilRad [class*="gull"]').length, under:document.querySelector('#grafstilRad .kt-under').textContent }; });
  const tag = `Konto ${bredde} ${tema === 'light' ? 'lys' : 'mørk'}`;
  sjekk(`${tag}: tre fliser på én rad, ingen sideveis scroll, tre stolper hver, ingen gull`, m.n === 3 && m.rad === 1 && m.side === 0 && m.mini.every(n => n === 3) && m.gull === 0 && m.navn.join() === 'Gradient,Kontur,Enkel' && m.under === 'Gjelder stolpene i Oversikt og Vekst.', JSON.stringify(m));
  await page.click('#grafstilValg [data-stil="kontur"]'); await page.waitForTimeout(300);
  const etter = await page.evaluate(() => ({ attr:document.documentElement.getAttribute('data-grafstil'), valgt:[...document.querySelectorAll('#grafstilValg .sms-flis')].map(x => x.getAttribute('aria-checked')) }));
  sjekk(`${tag}: Kontur valgt → gjelder med en gang, PUT /settings {grafstil:"kontur"}`, etter.attr === 'kontur' && etter.valgt.join() === 'false,true,false' && put.length === 1 && JSON.stringify(put[0]) === '{"grafstil":"kontur"}', JSON.stringify([etter, put]));
  await page.focus('#grafstilValg [data-stil="kontur"]'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300);
  sjekk(`${tag}: piltast → Enkel, lagret`, await page.evaluate(() => document.documentElement.getAttribute('data-grafstil')) === 'enkel' && put.length === 2 && put[1].grafstil === 'enkel', JSON.stringify(put));
  await page.evaluate(() => switchPanel('oversikt')); await page.waitForTimeout(200);
  const ov = await page.evaluate(LES, '#chartBars');
  sjekk(`${tag}: Oversikt følger valget uten ny tegning (Enkel)`, ov.filter(b => !b.null).every(b => AKSENT_FADE.test(b.bilde)), JSON.stringify(ov.map(b => b.bilde.slice(0, 40))));
  sjekk(`${tag}: ingen pageerror`, errs.length === 0, errs.join(' | ')); await ctx.close();
}
{ const { ctx, page, put } = await aapne({ putFeil:true }); await page.evaluate(() => switchPanel('abonnement')); await page.waitForSelector('#grafstilRad:not([hidden])');
  await page.click('#grafstilValg [data-stil="kontur"]'); await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({ attr:document.documentElement.getAttribute('data-grafstil'), feil:document.getElementById('grafstilFeil'), valgt:document.querySelector('#grafstilValg [aria-checked="true"]').getAttribute('data-stil') }));
  const feil = await page.evaluate(() => { const f = document.getElementById('grafstilFeil'); return { vis:!f.hidden, tekst:f.textContent }; });
  sjekk('Konto: lagring feiler → tilbake til Gradient + «Klarte ikke å lagre grafstilen. Prøv igjen.»', put.length === 1 && r.attr === 'gradient' && r.valgt === 'gradient' && feil.vis && feil.tekst === 'Klarte ikke å lagre grafstilen. Prøv igjen.', JSON.stringify([r.attr, r.valgt, feil]));
  await ctx.close(); }
{ const { ctx, page, put } = await aapne({ grafstil:null }); await page.evaluate(() => switchPanel('abonnement')); await page.waitForTimeout(300);
  const r = await page.evaluate(() => ({ skjult:document.getElementById('grafstilRad').hidden, attr:document.documentElement.getAttribute('data-grafstil') }));
  sjekk('eldre backend (ingen grafstil i /profile): Konto-raden skjult, Gradient, ingen PUT', r.skjult && r.attr === 'gradient' && put.length === 0, JSON.stringify([r, put])); await ctx.close(); }
{ const { ctx, page } = await aapne({ grafstil:'kontur', profilForsink:800 });
  sjekk('første tegning venter på /profile: Oversikt tegnes rett i Kontur (ingen Gradient-blink)', await page.evaluate(() => document.documentElement.getAttribute('data-grafstil')) === 'kontur'); await ctx.close(); }

// ── 4) gløden og glansen ──
{ const { ctx, page, errs } = await aapne({ bevegelse:true }); await page.evaluate(() => document.getElementById('chartBars').scrollIntoView({ block:'center' }));
  // Vent på utfallet (stolpene har vokst ferdig og gløden er tonet inn og går), ikke en fast tid — maks 20 s (18.12.2026).
  await page.waitForFunction(() => { const f = document.querySelector('#chartBars .gs-aktiv .gs-flyt'), i = f && f.querySelector('i'); return f && f.classList.contains('vis') && i.getAnimations().some(a => a.playState === 'running'); }, null, { timeout:20000 }).catch(() => {});
  const kf = await page.evaluate(() => { const ut = {}; for (const sh of document.styleSheets) { let rr; try { rr = sh.cssRules; } catch (e) { continue; } for (const x of rr) if (x.type === 7 && /^gs/.test(x.name)) ut[x.name] = [...new Set([...x.cssRules].flatMap(k => [...k.style]))].join(','); } return ut; });
  sjekk(`gløden: keyframes bare transform/opacity (${Object.keys(kf).join(', ')})`, Object.keys(kf).length === 4 && Object.values(kf).every(v => v.split(',').every(p => p === 'transform' || p === 'opacity')), JSON.stringify(kf));
  const g = await page.evaluate(() => { const i = document.querySelector('#chartBars .gs-aktiv .gs-flyt i'); return { vis:document.querySelector('#chartBars .gs-aktiv .gs-flyt').classList.contains('vis'), anim:getComputedStyle(i).animationName, kjorer:i.getAnimations().map(a => a.playState) }; });
  sjekk('gløden (Gradient): flyt på dagens stolpe, kjører', g.vis && g.anim === 'gsFlyt' && g.kjorer.join() === 'running', JSON.stringify(g));
  await page.evaluate(() => document.documentElement.setAttribute('data-grafstil', 'kontur')); await page.waitForTimeout(100);
  const k = await page.evaluate(() => { const s = document.querySelector('#chartBars .gs-aktiv .gs-straale'); return { vis:getComputedStyle(s).display !== 'none', flyt:getComputedStyle(document.querySelector('#chartBars .gs-aktiv .gs-flyt')).display, anim:[...s.querySelectorAll('i')].map(i => getComputedStyle(i).animationName) }; });
  sjekk('gløden (Kontur): stråle langs bunnkanten (refleks i hjørnene), ikke flyt', k.vis && k.flyt === 'none' && k.anim.join() === 'gsKsB,gsKsV,gsKsH', JSON.stringify(k));
  await page.evaluate(() => document.documentElement.setAttribute('data-grafstil', 'gradient'));
  await vekst(page); await page.evaluate(() => document.getElementById('trend').scrollIntoView({ block:'center' }));
  await page.waitForFunction(() => _glans.starter >= 1 && _glans.planlagt === 1, null, { timeout:20000 }).catch(() => {});   // gullet har vokst ferdig → første glans
  const s0 = await page.evaluate(() => ({ ..._glans, el:!!_glans.el, timer:!!_glans.timer, anim:!!_glans.anim }));
  sjekk('glans: første glans rett etter at gullet har vokst ferdig, én timer', s0.starter >= 1 && s0.planlagt === 1, JSON.stringify(s0));
  const maks = [];
  for (let n = 0; n < 8; n++) { await page.evaluate(() => switchPanel('oversikt')); await page.click('#segs [data-p="2uker"]'); await page.click('#segs [data-p="uke"]');
    await page.evaluate(() => switchPanel('vekst')); await page.waitForTimeout(n % 3 === 0 ? 1500 : 200); maks.push(await page.evaluate(() => _glans.planlagt)); }
  const kjor = await page.evaluate(() => document.getAnimations().filter(a => a.id === 'gsGlans' && a.playState === 'running').length);
  sjekk(`glans: 8 runder med fane- og periodebytte — aldri mer enn én timer (${maks.join(',')}) og én glans`, Math.max(...maks) <= 1 && kjor <= 1, JSON.stringify([maks, kjor]));
  await page.waitForFunction(() => _glans.planlagt === 1, null, { timeout:20000 }).catch(() => {});   // gullet har vokst ferdig etter siste fanebytte → kjeden går
  sjekk('glans: kjeden går etter siste fanebytte (én timer)', await page.evaluate(() => _glans.planlagt) === 1);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable:true, get:() => true }); document.dispatchEvent(new Event('visibilitychange')); });
  sjekk('glans: fanen skjult → ingen timer', await page.evaluate(() => _glans.planlagt) === 0);
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  sjekk('glans: fanen synlig igjen → én timer', await page.evaluate(() => _glans.planlagt) === 1);
  sjekk('gløden: ingen pageerror', errs.length === 0, errs.join(' | ')); await ctx.close(); }
{ const { ctx, page } = await aapne({}); await vekst(page); await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({ glod:[...document.querySelectorAll('.gs-glod')].every(g => getComputedStyle(g).display === 'none'), starter:_glans.starter, planlagt:_glans.planlagt }));
  sjekk('reduced motion: ingen glød, ingen glans, ingen timer', r.glod && r.starter === 0 && r.planlagt === 0, JSON.stringify(r)); await ctx.close(); }

sjekk('ingen request forbi mocken', forbi === 0, forbi);
await browser.close(); server.close();
const feil = sjekker.filter(s => !s.ok);
for (const s of sjekker) if (!s.ok) console.log('✗', s.navn, '—', s.detalj);
console.log(`\n${sjekker.length - feil.length}/${sjekker.length} sjekker grønne. Skjermbilder (TESTDATA): ${OUT}`);
process.exit(feil.length ? 1 : 0);

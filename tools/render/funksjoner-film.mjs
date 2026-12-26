// tools/render/funksjoner-film.mjs — filmen på funksjoner.html («Følg én time», ny 24.12.2026).
//
// Siden er ett lerret som står fast mens scrollen styrer alt (site/no/funksjoner-film/film.js). Kravene her er at den VIRKER;
// hvordan den ser ut, er fritt å endre. Exit 1 ved avvik. Chromium og WebKit, 320 × 568, 375 × 812, 768 × 1024 og 1280 × 800:
//   1. Samme scrollposisjon gir samme bilde, uansett vei dit: sakte ned, rett hopp, tilbake nedenfra og reload midt i scenen.
//   2. Ingen vannrett overflyt noe sted, ingen JS-feil, ingen manglende filer, ingen kall ut bortsett fra menyens sesjonssjekk.
//   3. Hver scene har overskriften sin synlig, innenfor skjermen og ikke under menyen. Aldri to overskrifter oppå hverandre.
//   4. «Kom i gang gratis» kan trykkes på slutten og går til kom-i-gang.html. Får knappen fokus fra tastaturet, går siden dit.
//   5. Redusert bevegelse, uten JS, svært lav skjerm og når film.js ikke lastes: vanlige seksjoner, all tekst synlig.
//   6. Å snu telefonen midt i filmen holder deg i samme scene.
//   7. Siden er høyst 5 % lengre enn 25.12.2026 (Henrik), og footeren kommer 80 px etter siste linje.
//   8. Stolpene: den besøkende kan bytte periode og trykke på en dag. Tallene er summen av dagene, pilen gir seg, scrollen er aldri
//      låst, og storyen vokser ut av den ledige dagen i alle tre periodene. Virker også uten film.
//   9. Gløden har ikke fargetrinn (ringer) og er ikke kuttet med en rett kant.
//  10. Scrollingen (Henrik 25.12.2026): hver scene kan leses i minst 225 px, ingen stopp i filmen er uten lesbar overskrift, et sveip på
//      300 px kan aldri hoppe over en scene, og stopper siden midt i en overgang, legger filmen seg til ro i nærmeste scene.
//  11. En bevegelse som har startet på slutten (stemplene, turen til knappen, «Start gratis», kortene), blir alltid ferdig uansett hvor siden
//      stopper. Stempelet blir aldri liggende over tekst, og tallet er antall stempler som har landet (Henrik 25.12.2026).
//  12. Vervingen (Henrik 25.12.2026): meldingen, billetten til Emil, billetten til Jonas og valget kommer i den rekkefølgen av seg selv, valget er
//      innom «Kun ny kunde» (da har Jonas ingen rabatt) og hviler på «Begge». Fra rebooking til lojalitet ligger ingenting over en overskrift.
//  13. Starten følger fingeren (Henrik 25.12.2026): bevegelse fra første piksel, jevnt hele veien, uten etterslep på mobil og uten etterspill.
// Statisk: tekstene i filmen er produktets egne (SMS-malene i backend, varselet, delingsteksten i dashbordet), tallene i stolpene
// stemmer med hverandre, og siden sier ikke det den ikke skal.
// Ankeret #fa-kunder-tilbake: funksjoner-anker.mjs.   node tools/render/funksjoner-film.mjs [--motor chromium|webkit]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, webkit } from 'playwright'; import sharp from 'sharp';
import { cdnFraDisk, erCdn } from './fixtures/cdn-disk.mjs';

const REPO = path.resolve(import.meta.dirname, '../..'), SITE = path.join(REPO, 'site'), OUT = path.join(REPO, '.render-ut/funksjoner-film'); fs.mkdirSync(OUT, { recursive: true });
const les = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const html = les(path.join(SITE, 'no/funksjoner.html')), js = les(path.join(SITE, 'no/funksjoner-film/film.js')), css = les(path.join(SITE, 'no/funksjoner-film/film.css'));
const sjekker = [], sjekk = (navn, ok, d = '') => sjekker.push({ navn, ok: !!ok, d: typeof d === 'string' ? d : JSON.stringify(d) });
const SLUTT = +js.match(/SLUTT = ([\d.]+)/)[1], LENGDE = { 320: 5731, 375: 5750, 1280: 11133 };   // hele siden før starten fulgte fingeren, 25.12.2026. 1280: det rolige tempoet på PC, 26.12.2026
// Tempoet (Henrik 26.12.2026): px scroll for filmen, og for dagtellingen i rebooking. Mobil er som før. På PC (mus) er alle scenene 1,8 ganger så lange, og
// tellingen har 28 px per dag, altså 3–4 dager per musehakk (100 px).
const FILM = { 320: 3791, 375: 3848, 1280: 9028 }, PC_ROLIG = 1.8, DAG_PX = 28;
const HVILE = [['hero', 0], ['side', .62], ['varsel', 1.36], ['kal', 2.0], ['tall', 2.82], ['story', 3.28], ['sms', 3.70], ['reb', 4.20], ['linje', 4.64], ['verv', 5.19], ['lojal', 5.67], ['plan', 'plan']];

// ── Statisk ──
{ const synlig = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  sjekk('ingen «gratisversjon», «booker selv», tankestreker eller andre ord siden ikke skal ha', !/gratisversjon|booker selv|selvbooking| [–—] /i.test(synlig.replace(/Funksjoner – BarberHQ/g, '')), (synlig.match(/.{20}(gratisversjon|booker selv|selvbooking| [–—] ).{20}/i) || [''])[0]);
  sjekk('bare Inter, ingen bibliotek utenfra', !/family=(?!Inter)/.test(html) && !/<script[^>]+src="http/.test(html) && !/gsap|lenis/i.test(html + js));
  sjekk('ingen scroll-behavior:smooth', !/scroll-behavior\s*:\s*smooth/.test(html + css));
  const alle = [...js.match(/var DAGER = \[([\s\S]*?)\];/)[1].matchAll(/\[(\d+), (\d+), (\d+)\]/g)].map(m => [+m[1], +m[2], +m[3]]), PER = eval('(' + js.match(/PER = (\{[^}]+\})/)[1] + ')'), tall = alle.slice(PER['2uker']), dag = [...js.match(/var DAG = \[([\s\S]*?)\];/)[1].matchAll(/\[(\d+), (\d+), '([^']+)', '([^']+)'/g)];
  const pris = { Skinfade: 350, Saksklipp: 399, BarneKlipp: 300, 'Skinfade + Skjegg': 500 }, sum = i => tall.reduce((a, d) => a + d[i], 0), dagKr = dag.reduce((a, d) => a + pris[d[4]], 0);
  sjekk('stolpene: summen er tallene som står i teksten', html.includes(`id="tKunder">${sum(0)}<`) && html.includes(`id="tKr">${String(sum(1)).replace(/\B(?=(\d{3})+$)/g, ' ')}<`), { kunder: sum(0), kr: sum(1) });
  sjekk('stolpene: siste dag er dagen i kalenderen (antall og kroner)', tall.at(-1)[0] === dag.length && tall.at(-1)[1] === dagKr, { stolpe: tall.at(-1), kalender: [dag.length, dagKr] });
  const priser = [300, 350, 399, 500], gaar = (n, kr) => n === 0 ? kr === 0 : priser.some(p => kr >= p && gaar(n - 1, kr - p));   // er beløpet mulig med så mange klipp?
  sjekk('stolpene: 29 dager, søndager og 1. januar er stengt, og hver dag går opp (kunder × priser, nye ≤ kunder)', alle.length === 29 && alle.every((d, i) => ((i % 7 === 2 || !i) ? !d[0] && !d[1] : d[0] > 0) && d[2] <= d[0] && gaar(d[0], d[1])), alle.filter((d, i) => !gaar(d[0], d[1])));
  sjekk('stolpene: periodene er uke, to uker og måneden så langt, som i dashbordet', PER.uke === 22 && PER['2uker'] === 15 && PER.maaned === 0 && ['Siste uke', 'Siste 2 uker', 'Denne måneden', 'Denne mnd'].every(s => synlig.includes(s) && les(path.join(SITE, 'no/dashboard.html')).includes(s)), PER);
  // Dagene i hver periode er dem dashbordet selv regner ut når i dag er fredag 29. januar 2027
  { const d = les(path.join(SITE, 'no/dashboard.html')), kode = d.slice(d.indexOf('function sliceDaily('), d.indexOf('// Måneds-variant av sliceDaily')), naa = Date.parse('2027-01-29T12:00:00Z');
    const Dato = class extends Date { constructor(...a) { if (a.length) super(...a); else super(naa); } }, slice = new Function('Date', 'DAYS', kode + '; return sliceDaily;')(Dato, ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag']);
    const o = Object.keys(PER).map(p => { const x = slice([], p); return { p, dashbord: x.length, her: alle.length - PER[p], fra: x[0].dlabel.slice(4), til: x.at(-1).dlabel.slice(4), start: String(PER[p] + 1).padStart(2, '0') + '.01' }; });
    sjekk('stolpene: like mange dager som Oversikt i dashbordet viser (7, 14 og måneden så langt)', o.length === 3 && o.every(x => x.dashbord === x.her && x.fra === x.start && x.til === '29.01') && o.find(x => x.p === '2uker').her === 14, o); }
  sjekk('avslutningen: to kort, sju og seks funksjoner med ikon', (html.match(/class="pk pk-[gv]"/g) || []).length === 2 && (html.match(/<li><i class="ik"><svg/g) || []).length === 13 && !/KORT-->/.test(html));
  sjekk('kalenderen: ingen timer oppå hverandre', dag.every((d, i) => !i || +d[1] >= +dag[i - 1][2]));
  const dash = les(path.join(SITE, 'no/dashboard.html')); sjekk('verving: teksten kunden deler er dashbordets', dash.split("'Bruk denne lenken og få '+p+' % rabatt hos '+shop+': '+lenke").length === 3 && html.includes('Bruk denne lenken og få 15&nbsp;% rabatt hos Grand Barber: '));
  sjekk('verving: valgene heter det samme som i dashbordet', dash.includes('data-r="begge" aria-selected="true">Begge<') && dash.includes('data-r="ny" aria-selected="false">Kun ny kunde<') && /class="v-begge">Begge</.test(html) && /class="v-ny">Kun ny kunde</.test(html));
  sjekk('prosent skrives med mellomrom', !/\d%/.test(synlig) && !/'%/.test(dash.slice(dash.indexOf('var VERV_TEKST={'), dash.indexOf('var VERV_VIDERE={') + 700)), (synlig.match(/.{15}\d%/) || [''])[0]);
  // Backend: ved siden av repoet, eller ved siden av hovedrepoet når vakta kjører fra et arbeidstre
  const be = [path.resolve(REPO, '../barberhq-backend/barberhq-backend/src/lib')].find(p => fs.existsSync(p));
  if (!be) sjekk('backend-repoet finnes (tekstene sjekkes mot malene)', false, 'fant ikke ../barberhq-backend');
  else { sjekk('påminnelsen er SMS-malen i backend', les(path.join(be, 'smsMaler.js')).includes('Minner om timen din hos ${shop} ${naar} kl ${tid}.') && html.includes('Hei Jonas! Minner om timen din hos Grand Barber i morgen kl 15:00.') && js.includes('Minner om timen din hos Grand Barber i morgen kl 15:00.'));
    sjekk('rebookingen er SMS-malen i backend', les(path.join(be, 'smsRunner.js')).includes('Klar for ny time hos ${shop}? ${bookUrl}') && html.includes('Hei Jonas! Klar for ny time hos Grand Barber? ') && js.includes('Klar for ny time hos Grand Barber? '));
    sjekk('varselet er push-varselet i backend', les(path.join(be, 'pushVarsel.js')).includes("ny: 'Ny booking'") && html.includes('Jonas, fredag 15:00, Skinfade') && js.includes('Jonas, fredag 15:00, Skinfade')); } }

// ── I nettleseren ──
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(SITE, u), (e, b) => { if (e) { r.writeHead(404); return r.end('404'); } r.writeHead(200, { 'Content-Type': MIME[path.extname(u)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); });
await new Promise(r => server.listen(0, r)); const SIDE = `http://localhost:${server.address().port}/no/funksjoner.html`;
async function ny(b, w, h, opt = {}, utenFilm = false) {
  const mobil = w < 900, ctx = await b.newContext({ viewport: { width: w, height: h }, ...(mobil ? { isMobile: true, hasTouch: true } : {}), ...opt }), page = await ctx.newPage(), feil = [];
  page.on('pageerror', e => feil.push(e.message)); page.on('response', r => { if (r.status() === 404) feil.push('404 ' + r.url()); });
  await page.route('**/*', r => { const u = new URL(r.request().url()); if (utenFilm && u.pathname.endsWith('/film.js')) return r.abort();
    if (erCdn(u.hostname)) return cdnFraDisk(r); if (/\/api\/dashboard\/session$/.test(u.pathname)) return r.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
    if (u.hostname === 'localhost') return r.continue(); feil.push('ut: ' + r.request().method() + ' ' + u.href); return r.abort(); });
  return { ctx, page, feil };
}
const klar = async page => { await page.waitForLoadState('load'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(350); };
// Ferdig når filmen selv sier at utjevningen har nådd scrollposisjonen, og det er tegnet
const stille = page => page.evaluate(() => new Promise(ok => { let y = -1, n = 0; const f = () => { if (scrollY === y && window.bhqFilm.framme()) n++; else n = 0; y = scrollY; n > 5 ? ok() : requestAnimationFrame(f); }; f(); }));
// t er filmtid. 'plan' er avslutningen, som ligger i vanlig flyt etter lerretet; 'knapp' er der timen har landet på «Kom i gang gratis».
const til = (page, t) => page.evaluate(t => { if (t === 'plan') { const s = document.querySelector('#slutten .tx'); let y = 0; for (let e = s; e; e = e.offsetParent) y += e.offsetTop; return scrollTo(0, y - 90); } scrollTo(0, bhqFilm.y(t === 'knapp' ? bhqFilm.dokk() + .05 : t)); }, t);
// Hva kan leses når siden står stille på y, for hele filmen. Lesbar: alle linjene står i ro i masken, avsnittene er helt framme, alt er på skjermen.
async function scrollingen(page, M, pc) {
  const r = await page.evaluate(() => { const STEG = 10, slutt = bhqFilm.y(5.74), px = {}, tom = [], strek = {}, inne = e => { const q = e.getBoundingClientRect(); return q.top >= 60 && q.bottom <= innerHeight + 1; };
    const sc = [...document.querySelectorAll('#lerret [data-sc]')].map(s => ({ n: s.dataset.sc, l: [...s.querySelectorAll('.tx .l')], p: [...s.querySelectorAll('.tx p')] })).filter(s => s.l.length);
    for (let y = 0; y <= slutt; y += STEG) { bhqFilm.vis(bhqFilm.ved(y)); let noe = false; for (const s of sc) { const ro = s.l.every(e => inne(e) && Math.abs(new DOMMatrix(getComputedStyle(e.firstElementChild).transform).m42) < 1); if (ro) noe = true; if (ro && s.p.every(e => inne(e) && +getComputedStyle(e).opacity > .97)) { px[s.n] = (px[s.n] || 0) + STEG; (strek[s.n] = strek[s.n] || [y, y])[1] = y; } } if (!noe) tom.push(y); }
    bhqFilm.vis(bhqFilm.ved(scrollY)); const kort = sc.map(s => [s.n, px[s.n] || 0]); return { kort, tom, sprang: sc.slice(1).map((s, i) => { const a = strek[sc[i].n], b = strek[s.n], c = strek[sc[i + 2] && sc[i + 2].n]; return [s.n, a && b ? (c ? c[0] : slutt) - a[1] : 0]; }) }; });
  const minst = pc ? 225 * PC_ROLIG : 225; sjekk(M + `: alle elleve scenene kan leses i minst ${minst} px`, r.kort.length === 11 && r.kort.every(k => k[1] >= minst), r.kort);
  sjekk(M + ': ingen stopp i filmen er uten lesbar overskrift', !r.tom.length, r.tom);
  sjekk(M + ': et sveip på 300 px kan ikke hoppe over en scene', r.sprang.every(k => k[1] > 300), r.sprang);   // avstanden fra scenen før slutter til scenen etter begynner
  const midt = await page.evaluate(() => { const ut = []; for (const t of [...(innerWidth >= 900 ? [1.09, 1.6] : []), 2.3, 3.05, matchMedia('(pointer:coarse)').matches || innerWidth < 900 ? 3.98 : 4.05, 4.87]) ut.push([t, bhqFilm.y(t)]); return ut; }), feil = [];   // PC: 3,98 er midt i dagtellingen, som er et hvilepunkt
  for (const [t, y] of midt) { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(60); await stille(page); const v = await page.evaluate(() => [bhqFilm.t(), bhqFilm.ved(scrollY)]); if (Math.abs(v[0] - v[1]) > .001 || Math.abs(v[0] - t) < .05) feil.push([t, ...v]); }
  sjekk(M + ': stopp midt i en overgang legger seg til ro i nærmeste scene', !feil.length, feil); await page.evaluate(() => scrollTo(0, 0)); await stille(page);
}
// Dagtellingen i rebooking på PC: hver dag har like mange px begge veier, ingen dag hoppes over, og 35 kommer sammen med SMS-en
async function tellingen(page, M) {
  const r = await page.evaluate(() => { const st = document.getElementById('storttall'), sms = document.querySelector('.fl-sms2'), tall = () => parseInt(st.firstChild.textContent) * (/før/.test(st.lastChild.textContent) ? -1 : 1), harSms = () => { const c = getComputedStyle(sms); return c.visibility !== 'hidden' && +c.opacity > .95; };
    const gaa = ys => { const px = {}, rekke = [], uten = [], for35 = []; let med = 0; for (const y of ys) { bhqFilm.vis(bhqFilm.ved(y)); const n = tall(); px[n] = (px[n] || 0) + 1; if (rekke.at(-1) !== n) rekke.push(n); if (n === 35 && !harSms()) uten.push(y); if (n < 35 && harSms()) for35.push(y); if (n === 35 && harSms()) med++; } return { px, rekke, uten, for35, med }; };
    const fra = Math.ceil(bhqFilm.y(3.80)), til = Math.floor(bhqFilm.y(4.27)), ys = []; for (let y = fra; y <= til; y++) ys.push(y); const ned = gaa(ys), opp = gaa([...ys].reverse()); bhqFilm.vis(bhqFilm.ved(scrollY));
    const a = bhqFilm.y(3.861), hakk = []; for (let y = a + 14; y + 100 < bhqFilm.y(4.02); y += 100) { bhqFilm.vis(bhqFilm.ved(y)); const f = tall(); bhqFilm.vis(bhqFilm.ved(y + 100)); hakk.push(tall() - f); } return { ned, opp, hakk }; });
  const alle = Array.from({ length: 37 }, (_, i) => i - 1), dager = Object.entries(r.ned.px).filter(([n]) => +n >= 0 && +n < 35);
  sjekk(M + ': dagtellingen viser hver dag fra «1 dag før» til 35, begge veier', String(r.ned.rekke) === String(alle) && String(r.opp.rekke) === String([...alle].reverse()), [r.ned.rekke, r.opp.rekke]);
  sjekk(M + `: hver dag har ${DAG_PX} px scroll`, dager.length === 35 && dager.every(([, p]) => Math.abs(p - DAG_PX) <= 1), dager);
  sjekk(M + ': ett musehakk er 3–4 dager', r.hakk.length >= 9 && r.hakk.every(n => n === 3 || n === 4), r.hakk);
  sjekk(M + ': SMS-en kommer på 35, aldri før og aldri senere', !r.ned.uten.length && !r.ned.for35.length && !r.opp.uten.length && !r.opp.for35.length, [r.ned.uten.slice(0, 4), r.ned.for35.slice(0, 4)]);
  sjekk(M + ': SMS-en står i minst 400 px', r.ned.med >= 400, r.ned.med + ' px');
  // ekte scroll, ett hakk om gangen: tallet på skjermen er det samme som scrollposisjonen gir, også når siden står stille midt i tellingen
  const feil = []; for (const k of [2, 5, 8, 5, 2]) { const v = await page.evaluate(k => { const y = bhqFilm.y(3.861) + 14 + k * 100; scrollTo(0, y); return Math.round((14 + k * 100) / 28 - 1.5); }, k); await page.waitForTimeout(60); await stille(page); const n = await page.evaluate(() => parseInt(document.getElementById('storttall').firstChild.textContent)); if (Math.abs(n - v) > 1) feil.push([k, v, n]); }
  sjekk(M + ': tallet står på dagen man stopper på', !feil.length, feil); await page.evaluate(() => scrollTo(0, 0)); await stille(page);
}
// Starten følger fingeren (Henrik 25.12.2026): bildet beveger seg fra første piksel og jevnt hele veien, og det står der scrollen står, uten etterspill.
// Bevegelsen er hvor mange px det raskeste på skjermen (kort, skille, timen, klokka, kalenderen) flytter seg per 10 px scroll.
async function starten(page, M, mobil) {
  const r = await page.evaluate(async mobil => { const slutt = Math.floor(bhqFilm.y(mobil ? 2.12 : .97) / 10) * 10, el = [...document.querySelectorAll('.sider .ark,.sveip i,#timen,.ur,#kal')], T = y => { let a = 0, c = 2.13; for (let i = 0; i < 40; i++) { const q = (a + c) / 2; bhqFilm.y(q) < y ? a = q : c = q; } return y ? a : 0; };
    const les = () => el.map(e => { let v = 1; for (let q = e; q && q.id !== 'lerret'; q = q.parentElement) { const s = getComputedStyle(q); if (s.visibility === 'hidden') return null; v *= +s.opacity; } if (v < .06) return null; const q = e.getBoundingClientRect(); return q.bottom < 0 || q.top > innerHeight ? null : [q.left, q.top, q.right, q.bottom]; });
    const m = []; let f = null; for (let y = 0; y <= slutt; y += 10) { bhqFilm.vis(T(y)); const n = les(); if (f) m.push(Math.max(0, ...n.map((r, i) => { if (!r || !f[i]) return 0; const d = r.map((v, k) => Math.abs(v - f[i][k])); return Math.max((d[0] + d[2]) / 2, (d[1] + d[3]) / 2); }))); f = n; }
    const snitt = m.reduce((a, c) => a + c, 0) / m.length, vindu = m.slice(4).map((_, i) => [i * 10, m.slice(i, i + 5).reduce((a, c) => a + c, 0) / 5 / snitt]), hopp = []; for (let y = 0; y <= slutt; y += 10) if (Math.abs(bhqFilm.y(bhqFilm.ved(y)) - y) > .5) hopp.push(y);
    const sakk = []; for (let y = 7; y < slutt; y += 23) { scrollTo(0, y); await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); const d = Math.abs(bhqFilm.y(bhqFilm.t()) - scrollY); if (d > .5) sakk.push([y, Math.round(d)]); } scrollTo(0, 0);
    return { start: m[0], stille: vindu.filter(v => v[1] < .05), raske: vindu.filter(v => v[1] > 2), hopp, sakk }; }, mobil);
  sjekk(M + ': kortene beveger seg fra første piksel', r.start > 3, r.start); sjekk(M + ': starten: ingen 50 px uten bevegelse, og ingen med mer enn dobbelt så mye som snittet', !r.stille.length && !r.raske.length, r);
  sjekk(M + ': starten: filmen står der scrollen står, uten etterspill', !r.hopp.length, r.hopp.slice(0, 8)); if (mobil) sjekk(M + ': starten: ikke noe etterslep mens siden ruller', !r.sakk.length, r.sakk.slice(0, 8)); await stille(page);
}
// Stopp tett i tett fra første stempel til knappen, med ekte scroll
async function fullforer(page, M) {
  const [fra, til2] = await page.evaluate(() => [bhqFilm.y(5.46), bhqFilm.y(bhqFilm.dokk() + .12)]), feil = [], N = 24; let landet = false;
  for (let i = 0; i <= N; i++) { await page.evaluate(y => scrollTo(0, y), Math.round(fra + (til2 - fra) * i / N)); await page.waitForTimeout(60); await stille(page);
    const r = await page.evaluate(() => { const o = e => +getComputedStyle(e).opacity, $$ = s => [...document.querySelectorAll(s)], ut = [], halv = (e, n) => { const c = getComputedStyle(e), v = +c.opacity, m = c.transform === 'none' ? null : new DOMMatrix(c.transform); if (v > .02 && v < .98) ut.push(n + ' synlighet ' + v); else if (v >= .98 && m && (Math.abs(m.m11 - 1) > .004 || Math.abs(m.m42) > .6)) ut.push(n + ' flyttet'); };
      const st = $$('#stempler .stp:not(.siste) i'), fl = document.querySelector('.fl-stempel'), t = document.getElementById('timen'), q = t.getBoundingClientRect(), s = document.querySelector('.stp.siste').getBoundingClientRect(), cta = document.getElementById('cta'), synlig = o(t) > .02 && getComputedStyle(t).visibility !== 'hidden';
      st.forEach((e, i) => halv(e, 'stempel ' + (i + 1))); halv(fl, 'siste stempel'); halv(cta, 'knappen'); $$('#slutten .pk').forEach((e, i) => halv(e, 'kort ' + (i + 1))); $$('#slutten .pk li').forEach((e, i) => halv(e, 'punkt ' + (i + 1)));
      $$('#slutten .tx .l>span').forEach(e => { const y = new DOMMatrix(getComputedStyle(e).transform).m42; if (y > 1 && y < e.offsetHeight * 1.35) ut.push('«Start gratis» halvveis'); });
      if (synlig && (Math.abs(q.left - s.left) > 1.5 || Math.abs(q.top - s.top) > 1.5)) ut.push('stempelet ligger utenfor plassen sin');
      const n = st.filter(e => o(e) > .5).length + (synlig ? +(o(fl) > .5) : 1), tall = +document.querySelector('.korttall b').textContent; if (n !== tall) ut.push('tallet er ' + tall + ', stemplene er ' + n); return { ut, cta: !synlig && o(cta) > .98 }; });
    if (r.ut.length) feil.push([await page.evaluate(() => Math.round(scrollY)), ...r.ut.slice(0, 4)]); landet = r.cta; }
  sjekk(M + ': bevegelsene på slutten blir ferdige uansett hvor siden stopper', !feil.length, feil.slice(0, 6)); sjekk(M + ': timen har landet på knappen på slutten', landet); await page.evaluate(() => scrollTo(0, 0)); await stille(page);
}
// Vervingen: ferdig uansett hvor siden stopper, riktig rekkefølge når den spilles, og ingenting over en overskrift på vei inn og ut
async function vervingen(page, M, pc) {
  const [fra, til2] = await page.evaluate(() => [bhqFilm.y(4.925), bhqFilm.y(5.2)]), feil = [];
  const naa = () => page.evaluate(() => { const o = s => +getComputedStyle(document.querySelector('.verv ' + s)).opacity, q = document.querySelector('.v-pille').getBoundingClientRect(), midt = s => { const r = document.querySelector('.v-valg ' + s).getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - (q.left + q.right) / 2) < 1.5; };
    return { emil: o('.b-emil'), jonas: o('.b-jonas'), hvem: o('.v-hvem'), rabatt: Math.min(o('.hvit-b'), o('.hvit-b i'), o('.hvit-b span:last-of-type')), ingen: o('.av-b'), begge: midt('.v-begge'), ny: midt('.v-ny'), flyttet: ['.b-emil', '.b-jonas', '.v-hvem'].some(s => { const c = getComputedStyle(document.querySelector('.verv ' + s)).transform; return c !== 'none' && Math.abs(new DOMMatrix(c).m41) + Math.abs(new DOMMatrix(c).m42) > .6; }) }; });
  // På PC er scenen lengre, og Jonas' billett, valget og turen innom «Kun ny kunde» startes hver for seg av scrollen (4,99 · 5,055 · 5,12). Alt som har startet,
  // skal være helt ferdig, og det som ikke har startet, skal ikke synes.
  const helt = (r, t) => r.emil === 1 && r.jonas === +(t >= 4.99) && r.hvem === +(t >= 5.055) && r.rabatt === 1 && r.ingen === 0 && r.begge && !r.ny && (t < 5.055 || !r.flyttet);
  const ferdig = r => r.emil === 1 && r.jonas === 1 && r.hvem === 1 && r.rabatt === 1 && r.ingen === 0 && r.begge && !r.ny && !r.flyttet;
  for (const a of pc ? [0, .12, .35, .6, .7, .85, 1] : [0, .35, .7, 1]) { await til(page, 4.64); await stille(page); await page.evaluate(y => scrollTo(0, y), Math.round(fra + (til2 - fra) * a)); await page.waitForTimeout(60); await stille(page); const r = await naa(), t = await page.evaluate(() => bhqFilm.t()); if (!(pc ? helt(r, t) : ferdig(r))) feil.push([a, t, r]); }
  sjekk(M + ': billettene blir ferdige og hviler på «Begge» uansett hvor siden stopper', !feil.length, feil.slice(0, 2));
  await til(page, 4.64); await stille(page); const foer = await naa(), spor = await page.evaluate(() => new Promise(ok => { const t0 = performance.now(), $ = s => document.querySelector('.verv ' + s), o = s => +getComputedStyle($(s)).opacity, ut = {}, pc = !matchMedia('(pointer:coarse)').matches && innerWidth >= 900, naar = (n, v) => { if (v && !(n in ut)) ut[n] = Math.round(performance.now() - t0); }; let n = 0;
    // PC: ett musehakk om gangen, som en som scroller. Mobil: ett sveip.
    let y = bhqFilm.y(4.72), slutt = bhqFilm.y(5.15), ruller = pc; const hakk = () => { y = Math.min(slutt, y + 100); scrollTo(0, y); if (y < slutt) setTimeout(hakk, 260); else ruller = false; }; if (pc) hakk(); else scrollTo(0, bhqFilm.y(5.02)); const f = () => { naar('melding', bhqFilm.t() > 4.89); naar('emil', o('.b-emil') > .5); naar('jonas', o('.b-jonas') > .5); naar('hvem', o('.v-hvem') > .5); naar('ny', $('.v-valg').classList.contains('ny') && o('.av-b') > .98 && o('.av-b i') > .98 && o('.hvit-b') < .02); naar('begge', ut.ny && !$('.v-valg').classList.contains('ny') && o('.av-b') < .02 && o('.hvit-b') > .98); n = !ruller && window.bhqFilm.framme() ? n + 1 : 0; if (n > 8 || performance.now() - t0 > 15000) return ok(ut); requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  const rekke = ['melding', 'emil', 'jonas', 'hvem', 'ny', 'begge']; sjekk(M + ': meldingen, Emil, Jonas, valget, «Kun ny kunde» og så «Begge», i den rekkefølgen', !foer.emil && !foer.jonas && !foer.hvem && rekke.every((k, i) => spor[k] >= 0 && (!i || spor[k] >= spor[rekke[i - 1]])) && ferdig(await naa()), { foer, spor });
  const over = await page.evaluate(() => { const ut = [], R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, snitt = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 2 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 3;
    const o = e => { let v = 1; for (let q = e; q && q.id !== 'lerret'; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden' || c.display === 'none') return 0; v *= +c.opacity; } return v; }, ting = [document.getElementById('timen'), ...document.querySelectorAll('.verv .bill, .v-hvem')];
    for (let t = 4.6; t <= 5.46; t += .005) { bhqFilm.vis(t); const L = [...document.querySelectorAll('#lerret [data-sc] .tx .l')].map(l => { const i = l.firstElementChild, m = R(l), g = document.createRange(); g.selectNodeContents(i); const q = g.getBoundingClientRect(), f = parseFloat(getComputedStyle(i).fontSize) * .36, y = (q.top + q.bottom) / 2; return { n: l.closest('[data-sc]').dataset.sc, r: [Math.max(m[0], q.left), Math.max(m[1], y - f), Math.min(m[2], q.right), Math.min(m[3], y + f)] }; }).filter(l => l.r[2] - l.r[0] > 3 && l.r[3] - l.r[1] > 3), syn = ting.filter(e => o(e) > .05);
      for (const l of L) { for (const e of syn) if (snitt(R(e), l.r)) ut.push([+t.toFixed(3), e.id || e.className, l.n]); for (const m of L) if (m.n < l.n && snitt(m.r, l.r)) ut.push([+t.toFixed(3), m.n, l.n]); } }
    bhqFilm.vis(bhqFilm.ved(scrollY)); return ut; });
  sjekk(M + ': ingenting ligger over en overskrift fra rebooking til lojalitet', !over.length, [over.length, ...over.slice(0, 4)]); await page.evaluate(() => scrollTo(0, 0)); await stille(page);
}
// Hva som står på skjermen: stilen på hvert synlige element. Skal være helt lik. Bildene sammenlignes i tredels størrelse, for Chromium
// tegner tekstkanter en halv piksel ulikt på lag som har vært flyttet, også når alt står på nøyaktig samme sted.
const stil = page => page.evaluate(() => [...document.querySelectorAll('#lerret, #lerret *, #slutten, #slutten *')].filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map(e => e.tagName + e.id + '.' + (e.getAttribute('class') || '') + ' ' + (e.getAttribute('style') || '')).join('\n'));
async function ulik(a, c) { const [x, y] = await Promise.all([a, c].map(async b => { const m = await sharp(b).metadata(); return sharp(b).resize(Math.round(m.width / 3)).removeAlpha().raw().toBuffer(); })); if (x.length !== y.length) return 1; let n = 0; for (let i = 0; i < x.length; i += 3) if (Math.abs(x[i] - y[i]) > 30 || Math.abs(x[i + 1] - y[i + 1]) > 30 || Math.abs(x[i + 2] - y[i + 2]) > 30) n++; return n / (x.length / 3); }
const scenen = (page, navn) => page.evaluate(navn => { const nav = document.getElementById('nav').getBoundingClientRect().bottom, alle = [...document.querySelectorAll('[data-sc]')].map(s => { const l = [...s.querySelectorAll('.tx .l')], r = l.map(e => { const m = e.getBoundingClientRect(), i = e.firstElementChild.getBoundingClientRect(); return Math.max(0, Math.min(m.bottom, i.bottom) - Math.max(m.top, i.top)) / i.height; }), b = s.querySelector('.tx').getBoundingClientRect(); return { n: s.dataset.sc, syn: Math.min(...r), noe: Math.max(...r), topp: b.top, bunn: b.bottom, v: b.left, h: Math.max(...l.map(e => e.firstElementChild.getBoundingClientRect().right)) }; });
  const m = alle.find(a => a.n === navn); return { ...m, andre: alle.filter(a => a.n !== navn && a.noe > .02 && !((navn === 'plan' || a.n === 'plan') && (a.topp > m.bunn + 20 || a.bunn < m.topp - 20))).map(a => a.n), nav, vh: innerHeight, vw: innerWidth, over: document.documentElement.scrollWidth - innerWidth }; }, navn);

const FLATER = [[320, 568], [375, 812], [768, 1024], [1280, 800]], valg = process.argv[process.argv.indexOf('--motor') + 1];
async function flate(b, w, h) {
  const M = `${b.browserType().name()} ${w}×${h}`, { ctx, page, feil } = await ny(b, w, h); await page.goto(SIDE); await klar(page); await page.addStyleTag({ content: '.pk-inn{animation:none!important}' });   // Vekst-kortet svever med klokka, ikke med scrollen
  const pc = w >= 900 && await page.evaluate(() => !matchMedia('(pointer:coarse)').matches), film = await page.evaluate(() => Math.round(bhqFilm.y(5.74) - bhqFilm.y(0))); if (FILM[w]) sjekk(M + ': filmen er like lang som godkjent, ' + FILM[w] + ' px', Math.abs(film - FILM[w]) <= 3, film + ' px');
  const hoyde = await page.evaluate(() => document.documentElement.scrollHeight); if (LENGDE[w]) sjekk(M + ': siden er høyst 5 % lengre enn godkjent', hoyde <= LENGDE[w] * 1.05, `${hoyde} px`);
  await starten(page, M, w < 900); await scrollingen(page, M, pc); if (pc) await tellingen(page, M); await fullforer(page, M); await vervingen(page, M, pc);
  const ned = {}, stiler = {}, scener = [], over = [];   // sakte ned, med stopp i hver scene
  let t0 = 0; for (const [n, t] of HVILE) { for (let k = 1; k <= 5; k++) { await til(page, t === 'plan' ? (k < 5 ? t0 + k * .1 : t) : t0 + (t - t0) * k / 5); await page.waitForTimeout(24); over.push(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)); } t0 = t; await stille(page); ned[n] = await page.screenshot(); stiler[n] = await stil(page); scener.push(await scenen(page, n)); }
  const daarlig = scener.filter(s => !(s.syn > .93 && s.topp >= s.nav - 1 && s.bunn <= s.vh + 1 && s.v >= 0 && s.h <= s.vw && !s.andre.length));
  sjekk(M + ': hver scene viser sin overskrift, hel og alene', !daarlig.length, daarlig.map(s => ({ n: s.n, syn: +s.syn.toFixed(2), topp: Math.round(s.topp), bunn: Math.round(s.bunn), h: Math.round(s.h), andre: s.andre })));
  // helt ned i footeren, og opp igjen: samme bilder nedenfra
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await stille(page); over.push(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  sjekk(M + ': ingen vannrett overflyt', over.every(o => o <= 0), { maks: Math.max(...over) });
  { const a = await page.evaluate(() => { const s = [...document.querySelectorAll('#slutten *')].filter(e => e.offsetHeight && !e.closest('canvas') && !e.matches('.planer')).map(e => { let y = 0; for (let q = e; q; q = q.offsetParent) y += q.offsetTop; return y + e.offsetHeight; }); return document.querySelector('.foot').getBoundingClientRect().top + scrollY - Math.max(...s); }); sjekk(M + ': footeren kommer 80 px etter siste linje', Math.abs(a - 80) <= 4, `${Math.round(a)} px`); }
  const opp = []; for (const [n, t] of [...HVILE].reverse()) { await til(page, t); await stille(page); opp.push([n, +(await ulik(ned[n], await page.screenshot()) * 100).toFixed(2), await stil(page) === stiler[n]]); }
  sjekk(M + ': samme bilde nedenfra som ovenfra', opp.every(o => o[1] < .5 && o[2]), opp.filter(o => o[1] >= .5 || !o[2]));
  // rask scroll: fra topp til bunn og tilbake på under et halvt sekund, og så rett inn i en scene
  for (const t of ['plan', 0, 4.2, 1.36, 5.67, 2.0]) { await til(page, t); await page.waitForTimeout(30); } await stille(page);
  sjekk(M + ': riktig bilde etter rask scroll', await ulik(ned.kal, await page.screenshot()) < .003 && await stil(page) === stiler.kal);
  // reload midt i en overgang og midt i en scene
  const mellom = 2.62; await til(page, mellom); await stille(page); const foer = await page.screenshot(), foerStil = await stil(page), y = await page.evaluate(() => scrollY); await page.reload(); await klar(page); await page.evaluate(y => { if (Math.abs(scrollY - y) > 2) scrollTo(0, y); }, y); await stille(page);
  const eStil = await stil(page), eBilde = await page.screenshot(), eUlik = await ulik(foer, eBilde); if (eUlik >= .003) { fs.writeFileSync(path.join(OUT, 'reload-for.png'), foer); fs.writeFileSync(path.join(OUT, 'reload-etter.png'), eBilde); }
  sjekk(M + ': reload midt i en overgang gir samme bilde', eUlik < .003 && eStil === foerStil, { ulik: eUlik, y: [y, await page.evaluate(() => scrollY)], for: foerStil.split('\n').filter(l => !eStil.includes(l)).slice(0, 2), etter: eStil.split('\n').filter(l => !foerStil.includes(l)).slice(0, 2) });
  // knappen
  await til(page, 1); await stille(page); await page.evaluate(() => document.getElementById('cta').focus()); await stille(page); const paa = await page.evaluate(() => { const r = document.getElementById('cta').getBoundingClientRect(); return { topp: r.top, bunn: r.bottom, vh: innerHeight, treff: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).id }; });
  sjekk(M + ': fokus på knappen tar deg til den, og den ligger øverst', paa.topp > 60 && paa.bunn <= paa.vh && paa.treff === 'cta', paa);
  await til(page, 1.36); await stille(page); sjekk(M + ': knappen ligger ikke usynlig i veien midt i filmen', await page.evaluate(() => { const r = document.getElementById('cta').getBoundingClientRect(), e = document.elementFromPoint(r.left + 20, r.top + 20); return !e || e.id !== 'cta'; }));
  await til(page, 'knapp'); await stille(page); await Promise.all([page.waitForURL(/kom-i-gang\.html$/), page.click('#cta')]).catch(() => {}); sjekk(M + ': «Kom i gang gratis» går til kom-i-gang.html', /\/no\/kom-i-gang\.html$/.test(page.url()), page.url());
  const egne = feil.filter(f => !/ut: GET|kom-i-gang/.test(f) || /funksjoner/.test(f)); sjekk(M + ': ingen feil, manglende filer eller kall ut', !egne.length, egne.slice(0, 4).join(' | ')); await ctx.close();
}
const sumAv = (page, p) => page.evaluate(p => { const d = bhqFilm.dager.slice(bhqFilm.perioder[p]); return { kunder: String(d.reduce((a, x) => a + x[0], 0)), kr: String(d.reduce((a, x) => a + x[1], 0)) }; }, p);
const vist = page => page.evaluate(() => { const h = document.getElementById('hud'), t = id => document.getElementById(id).textContent.replace(/\u00a0/g, ' '); return { kunder: t('tKunder'), kr: t('tKr').replace(/ /g, ''), valgt: [...document.querySelectorAll('#segs [aria-pressed=true]')].map(b => b.dataset.p).join(), boks: getComputedStyle(h).visibility === 'visible' && +getComputedStyle(h).opacity > .95 ? [t('hudDag'), t('hudKr'), t('hudKunder'), t('hudNye'), t('hudIgjen')].join('|') : null, pil: document.getElementById('pil').checkVisibility({ visibilityProperty: true, opacityProperty: true }) }; });
const fasit = (page, i) => page.evaluate(i => { const d = bhqFilm.dager[i]; return [['fre', 'lør', 'søn', 'man', 'tir', 'ons', 'tor'][i % 7] + ' ' + String(i + 1).padStart(2, '0') + '.01', String(d[1]).replace(/\B(?=(\d{3})+$)/g, ' ') + ' kr', '· ' + d[0] + ' kunder', d[2] + ' nye', d[0] - d[2] + ' gjengangere'].join('|'); }, i);
async function stolper(b, w, h) {
  const M = `${b.browserType().name()} ${w}×${h} stolpene`, { ctx, page, feil } = await ny(b, w, h), trykk = async s => { if (w < 900) await page.tap(s); else await page.click(s); await page.waitForTimeout(700); await stille(page); }; await page.goto(SIDE); await klar(page);
  // Pilen styrer selv: først to uker, så en dag, så måneden
  await til(page, 2.76); await stille(page); const a = await vist(page); await til(page, 2.82); await stille(page); const c = await vist(page); await til(page, 2.93); await stille(page); const d = await vist(page), s2 = await sumAv(page, '2uker'), sm = await sumAv(page, 'maaned');
  sjekk(M + ': pilen viser en dag og bytter til måneden, og tallene er summen av dagene', a.valgt === '2uker' && a.kunder === s2.kunder && a.kr === s2.kr && !a.boks && c.boks === await fasit(page, 21) && d.valgt === 'maaned' && d.kunder === sm.kunder && d.kr === sm.kr && !d.boks, { a, c, d });
  // Storyen: samme sted til slutt i alle perioder, og den starter der den ledige dagen står (til høyre for siste stolpe, innenfor skjermen)
  const start = {}, slutt = {}, boks = () => page.evaluate(() => { const r = document.getElementById('timen').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
  await til(page, 2.80); await stille(page); const feilP = [];
  for (const p of ['uke', '2uker', 'maaned']) { await trykk(`#segs [data-p="${p}"]`); const v = await vist(page), s = await sumAv(page, p); if (v.valgt !== p || v.kunder !== s.kunder || v.kr !== s.kr || v.pil) feilP.push({ p, v, s });
    const y = await page.evaluate(() => scrollY); await til(page, 2.963); await stille(page); await page.evaluate(() => bhqFilm.vis(2.963)); start[p] = await boks(); await til(page, 3.2); await stille(page); slutt[p] = await boks(); await page.evaluate(y => scrollTo(0, y), y); await stille(page); if ((await vist(page)).valgt !== p) feilP.push(p + ' husket ikke'); }
  sjekk(M + ': den besøkende kan bytte periode, tallene stemmer, og pilen gir seg', !feilP.length, feilP);
  sjekk(M + ': storyen vokser ut av den ledige dagen i alle perioder', new Set(Object.values(slutt).map(String)).size === 1 && Object.values(start).every(r => r[0] > w * .5 && r[0] + r[2] <= w && r[2] < 90), { start, slutt });
  // Trykk på en dag: finn stolpen for tirsdag 26. (uken) og trykk der, og en gang til for å lukke. Søndag har ingen boks.
  await trykk('#segs [data-p="uke"]'); const felt = await page.evaluate(() => { const r = document.getElementById('treff').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }), paa = async i => { const x = felt.x + felt.w / 2 + ((i - 22 + .5) * 15 / 8 - .5 - 7) * felt.w / 15.3, y = felt.y + felt.h * .7; if (w < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); await page.waitForTimeout(500); await stille(page); return (await vist(page)).boks; };
  const b1 = await paa(25), b2 = await paa(27), b3 = await paa(23), b4 = await paa(27); sjekk(M + ': trykk på en stolpe viser dagen, stengt dag gjør ingenting, og nytt trykk lukker', b1 === await fasit(page, 25) && b2 === await fasit(page, 27) && b3 === b2 && b4 === null, { b1, b2, b3, b4 });
  // Scrollen er aldri låst: hjulet over stolpene flytter siden (mus), og berøring kan alltid dra opp og ned
  if (w >= 900) { const y = await page.evaluate(() => scrollY); await page.mouse.move(felt.x + felt.w / 2, felt.y + felt.h / 2); await page.mouse.wheel(0, 200); await page.waitForTimeout(400); sjekk(M + ': hjulet over stolpene ruller siden', await page.evaluate(() => scrollY) > y + 100); }
  else sjekk(M + ': berøring på stolpene kan fortsatt rulle siden', await page.evaluate(() => /pan-y|auto|manipulation/.test(getComputedStyle(document.getElementById('treff')).touchAction) && /auto|manipulation/.test(getComputedStyle(document.querySelector('#segs button')).touchAction)));
  sjekk(M + ': ingen feil', !feil.length, feil.join(' | ')); await ctx.close();
}
// Gløden alene. «strekk» er hvor mange piksler på rad som har helt lik farge: ringer er lange like strekk (4–30 før støyen kom inn), med støy er det 1–2.
async function gloden(b, w, h) {
  const M = `${b.browserType().name()} ${w}×${h} gløden`, { ctx, page } = await ny(b, w, h); await page.goto(SIDE); await klar(page); await page.addStyleTag({ content: '.nav,.foot,.lerret>*:not(.glo):not(.lys),.slutten .tx,.pk-flate,.pk-g{opacity:0!important}.pk-inn{animation:none!important}' }); const ut = {}, kant = {};
  for (const [n, t] of [['hero', 0], ['låseskjermen', 1.36], ['stolpene', 2.82], ['storyen', 3.28], ['få kunder tilbake', 4.2], ['vervingen', 5.12], ['stempelet', 5.67], ['Vekst', 'vekst']]) {
    if (t === 'vekst') await page.evaluate(() => { const k = document.querySelector('.pk-v'); let y = 0; for (let e = k; e; e = e.offsetParent) y += e.offsetTop; scrollTo(0, y + k.offsetHeight / 2 - innerHeight / 2); }); else await til(page, t); await stille(page);
    const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, f = (x, y, k) => data[(y * W + x) * 3 + k]; let s = 0, m = 0;
    for (let y = 70; y < H - 10; y += 2) { let l = 1; for (let x = 1; x < W; x++) { if (f(x, y, 0) === f(x - 1, y, 0) && f(x, y, 1) === f(x - 1, y, 1) && f(x, y, 2) === f(x - 1, y, 2)) l++; else { const v = f(x - 1, y, 2); if (v > 13 && v < 150 && Math.abs(f(x, y, 2) - v) < 9) { s += l * l; m += l; } l = 1; } } }
    ut[n] = m > 1000 ? +(s / m).toFixed(2) : 'ingen glød';
    // Rett kant: snittet av en hel kolonne hopper til neste, uten at det er der bildet ellers er i bevegelse
    const kol = Array.from({ length: W }, (_, x) => { let q = 0, a = 0; for (let y = 70; y < H; y++) { q += f(x, y, 2); a++; } return q / a; }), hopp = kol.map((v, x) => x > 3 && x < W - 4 ? Math.abs((kol[x] + kol[x + 1] + kol[x + 2]) - (kol[x - 1] + kol[x - 2] + kol[x - 3])) / 3 : 0), vanlig = [...hopp].sort((p, q) => p - q)[Math.floor(W * .9)]; const verst = Math.max(...hopp); if (t !== 'vekst' && verst > Math.max(.9, vanlig * 3)) kant[n] = [hopp.indexOf(verst), +verst.toFixed(2), +vanlig.toFixed(2)]; }
  sjekk(M + ': ingen ringer', Object.values(ut).every(v => v < 3.2), ut); sjekk(M + ': ikke kuttet med en rett kant', !Object.keys(kant).length, kant); await ctx.close();
}
// Linjene i overskriftene er satt for hånd. Bryter én av dem, er skriften for stor for spalten.
async function linjer(b) { const { ctx, page } = await ny(b, 1280, 800), brutt = []; await page.goto(SIDE); await klar(page);
  for (const [w, h] of [[900, 700], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(250); brutt.push(...await page.evaluate(w => [...document.querySelectorAll('.tx .l>span')].filter(s => s.offsetHeight > parseFloat(getComputedStyle(s).fontSize) * 1.5).map(s => w + ': ' + s.textContent), w)); }
  sjekk(b.browserType().name() + ': ingen overskriftslinje brytes, 900–2560 px', !brutt.length, brutt); await ctx.close(); }
async function utenFilm(b, merke, w, h, opt, uten) {
  const M = `${b.browserType().name()} ${merke}`, { ctx, page, feil } = await ny(b, w, h, opt, uten); await page.goto(SIDE); await page.waitForTimeout(900); const vent = ['h1', '.tx h2', '.tx p', '.pk li', '.tidslinje li', '.tidslinje .boble', '#cta']; const mangler = [];
  for (const v of vent) { const l = page.locator('#film ' + v), n = await l.count(); if (!n) mangler.push(v); for (let i = 0; i < n; i++) { const bx = await l.nth(i).boundingBox(); if (!bx || bx.height < 5 || bx.width < 5 || bx.x < 0 || bx.x + bx.width > w + 1 || !(await l.nth(i).isVisible())) mangler.push(v + ' ' + i); } }
  if (opt.reducedMotion) { const feilP = []; for (const p of ['uke', 'maaned', '2uker']) { await page.click(`#segs [data-p="${p}"]`); const v = await vist(page), s = await sumAv(page, p), n = await page.locator('#stolper i').count(); if (v.valgt !== p || v.kunder !== s.kunder || v.kr !== s.kr || n !== 29 - await page.evaluate(p => bhqFilm.perioder[p], p)) feilP.push({ p, v, s, n }); } await page.locator('#stolper i').last().click(); if ((await vist(page)).boks !== await fasit(page, 28)) feilP.push(await vist(page)); await page.locator('#stolper i').last().click(); sjekk(M + ': periodene og dagene kan trykkes på her også', !feilP.length, feilP); }
  const synlig = opt.javaScriptEnabled === false ? '' : await page.evaluate(() => [...document.querySelectorAll('#film .tx *,#film .planer *')].filter(e => +getComputedStyle(e).opacity < 1 || getComputedStyle(e).visibility === 'hidden').length + '|' + document.documentElement.classList.contains('film-paa') + '|' + (document.documentElement.scrollWidth - innerWidth > 0));
  sjekk(M + ': vanlige seksjoner, all tekst synlig', !mangler.length && (synlig === '' || synlig === '0|false|false'), { mangler, synlig }); if (!uten) sjekk(M + ': ingen feil', !feil.length, feil.join(' | ')); await ctx.close();
}
async function snu(b) { const M = b.browserType().name() + ' snu telefonen', { ctx, page, feil } = await ny(b, 414, 896); await page.goto(SIDE); await klar(page); await til(page, 4.64); await stille(page);
  await page.setViewportSize({ width: 896, height: 414 }); await page.waitForTimeout(500); const ligg = await page.evaluate(() => document.documentElement.classList.contains('film-paa')); await page.setViewportSize({ width: 375, height: 812 }); await page.waitForTimeout(500); await til(page, 4.64); await stille(page); const s = await scenen(page, 'linje');
  sjekk(M + ': seksjoner når den ligger, film igjen når den står', !ligg && s.syn > .93 && !s.andre.length, { ligg, s });
  await page.setViewportSize({ width: 375, height: 640 }); await page.waitForTimeout(500); await stille(page); const s2 = await scenen(page, 'linje'); sjekk(M + ': ny høyde midt i filmen holder deg i samme scene', s2.syn > .93, s2); sjekk(M + ': ingen feil', !feil.length, feil.join(' | ')); await ctx.close(); }

await Promise.all([chromium, webkit].filter(m => !['chromium', 'webkit'].includes(valg) || m.name() === valg).map(async motor => {
  let b; try { b = await motor.launch(); } catch (e) { return sjekk(motor.name() + ' starter', false, String(e.message).split('\n')[0]); }
  const jobber = [...FLATER.map(([w, h]) => () => flate(b, w, h)), ...FLATER.map(([w, h]) => () => stolper(b, w, h)), () => gloden(b, 375, 812), () => gloden(b, 1280, 800), () => linjer(b), () => utenFilm(b, 'redusert bevegelse 375', 375, 812, { reducedMotion: 'reduce' }), () => utenFilm(b, 'redusert bevegelse 1280', 1280, 800, { reducedMotion: 'reduce' }), () => utenFilm(b, 'uten JS 320', 320, 568, { javaScriptEnabled: false }), () => utenFilm(b, 'liggende 700×375', 700, 375, {}), () => utenFilm(b, 'film.js lastes ikke', 375, 812, {}, true), () => snu(b)];
  const arbeider = async () => { while (jobber.length) { const j = jobber.shift(); try { await j(); } catch (e) { sjekk(motor.name() + ' krasjet', false, String(e.stack).slice(0, 400)); } } }; await Promise.all([arbeider(), arbeider(), arbeider()]); await b.close(); }));
server.close();
const rode = sjekker.filter(s => !s.ok); for (const s of sjekker) console.log((s.ok ? '  ok   ' : '  RØD  ') + s.navn + (s.ok ? '' : '  → ' + s.d));
console.log(rode.length ? `\n✗ ${rode.length} av ${sjekker.length} røde` : `\n✓ ${sjekker.length} av ${sjekker.length}`); process.exit(rode.length ? 1 : 0);

// tools/render/verving-demo.mjs — Verving-demoen på funksjoner.html skal vise det produktet gjør (10.12.2026).
//
//   node tools/render/verving-demo.mjs
//
// DEL 1, statisk: leser site/no/funksjoner.html og site/no/dashboard.html og sammenligner.
//   · Meldingen i demoen = linja kunden sender videre i dashbordet (VERV_VIDERE.begge), delt på to linjer + lenka.
//   · Lenka har formen dashbordet bygger (vervLenke): trybarberhq.com/<slug>?ref=<kode>.
//   · Valgene i demoen = knappene i #vervRecipient, og ledeteksten = dashbordets «Hvem får rabatt?».
//   · Banneret = bookingsidens tekst (backend fyll.cjs referralBannerHtml: «Du er invitert — −N % velkomstrabatt på ditt
//     første klipp»). Backend kan ikke leses herfra, så teksten står som fasit under — endres den i backend, endres den her.
//   · Rabatten i demoen ligger innenfor det dashbordet tillater (#vervPct min/max), og er lik i melding, merker og banner.
// Endrer du Verving i dashbordet, feiler denne til demoen følger etter.
//
// DEL 2, målt i nettleser (320×568 og 375×812): når teksten følger dashbordet, må den også få plass i tegningen.
//   · t149 meldingen og t160 banneret: hver tekstlinje ligger inne i boblen sin, med luft til kanten.
//   · t165 valgene: «Hvem får rabatt?» står på egen linje under navnene («Deler lenken» / «Booker første time») og over
//     knappene, knappetekstene ligger inne i knappene, og alt ligger inne i tegningen (ingenting stikker ut av SVG-en).
//   · Tegningen overlapper ikke stegteksten, siden har ingen sideveis rulling, ingen JS-feil.
// Skjermbilder: .render-ut/verving-demo/verving-<bredde>-<1-melding|2-banner|3-valg>.png
// Siden henter GET /api/dashboard/session selv («Mitt dashbord»-knappen): den avbrytes her og når aldri prod.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';

const ROT = path.resolve(import.meta.dirname, '../../site');
const SITE = path.join(ROT, 'no');
const UT = path.resolve(import.meta.dirname, '../../.render-ut/verving-demo');
const demoFil = fs.readFileSync(path.join(SITE, 'funksjoner.html'), 'utf8');
const dash = fs.readFileSync(path.join(SITE, 'dashboard.html'), 'utf8');
let feil = 0; const sjekk = (ok, navn, detalj = '') => { console.log((ok ? 'OK   ' : 'FEIL ') + navn + (ok ? '' : ' — ' + detalj)); if (!ok) feil++; };

// ── DEL 1: statisk ─────────────────────────────────────────────────────────────────────────────────────
const m = demoFil.match(/<div class="dia" id="dVe">[\s\S]*?<\/svg><\/div>/);
if (!m) { console.log('FEIL fant ikke Verving-demoen (#dVe)'); process.exit(1); }
const demo = m[0];
const tekster = id => { const g = demo.match(new RegExp('<g[^>]*id="' + id + '"[^>]*>([^]*?)</g>')); return g ? [...g[1].matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(x => x[1]) : null; };

// Dashbordets egne funksjoner, hentet fra kilden og kjørt
const hent = (re, hva) => { const x = dash.match(re); if (!x) { console.log('FEIL fant ikke ' + hva + ' i dashboard.html'); process.exit(1); } return x[0]; };
const VERV_VIDERE = new Function(hent(/var VERV_VIDERE=\{[\s\S]*?\n\};/, 'VERV_VIDERE') + '; return VERV_VIDERE;')();
const vervLenke = new Function('CONFIG', hent(/function vervLenke\(code\)\{[^\n]*\}/, 'vervLenke') + '; return vervLenke;')({ BARBER_SLUG: 'grand-barber' });

const share = tekster('veShare');
const lenke = share[share.length - 1], kode = (lenke.match(/\?ref=(.+)$/) || [])[1];
const pct = Number((share.join(' ').match(/(\d+)\s?%/) || [])[1]);
const fasit = VERV_VIDERE.begge(pct, 'Grand barber', lenke);
sjekk(share.join(' ') === fasit, 'meldingen = dashbordets videresend-linje', `demo «${share.join(' ')}» · dashbord «${fasit}»`);
sjekk(!!kode && lenke === vervLenke(kode), 'lenka har dashbordets form (?ref=<kode>)', lenke);

const valg = [...demo.matchAll(/<text class="segtx[^"]*"[^>]*>([^<]*)<\/text>/g)].map(x => x[1]);
const rec = dash.match(/id="vervRecipient"[\s\S]*?<\/div>/)[0];
const knapper = [...rec.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(x => x[1].trim());
sjekk(JSON.stringify(valg) === JSON.stringify(knapper), 'valgene = knappene i #vervRecipient', `demo ${JSON.stringify(valg)} · dashbord ${JSON.stringify(knapper)}`);
const lede = (dash.match(/<[^>]*class="seg-lead"[^>]*>(Hvem får rabatt\?)</) || [])[1];
sjekk(!!lede && demo.includes('>' + lede + '<'), 'ledeteksten = dashbordets «Hvem får rabatt?»', String(lede));
sjekk(!/innstillinger/i.test(demo), 'demoen viser ikke til «innstillinger» (finnes ikke i dashbordet)');

const banner = (tekster('veBanner') || []).join(' ');
sjekk(banner === `Du er invitert — −${pct} % velkomstrabatt på ditt første klipp`, 'banneret = bookingsidens tekst', banner);
const merker = [...demo.matchAll(/<g class="badge[^>]*>[\s\S]*?<text[^>]*>([^<]*)<\/text>/g)].map(x => x[1]);
sjekk(merker.length === 2 && merker.every(x => x === `−${pct} %`), 'merkene viser samme rabatt som meldingen', JSON.stringify(merker));
const felt = dash.match(/<input[^>]*id="vervPct"[^>]*>/)[0], min = Number(felt.match(/min="(\d+)"/)[1]), max = Number(felt.match(/max="(\d+)"/)[1]);
sjekk(pct >= min && pct <= max, `rabatten (${pct} %) er innenfor det dashbordet tillater (${min}–${max})`);

// ── DEL 2: målt i nettleser ────────────────────────────────────────────────────────────────────────────
fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => { const f = path.join(ROT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end('404'); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const ADR = `http://localhost:${server.address().port}/no/funksjoner.html`;
const browser = await chromium.launch();
// Utjevningen (scrub 0.6) settes rett på målet med sidens egen PinInit.snapp(), som i funksjoner-ks.mjs.
const hopp = async (page, y, ms = 250) => { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(40);
  await page.evaluate(() => { if (window.PinInit && PinInit.snapp) PinInit.snapp(); }); await page.waitForTimeout(ms); };

// Alt måles i skjermpiksler og regnes om til SVG-enheter (k = px per enhet), så kravene er like på alle bredder.
const MAAL = () => {
  const dia = document.getElementById('dVe'), svg = dia.querySelector('svg'), sb = svg.getBoundingClientRect(), k = sb.width / svg.viewBox.baseVal.width;
  const r = el => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
  const synlig = el => { let o = 1; for (let e = el; e; e = e.parentElement) { o *= +getComputedStyle(e).opacity; if (e.id === 'ksDiagrams') break; } return o; };
  const boble = id => { const g = document.getElementById(id); return { op: synlig(g), ramme: r(g.querySelector('rect')), tekst: [...g.querySelectorAll('text')].map(t => ({ s: t.textContent, ...r(t) })) }; };
  const rw = document.getElementById('veReward'), segs = [...rw.querySelectorAll('rect.seg')], segtx = [...rw.querySelectorAll('text.segtx')];
  return { k, svg: r(svg), sideveis: document.documentElement.scrollWidth - innerWidth,
    melding: boble('veShare'), banner: boble('veBanner'),
    valg: { op: synlig(rw), lede: r(rw.querySelector('text.lab')), knapper: segs.map((s, i) => ({ s: segtx[i].textContent, ramme: r(s), tekst: r(segtx[i]) })) },
    navn: [...svg.querySelectorAll(':scope > text.lab')].map(t => ({ s: t.textContent, op: synlig(t), ...r(t) })),
    alt: [...svg.querySelectorAll('text, rect, circle, line')].map(e => ({ hva: e.tagName + (e.id ? '#' + e.id : '') + (e.textContent ? ' «' + e.textContent + '»' : ''), op: synlig(e), ...r(e) })),
    steg: [...document.querySelectorAll('.ks-step')].filter(s => +getComputedStyle(s).opacity > .5).map(r) };
};
const inne = (t, ramme, luft) => t.l - ramme.l >= luft && ramme.r - t.r >= luft && t.t - ramme.t >= luft && ramme.b - t.b >= luft;
const overlapper = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5;
const enh = (px, k) => +(px / k).toFixed(1);

for (const [W, H] of [[320, 568], [375, 812]]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errs = [], ute = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', r => { const u = new URL(r.request().url());
    if (u.hostname === 'localhost' || /cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(u.hostname)) return r.fallback();
    ute.push(r.request().method() + ' ' + u.href); return r.abort(); });
  await page.goto(ADR, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const st = await page.evaluate(() => { const s = ScrollTrigger.getAll().find(s => s.pin && s.pin.id === 'ksPin'); return { a: s.start, b: s.end }; });
  for (let y = 0; y < st.a; y += 40) await hopp(page, y, 4);                       // jevnt gjennom J-kroken fram til scenen
  const tilT = async t => { await hopp(page, Math.round(st.a + (st.b - st.a) * t / 207), 350); return page.evaluate(MAAL); };
  const bilde = navn => page.screenshot({ path: path.join(UT, `verving-${W}-${navn}.png`) });
  const tag = `${W}×${H}`;

  // t149: meldingen Marcus sender videre
  let d = await tilT(149); await bilde('1-melding');
  sjekk(d.melding.op > .99, `${tag} t149: meldingen vises`, 'opacity ' + d.melding.op);
  for (const t of d.melding.tekst) sjekk(inne(t, d.melding.ramme, 6 * d.k), `${tag} t149: «${t.s}» ligger inne i boblen (≥ 6 enheter luft)`,
    `venstre ${enh(t.l - d.melding.ramme.l, d.k)} · høyre ${enh(d.melding.ramme.r - t.r, d.k)} · topp ${enh(t.t - d.melding.ramme.t, d.k)} · bunn ${enh(d.melding.ramme.b - t.b, d.k)}`);

  // t160: banneret den nye kunden ser på bookingsiden
  d = await tilT(160); await bilde('2-banner');
  sjekk(d.banner.op > .99, `${tag} t160: banneret vises`, 'opacity ' + d.banner.op);
  for (const t of d.banner.tekst) sjekk(inne(t, d.banner.ramme, 6 * d.k), `${tag} t160: «${t.s}» ligger inne i banneret (≥ 6 enheter luft)`,
    `venstre ${enh(t.l - d.banner.ramme.l, d.k)} · høyre ${enh(d.banner.ramme.r - t.r, d.k)} · topp ${enh(t.t - d.banner.ramme.t, d.k)} · bunn ${enh(d.banner.ramme.b - t.b, d.k)}`);

  // t165: valgene («Hvem får rabatt?» + knappene)
  d = await tilT(165); await bilde('3-valg');
  sjekk(d.valg.op > .99, `${tag} t165: valgene vises`, 'opacity ' + d.valg.op);
  const navnBunn = Math.max(...d.navn.map(n => n.b)), knappTopp = Math.min(...d.valg.knapper.map(x => x.ramme.t));
  sjekk(d.valg.lede.t - navnBunn >= 8 * d.k, `${tag} t165: «Hvem får rabatt?» står på egen linje under navnene (≥ 8 enheter)`, enh(d.valg.lede.t - navnBunn, d.k) + ' enheter');
  sjekk(knappTopp - d.valg.lede.b >= 4 * d.k, `${tag} t165: «Hvem får rabatt?» står over knappene (≥ 4 enheter)`, enh(knappTopp - d.valg.lede.b, d.k) + ' enheter');
  for (const x of d.valg.knapper) sjekk(inne(x.tekst, x.ramme, 6 * d.k), `${tag} t165: «${x.s}» ligger inne i knappen (≥ 6 enheter luft)`,
    `venstre ${enh(x.tekst.l - x.ramme.l, d.k)} · høyre ${enh(x.ramme.r - x.tekst.r, d.k)} · topp ${enh(x.tekst.t - x.ramme.t, d.k)} · bunn ${enh(x.ramme.b - x.tekst.b, d.k)}`);
  const utenfor = d.alt.filter(e => e.l < d.svg.l - .5 || e.r > d.svg.r + .5 || e.t < d.svg.t - .5 || e.b > d.svg.b + .5);
  sjekk(utenfor.length === 0, `${tag}: alt ligger inne i tegningen (ingenting stikker ut av SVG-en)`, utenfor.map(e => e.hva).join(' · '));
  const paaSteg = d.alt.filter(e => e.op > .05 && d.steg.some(s => overlapper(e, s)));
  sjekk(d.steg.length > 0 && paaSteg.length === 0, `${tag} t165: tegningen overlapper ikke stegteksten`, d.steg.length ? paaSteg.map(e => e.hva).join(' · ') : 'fant ingen synlig stegtekst');
  sjekk(d.sideveis <= 0, `${tag}: ingen sideveis rulling`, d.sideveis + ' px');
  sjekk(errs.length === 0, `${tag}: ingen JS-feil`, errs.join(' · '));
  sjekk(ute.every(u => u.startsWith('GET ')), `${tag}: ingen skrivende request (alt utenfor localhost/CDN er avbrutt)`, ute.filter(u => !u.startsWith('GET ')).join(' · '));
  await ctx.close();
}
await browser.close(); server.close();

console.log(feil ? `\n${feil} FEIL` : '\nverving-demo: alt ok');
process.exit(feil ? 1 : 0);

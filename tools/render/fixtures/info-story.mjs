// tools/render/fixtures/info-story.mjs — TESTDATA for «Info» i «Lag story», i formen til backend-kontrakten
// (barberhq-backend docs/kontrakt-info-og-for-du-drar.md på grenen info-story, lest 18.12.2026; src/routes/dashboardInfoStory.js).
// TO kort: priser og tider («to kort i stedet for tre», 18.12.2026). Betalingsmåtene står nederst på Priser og adressen nederst på
// Åpningstider — det tegner backend, og mangler de, lages kortet uten den delen. «Nye priser» (variant=nye) viser aldri betaling.
// kort=info|betaling|adresse gir 400.
//
//   GET /api/dashboard/story/info/data    ?lenke&skjul_tillegg&variant&kort&tittel
//       → { rekkefolge, tittel_maks_tegn, lenke, skjul_tillegg, variant, kort:{ <kort>:{ kan_lages, grunn, grunn_tekst, standardtittel, sider } } }
//         priser også: standardtittel_nye, tjenester, tillegg (antall), betaling (står «BETALING» på kortet; aldri med variant=nye),
//           sider_per_lenke { av, sticker, bio } (for skjul_tillegg OG variant i spørringen — betalingen tar plass)
//         tider også: adresse (står «ADRESSE» på kortet)
//         grunn: mangler_tjenester | varierende_tider | mangler_tider
//   GET /api/dashboard/story/info/preview ?kort (+ priser: variant=nye, skjul_tillegg=1, side=N) &tittel&lenke
//       → HTML med #innhold[data-kort]; iframen melder { type:'info-story', kort, side, sider, fits } etter tegning
//       → 400 { error } (ugyldig valg, side over antall) · 409 { error, kode } (kortet kan ikke lages; kode = grunn)
//   GET /api/dashboard/story/info/render  (samme) → PNG, Content-Disposition «priser-<slug>.png», «priser-2-…», «nye-priser-…», «aapningstider-…»
//
// TILSTAND: svarene regnes av m.kilde hver gang (som backend leser barber-raden hver gang) — ingenting er fast. Lagrer dashbordet
// betalingsmåter (PUT /payment-methods) eller tjenester (PUT /services), følger m.kilde med, og neste /data viser det. Slik kan
// vakta sjekke at Lag story henter /data på nytt etter en lagring i Tjenester & tider.
//
// Malen er en TESTMAL (ikke backendens fillInfoStory) — den har bare det dashbordet leser: #innhold[data-kort] og meldingen. Den
// viser betalingsmåtene nederst på Priser (data-betaling) og adressen nederst på Åpningstider (data-adresse), så vakta kan se at
// forhåndsvisningen følger det som er lagret.
// Sidetall i testdataene: tilleggene vist → { av:1, sticker:2, bio:2 } (lenka tar plass, tilleggene får eget bilde); skjult → 1.
// o.sider / o.siderNye overstyrer (Priser / Nye priser hver for seg — de kan ha ulikt antall bilder).
// INFO_MAL_BACKEND=<backend-mappa med src/> (f.eks. C:/Users/henri/Desktop/wt-info-story/barberhq-backend) bruker BACKENDENS
// egne funksjoner (infoKortStatus, kortData, fillInfoStory, sidemålingen i malen) på de samme testdataene — til godkjenningsbilder
// mens backend-grenen ikke er på main. Vaktene kjøres uten (faste sidetall, ingen avhengighet til en gren som ikke er slått inn).
//
//   const m = await installerInfoMock(page, { adresse:'', betaling:['Vipps'], tider:'faste'|'varierer'|'ingen', tillegg:0, kort:{ priser:{…} }, feil:{ data:500 } })
//   m.kall    ['preview?kort=priser&…', …]  (sti etter /info/ + spørring)      m.kilde   { adresse, betaling, tider, tjenester, tillegg }
//   m.status  { <kort>: { kan_lages, grunn } } — overstyrer det som utledes av m.kilde (f.eks. 409 etter at /data er hentet)
// Registreres ETTER installerDinSideMock → vinner for /story/info/*; lagringene sendes videre til den (route.fallback).
import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';

export const GRUNN_TEKST = {   // = backend INFO_GRUNN_TEKST
  mangler_tjenester: 'Du har ingen tjenester å vise.', varierende_tider: 'Tidene dine varierer — det finnes ingen faste åpningstider å vise.',
  mangler_tider: 'Du har ikke lagt inn arbeidstider.',
};
const STD = { priser: 'Priser', tider: 'Åpningstider' };
const FIL = { priser: 'priser', tider: 'aapningstider' };
const KORT = Object.keys(STD);
const PRISER = [['Skinfade', 450, 30], ['Klipp', 400, 30], ['Klipp + skjegg', 550, 45], ['Barneklipp', 300, 20], ['Pensjonist', 320, 30]];
const TILLEGG = [['Skjegg', 150, 15], ['Hårvask', 80, 10], ['Design / linjer', 100, 10], ['Øyenbryn', 60, 0]];
const FASTE = [['Mandag–fredag', '10–18'], ['Lørdag', '10–16'], ['Søndag', 'Stengt']];
// 1×1 svart PNG (Del/Last ned i testene trenger bare en PNG)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const OK = { kan_lages: true, grunn: null };

// Backendens egne funksjoner (bare med INFO_MAL_BACKEND): malen, visningsdataene og fontene (= bygg.js fontOpts()).
let _ekte;
async function ekte() {
  if (_ekte !== undefined) return _ekte;
  const rot = process.env.INFO_MAL_BACKEND ? path.resolve(process.env.INFO_MAL_BACKEND) : null;
  if (!rot) return (_ekte = null);
  const lib = await import(pathToFileURL(path.join(rot, 'src/lib/infoStory.js')).href), fonts = {};
  for (const [k, f] of [['fraunces', 'Fraunces.ttf'], ['inter', 'Inter.ttf'], ['grotesk', 'SpaceGrotesk.ttf'], ['jakarta', 'PlusJakartaSans.ttf'], ['bebas', 'BebasNeue.ttf'], ['oswald', 'Oswald.ttf']]) {
    const fp = path.join(rot, 'fonts', f); if (fs.existsSync(fp)) fonts[k] = `data:font/ttf;base64,${fs.readFileSync(fp).toString('base64')}`;
  }
  return (_ekte = { lib, fonts });
}

export async function installerInfoMock(page, o = {}) {
  // Standard: Priser (5 tjenester, 4 tillegg) kan lages; Tider er varierende; adresse lagt inn, ingen betalingsmåte.
  const m = { kall: [], feil: { ...(o.feil || {}) }, status: { ...(o.kort || {}) },
    kilde: { adresse: o.adresse ?? 'Storgata 12, 0155 Oslo', betaling: [...(o.betaling || [])], tider: o.tider || 'varierer',
      tjenester: (o.tjenester || PRISER).map(x => [...x]), tillegg: TILLEGG.slice(0, o.tillegg ?? TILLEGG.length).map(x => [...x]) } };
  const E = await ekte();
  const barber = { id: 1, slug: 'grand-barber', shop_name: 'Grand Barber', font: 'fraunces', aksent: 'gull', custom_accent: null, color_mode: 'mork', ...(o.barber || {}) };
  // m.kilde i formen backend leser fra databasen (hentInfoKilde) — bare for backendens egne funksjoner.
  const dbKilde = () => ({ barber, address: m.kilde.adresse, payment_methods: m.kilde.betaling,
    services: [...m.kilde.tjenester.map(([name, price_nok, minutes], i) => ({ name, price_nok, minutes, kind: 'hoved', is_addon: false, sort: i })),
      ...m.kilde.tillegg.map(([name, price_nok, minutes], i) => ({ name, price_nok, minutes, kind: 'tillegg', is_addon: true, sort: 100 + i }))],
    hours: m.kilde.tider === 'ingen' ? [] : [0, 1, 2, 3, 4, 5, 6].map(weekday => m.kilde.tider === 'faste' && weekday !== 0
      ? { weekday, is_closed: false, open_time: '10:00', close_time: weekday === 6 ? '16:00' : '18:00' } : { weekday, is_closed: true, open_time: null, close_time: null }) });
  const utledet = k => k === 'priser' ? (m.kilde.tjenester.length ? OK : { kan_lages: false, grunn: 'mangler_tjenester' })
    : (m.kilde.tider === 'faste' ? OK : { kan_lages: false, grunn: m.kilde.tider === 'ingen' ? 'mangler_tider' : 'varierende_tider' });
  const st = k => m.status[k] || utledet(k);
  // Antall prisbilder per lenkevalg. Testmal: faste tall. Backendens mal: målt i malen selv (window.__siderPerLenke), som backend gjør.
  const maalt = new Map();
  const siderPerLenke = async (skjul, nye) => {
    if (!E) return (skjul || !m.kilde.tillegg.length) ? { av: 1, sticker: 1, bio: 1 } : ((nye && o.siderNye) || o.sider || { av: 1, sticker: 2, bio: 2 });
    const html = E.lib.fillInfoStory(barber, 'priser', E.lib.kortData('priser', dbKilde(), { skjulTillegg: skjul, variant: nye ? 'nye' : null }), { fonts: E.fonts });
    if (!maalt.has(html)) { const ctx = await page.context().browser().newContext({ viewport: { width: 1080, height: 1920 } });
      try { const p = await ctx.newPage(); await p.setContent(html, { waitUntil: 'load' }); await p.waitForFunction(() => window.__ferdig === true, null, { timeout: 15000 });
        maalt.set(html, await p.evaluate('window.__siderPerLenke()')); } finally { await ctx.close(); } }
    return maalt.get(html);
  };
  const data = async q => {
    const lenke = q.get('lenke') || 'av', skjul = q.get('skjul_tillegg') === '1', nye = q.get('variant') === 'nye', per = st('priser').kan_lages ? await siderPerLenke(skjul, nye) : null, kort = {};
    for (const k of KORT) { const s = st(k); kort[k] = { kan_lages: !!s.kan_lages, grunn: s.grunn || null, grunn_tekst: s.grunn ? GRUNN_TEKST[s.grunn] : null, standardtittel: STD[k], sider: s.kan_lages ? 1 : 0 }; }
    Object.assign(kort.priser, { standardtittel_nye: 'Nye priser', tjenester: m.kilde.tjenester.length, tillegg: m.kilde.tillegg.length,
      betaling: !!(per && m.kilde.betaling.length && !nye), sider: per ? per[lenke] : 0, sider_per_lenke: per });
    kort.tider.adresse = !!(st('tider').kan_lages && m.kilde.adresse.trim());
    return { rekkefolge: KORT, tittel_maks_tegn: 20, lenke, skjul_tillegg: skjul, variant: nye ? 'nye' : null, kort };
  };
  // Felles for preview og render: { feil:[status, body] } eller valget.
  const bygg = async q => {
    const kort = q.get('kort'), variant = q.get('variant') || null, lenke = q.get('lenke') || 'av', skjul = q.get('skjul_tillegg') === '1', side = +(q.get('side') || 1);
    if (!STD[kort]) return { feil: [400, { error: 'kort må være priser, tider.' }] };
    if (variant && (variant !== 'nye' || kort !== 'priser')) return { feil: [400, { error: variant !== 'nye' ? 'variant må være nye.' : 'variant=nye gjelder bare kort=priser.' }] };
    if (!['av', 'sticker', 'bio'].includes(lenke)) return { feil: [400, { error: 'lenke må være av, sticker eller bio.' }] };
    if (!st(kort).kan_lages) return { feil: [409, { error: GRUNN_TEKST[st(kort).grunn], kode: st(kort).grunn }] };
    const sider = kort === 'priser' ? (await siderPerLenke(skjul, variant === 'nye'))[lenke] : 1;
    if (side > sider) return { feil: [400, { error: `side må være fra 1 til ${sider}.` }] };
    return { kort, variant, lenke, skjul, side, sider, egenTittel: q.get('tittel') || '', tittel: q.get('tittel') || (variant === 'nye' ? 'Nye priser' : STD[kort]) };
  };
  const html = b => {
    if (E) return E.lib.fillInfoStory(barber, b.kort, E.lib.kortData(b.kort, dbKilde(), { skjulTillegg: b.skjul, variant: b.variant }),
      { tittel: b.egenTittel, variant: b.variant, lenke: b.lenke, side: b.side, fonts: E.fonts, allowedOrigins: [] });
    let rader = [];   // { overskrift } eller [venstre, høyre]
    if (b.kort === 'priser') {
      const pr = m.kilde.tjenester.map(([n, p]) => [n, p + ' kr']), ti = b.skjul ? [] : m.kilde.tillegg.map(([n, p]) => [n, '+' + p + ' kr']);
      rader = b.sider === 1 ? pr.concat(ti) : (b.side === 1 ? pr : ti);
      if (m.kilde.betaling.length && b.variant !== 'nye' && b.side === b.sider) rader.push({ overskrift: 'BETALING' }, [m.kilde.betaling.join(' · '), '']);   // nederst på (siste) prisbilde; aldri på «Nye priser»
    } else {
      rader = [...FASTE];
      if (m.kilde.adresse.trim()) rader.push({ overskrift: 'ADRESSE' }, [m.kilde.adresse.trim(), '']);   // nederst på Åpningstider
    }
    const lenke = b.lenke === 'sticker' ? 'Book her ↓' : b.lenke === 'bio' ? 'Book via lenken i bio' : '';
    return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1080px;height:1920px;background:#0b0b0c;color:#fff;font-family:system-ui,sans-serif}
#innhold{padding:200px 96px;display:flex;flex-direction:column;gap:28px}
h1{font-size:120px;margin:0 0 40px;letter-spacing:-2px}
.r{display:flex;justify-content:space-between;font-size:62px;border-bottom:2px solid #2a2a2e;padding:22px 0}
.o{font-size:34px;font-weight:700;letter-spacing:.14em;color:#d4a03f;margin-top:30px}
.l{margin-top:80px;font-size:52px;color:#4d8bff}.s{font-size:40px;color:#888;margin:0}.t{font-size:34px;color:#ff6b6b}
</style></head><body><div id="innhold" data-kort="${esc(b.kort)}" data-lenke="${esc(b.lenke)}" data-side="${b.side}" ${b.kort === 'priser' ? `data-betaling="${esc(b.variant === 'nye' ? '' : m.kilde.betaling.join(','))}"` : `data-adresse="${esc(m.kilde.adresse.trim())}"`}><h1>${esc(b.tittel)}</h1>
${rader.map(r => r.overskrift ? `<div class="o">${esc(r.overskrift)}</div>` : `<div class="r"><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}
${b.sider > 1 ? `<p class="s">Bilde ${b.side} av ${b.sider}</p>` : ''}${lenke ? `<p class="l">${esc(lenke)}</p>` : ''}<p class="t">TESTDATA — testmal, ikke backendens</p></div>
<script>try { window.parent.postMessage({ type: 'info-story', kort: ${JSON.stringify(b.kort)}, side: ${b.side}, sider: ${b.sider}, fits: true }, '*'); } catch (e) {}</script></body></html>`;
  };
  // Lagringer i Tjenester & tider: tilstanden følger med, og selve svaret gir den vanlige mocken (fallback).
  await page.route(u => /^\/api\/dashboard\/(payment-methods|services)$/.test(new URL(u).pathname), async route => {
    const rq = route.request();
    if (rq.method() === 'PUT') { let b = {}; try { b = rq.postDataJSON() || {}; } catch (_) {}
      const rad = s => [String(s.name || ''), Number(s.price) || 0, Number(s.min) || 0];
      if (rq.url().includes('payment-methods')) m.kilde.betaling = (b.methods || []).map(x => String(x || '').trim()).filter(Boolean);
      else { m.kilde.tjenester = (b.hoved || []).map(rad); m.kilde.tillegg = (b.tillegg || []).map(rad); } }
    return route.fallback();
  });
  await page.route(u => new URL(u).pathname.startsWith('/api/dashboard/story/info/'), async route => {
    const u = new URL(route.request().url()), hva = u.pathname.split('/').pop(), q = u.searchParams;
    m.kall.push(hva + decodeURIComponent(u.search));
    if (o.forsinkelse && o.forsinkelse[hva]) await new Promise(r => setTimeout(r, o.forsinkelse[hva]));
    const svar = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(body) });
    const f = m.feil[hva];
    if (f === 'nett') return route.abort('failed');
    if (f) return svar(f, { error: f === 400 ? 'Tittelen kan ha høyst 20 tegn.' : 'Intern feil' });
    if (hva === 'data') return svar(200, await data(q));
    const b = await bygg(q); if (b.feil) return svar(b.feil[0], b.feil[1]);
    if (hva === 'preview') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', headers: { 'cache-control': 'no-store' }, body: html(b) });
    if (hva === 'render') return route.fulfill({ status: 200, contentType: 'image/png', body: PNG,
      headers: { 'content-disposition': `attachment; filename="${(b.variant === 'nye' ? 'nye-priser' : FIL[b.kort]) + (b.side > 1 ? '-' + b.side : '')}-grand-barber.png"` } });
    return svar(404, { error: 'ukjent' });
  });
  return m;
}

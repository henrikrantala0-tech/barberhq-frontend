// tools/render/fixtures/info-story.mjs — TESTDATA for «Info» i «Lag story», i formen til backend-kontrakten
// (barberhq-backend docs/kontrakt-info-og-for-du-drar.md på grenen info-story, lest 17.12.2026; src/routes/dashboardInfoStory.js).
//
//   GET /api/dashboard/story/info/data    ?lenke&skjul_tillegg&variant&kort&tittel
//       → { rekkefolge, tittel_maks_tegn, lenke, skjul_tillegg, kort:{ <kort>:{ kan_lages, grunn, grunn_tekst, standardtittel, sider } } }
//         priser også: standardtittel_nye, tjenester, tillegg (antall), sider_per_lenke { av, sticker, bio } (for skjul_tillegg i spørringen)
//         grunn: mangler_tjenester | varierende_tider | mangler_tider | mangler_betalingsmaate | mangler_adresse
//   GET /api/dashboard/story/info/preview ?kort (+ priser: variant=nye, skjul_tillegg=1, side=N) &tittel&lenke
//       → HTML med #innhold[data-kort]; iframen melder { type:'info-story', kort, side, sider, fits } etter tegning
//       → 400 { error } (ugyldig valg, side over antall) · 409 { error, kode } (kortet kan ikke lages; kode = grunn)
//   GET /api/dashboard/story/info/render  (samme) → PNG, Content-Disposition «priser-<slug>.png», «priser-2-…», «nye-priser-…»
//
// Malen her er en TESTMAL (ikke backendens fillInfoStory) — den har bare det dashbordet leser: #innhold[data-kort] og meldingen.
// Sidetall i testdataene: tilleggene vist → { av:1, sticker:2, bio:2 } (lenka tar plass, tilleggene får eget bilde); skjult → 1.
//
//   const m = await installerInfoMock(page, { kort:{ betaling:{ kan_lages:true, grunn:null } }, tillegg: 0, feil:{ data:500, preview:500 } })
//   m.kall   ['preview?kort=priser&…', …]  (sti etter /info/ + spørring)
// Registreres ETTER installerDinSideMock → vinner for /story/info/*.
export const GRUNN_TEKST = {
  mangler_tjenester: 'Du har ingen tjenester å vise.', varierende_tider: 'Tidene dine varierer — det finnes ingen faste åpningstider å vise.', mangler_tider: 'Du har ikke lagt inn arbeidstider.',   // = backend INFO_GRUNN_TEKST
  mangler_betalingsmaate: 'Du har ikke lagt inn noen betalingsmåte.', mangler_adresse: 'Du har ikke lagt inn noen adresse.',
};
const STD = { priser: 'Priser', tider: 'Åpningstider', betaling: 'Betaling', adresse: 'Adresse' };
const FIL = { priser: 'priser', tider: 'aapningstider', betaling: 'betaling', adresse: 'adresse' };
const PRISER = [['Skinfade', 450], ['Klipp', 400], ['Klipp + skjegg', 550], ['Barneklipp', 300], ['Pensjonist', 320]];
const TILLEGG = [['Skjegg', 150], ['Hårvask', 80], ['Design / linjer', 100], ['Øyenbryn', 60]];
// 1×1 svart PNG (Del/Last ned i testene trenger bare en PNG)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function installerInfoMock(page, o = {}) {
  // Standard: Priser (5 tjenester, 4 tillegg) og Adresse kan lages; Tider er varierende; Betaling mangler.
  const status = { priser: { kan_lages: true, grunn: null }, tider: { kan_lages: false, grunn: 'varierende_tider' },
    betaling: { kan_lages: false, grunn: 'mangler_betalingsmaate' }, adresse: { kan_lages: true, grunn: null }, ...(o.kort || {}) };
  const antTillegg = o.tillegg ?? TILLEGG.length;
  const siderPerLenke = skjul => (skjul || !antTillegg) ? { av: 1, sticker: 1, bio: 1 } : (o.sider || { av: 1, sticker: 2, bio: 2 });
  const m = { kall: [], feil: { ...(o.feil || {}) }, status };
  const data = q => {
    const lenke = q.get('lenke') || 'av', skjul = q.get('skjul_tillegg') === '1', per = status.priser.kan_lages ? siderPerLenke(skjul) : null, kort = {};
    for (const k of Object.keys(STD)) kort[k] = { kan_lages: !!status[k].kan_lages, grunn: status[k].grunn || null, grunn_tekst: status[k].grunn ? GRUNN_TEKST[status[k].grunn] : null,
      standardtittel: STD[k], sider: status[k].kan_lages ? 1 : 0 };
    Object.assign(kort.priser, { standardtittel_nye: 'Nye priser', tjenester: PRISER.length, tillegg: antTillegg, sider: per ? per[lenke] : 0, sider_per_lenke: per });
    return { rekkefolge: Object.keys(STD), tittel_maks_tegn: 20, lenke, skjul_tillegg: skjul, kort };
  };
  // Felles for preview og render: { status, body } ved feil, ellers { kort, side, sider, … }
  const bygg = q => {
    const kort = q.get('kort'), variant = q.get('variant') || null, lenke = q.get('lenke') || 'av', skjul = q.get('skjul_tillegg') === '1', side = +(q.get('side') || 1);
    if (!STD[kort]) return { feil: [400, { error: 'kort må være priser, tider, betaling, adresse.' }] };
    if (variant && (variant !== 'nye' || kort !== 'priser')) return { feil: [400, { error: variant !== 'nye' ? 'variant må være nye.' : 'variant=nye gjelder bare kort=priser.' }] };
    if (!['av', 'sticker', 'bio'].includes(lenke)) return { feil: [400, { error: 'lenke må være av, sticker eller bio.' }] };
    if (!status[kort].kan_lages) return { feil: [409, { error: GRUNN_TEKST[status[kort].grunn], kode: status[kort].grunn }] };
    const sider = kort === 'priser' ? siderPerLenke(skjul)[lenke] : 1;
    if (side > sider) return { feil: [400, { error: `side må være fra 1 til ${sider}.` }] };
    return { kort, variant, lenke, skjul, side, sider, tittel: q.get('tittel') || (variant === 'nye' ? 'Nye priser' : STD[kort]) };
  };
  const html = b => {
    let rader = [];
    if (b.kort === 'priser') {
      const pr = PRISER.map(([n, p]) => [n, p + ' kr']), ti = b.skjul ? [] : TILLEGG.slice(0, antTillegg).map(([n, p]) => [n, '+' + p + ' kr']);
      rader = b.sider === 1 ? pr.concat(ti) : (b.side === 1 ? pr : ti);
    } else if (b.kort === 'adresse') rader = [['Storgata 12', ''], ['0155 Oslo', '']];
    else if (b.kort === 'tider') rader = [['Mandag–fredag', '10–18'], ['Lørdag', '10–16'], ['Søndag', 'Stengt']];
    else rader = [['Vipps', ''], ['Kort', '']];
    const lenke = b.lenke === 'sticker' ? 'Book her ↓' : b.lenke === 'bio' ? 'Book via lenken i bio' : '';
    return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1080px;height:1920px;background:#0b0b0c;color:#fff;font-family:system-ui,sans-serif}
#innhold{padding:200px 96px;display:flex;flex-direction:column;gap:28px}
h1{font-size:120px;margin:0 0 40px;letter-spacing:-2px}
.r{display:flex;justify-content:space-between;font-size:62px;border-bottom:2px solid #2a2a2e;padding:22px 0}
.l{margin-top:80px;font-size:52px;color:#4d8bff}.s{font-size:40px;color:#888;margin:0}.t{font-size:34px;color:#ff6b6b}
</style></head><body><div id="innhold" data-kort="${esc(b.kort)}" data-lenke="${esc(b.lenke)}" data-side="${b.side}"><h1>${esc(b.tittel)}</h1>
${rader.map(([x, y]) => `<div class="r"><span>${esc(x)}</span><span>${esc(y)}</span></div>`).join('')}
${b.sider > 1 ? `<p class="s">Bilde ${b.side} av ${b.sider}</p>` : ''}${lenke ? `<p class="l">${esc(lenke)}</p>` : ''}<p class="t">TESTDATA — testmal, ikke backendens</p></div>
<script>try { window.parent.postMessage({ type: 'info-story', kort: ${JSON.stringify(b.kort)}, side: ${b.side}, sider: ${b.sider}, fits: true }, '*'); } catch (e) {}</script></body></html>`;
  };
  await page.route(u => new URL(u).pathname.startsWith('/api/dashboard/story/info/'), async route => {
    const u = new URL(route.request().url()), hva = u.pathname.split('/').pop(), q = u.searchParams;
    m.kall.push(hva + decodeURIComponent(u.search));
    if (o.forsinkelse && o.forsinkelse[hva]) await new Promise(r => setTimeout(r, o.forsinkelse[hva]));
    const svar = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const f = m.feil[hva];
    if (f === 'nett') return route.abort('failed');
    if (f) return svar(f, { error: f === 400 ? 'Tittelen kan ha høyst 20 tegn.' : 'Intern feil' });
    if (hva === 'data') return svar(200, data(q));
    const b = bygg(q); if (b.feil) return svar(b.feil[0], b.feil[1]);
    if (hva === 'preview') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html(b) });
    if (hva === 'render') return route.fulfill({ status: 200, contentType: 'image/png', body: PNG,
      headers: { 'content-disposition': `attachment; filename="${(b.variant === 'nye' ? 'nye-priser' : FIL[b.kort]) + (b.side > 1 ? '-' + b.side : '')}-grand-barber.png"` } });
    return svar(404, { error: 'ukjent' });
  });
  return m;
}

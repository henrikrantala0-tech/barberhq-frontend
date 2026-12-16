// tools/render/fixtures/info-story.mjs — TESTDATA for «Info» i «Lag story» (16.12.2026, gren info-story).
//
// Backend-kontrakten (docs/kontrakt-info-og-for-du-drar.md på backend-grenen info-story) fantes ikke da dette ble skrevet. Formen her er
// ANTATT etter Henriks beskrivelse, og den står samlet i ÉN fil så den kan rettes når kontrakten kommer:
//   GET /api/dashboard/story/info/data    → { tittel_maks_tegn, kort:{ priser|tider|betaling|adresse: { kan_lages, grunn?, standardtittel,
//                                             nye_tittel? (priser), har_tillegg? (priser), sider?, sider_med_tillegg? } } }
//                                             grunn: 'mangler_betaling' | 'mangler_adresse' | 'varierende_tider'
//   GET /api/dashboard/story/info/preview ?kort=…&nye=0|1&tillegg=0|1&side=1|2&tittel=…&lenke=…  → HTML med [data-story-info]
//   GET /api/dashboard/story/info/render  (samme spørring) → PNG
// Feil: 400 { error } (teksten vises), 500 → den vanlige feilen.
//
//   const m = await installerInfoMock(page, { kort:{ betaling:{ kan_lages:false, grunn:'mangler_betaling' } }, feil:{ data:500, preview:500 } })
//   m.kall   ['preview?kort=priser&…', …]  (sti etter /info/ + spørring)
// Registreres ETTER installerDinSideMock → vinner for /story/info/*.

export const INFO_STANDARD = {
  tittel_maks_tegn: 20,
  kort: {
    priser:   { kan_lages: true, standardtittel: 'Priser', nye_tittel: 'Nye priser', har_tillegg: true, sider: 1, sider_med_tillegg: 2 },
    tider:    { kan_lages: false, grunn: 'varierende_tider', standardtittel: 'Åpningstider' },
    betaling: { kan_lages: false, grunn: 'mangler_betaling', standardtittel: 'Betaling' },
    adresse:  { kan_lages: true, standardtittel: 'Her finner du oss' },
  },
};
const PRISER = [['Skinfade', 450], ['Klipp', 400], ['Klipp + skjegg', 550], ['Barneklipp', 300], ['Pensjonist', 320]];
const TILLEGG = [['Skjegg', 150], ['Hårvask', 80], ['Design / linjer', 100], ['Øyenbryn', 60]];
// 1×1 svart PNG (Del/Last ned i testene trenger bare en PNG)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

function previewHtml(q, data) {
  const kort = q.get('kort'), k = data.kort[kort] || {}, nye = q.get('nye') === '1', till = q.get('tillegg') === '1', side = +(q.get('side') || 1);
  const tittel = q.get('tittel') || (kort === 'priser' && nye ? k.nye_tittel : k.standardtittel) || kort;
  const lenke = q.get('lenke') === 'sticker' ? 'Book her ↓' : q.get('lenke') === 'bio' ? 'Book via lenken i bio' : '';
  let rader = [];
  if (kort === 'priser') rader = (till && side === 2) ? TILLEGG.map(([n, p]) => [n, '+' + p + ' kr']) : PRISER.map(([n, p]) => [n, p + ' kr']);
  else if (kort === 'adresse') rader = [['Grand Barber', ''], ['Storgata 12', ''], ['0155 Oslo', '']];
  else if (kort === 'tider') rader = [['Man–fre', '10–18'], ['Lørdag', '10–16']];
  else rader = [['Vipps', ''], ['Kort', '']];
  const sideTekst = kort === 'priser' && till ? `<p class="s">Bilde ${side} av 2</p>` : '';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1080px;height:1920px;background:#0b0b0c;color:#fff;font-family:system-ui,sans-serif}
main{padding:200px 96px;display:flex;flex-direction:column;gap:28px}
h1{font-size:120px;margin:0 0 40px;letter-spacing:-2px}
.r{display:flex;justify-content:space-between;font-size:62px;border-bottom:2px solid #2a2a2e;padding:22px 0}
.l{margin-top:80px;font-size:52px;color:#4d8bff}.s{font-size:40px;color:#888;margin:0}.t{margin-top:auto;font-size:34px;color:#ff6b6b}
</style></head><body><main data-story-info="${esc(kort)}"><h1>${esc(tittel)}</h1>${rader.map(([a, b]) => `<div class="r"><span>${esc(a)}</span><span>${esc(b)}</span></div>`).join('')}
${sideTekst}${lenke ? `<p class="l">${esc(lenke)}</p>` : ''}<p class="t">TESTDATA — antatt mal, ikke backendens</p></main></body></html>`;
}

export async function installerInfoMock(page, o = {}) {
  const data = JSON.parse(JSON.stringify(INFO_STANDARD));
  for (const [k, v] of Object.entries(o.kort || {})) data.kort[k] = { ...data.kort[k], ...v };
  const m = { kall: [], data, feil: { ...(o.feil || {}) } };
  await page.route(u => new URL(u).pathname.startsWith('/api/dashboard/story/info/'), async route => {
    const u = new URL(route.request().url()), hva = u.pathname.split('/').pop();
    m.kall.push(hva + u.search);
    if (o.forsinkelse && o.forsinkelse[hva]) await new Promise(r => setTimeout(r, o.forsinkelse[hva]));
    const f = m.feil[hva];
    if (f === 'nett') return route.abort('failed');
    if (f) return route.fulfill({ status: f, contentType: 'application/json', body: JSON.stringify({ error: f === 400 ? 'Prislista er tom.' : 'Intern feil' }) });
    if (hva === 'data') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (hva === 'preview') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: previewHtml(u.searchParams, data) });
    if (hva === 'render') return route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"ukjent"}' });
  });
  return m;
}

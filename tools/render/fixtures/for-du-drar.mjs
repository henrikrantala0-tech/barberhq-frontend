// tools/render/fixtures/for-du-drar.mjs — TESTDATA for «Før du drar» på Oversikt (16.12.2026, gren for-du-drar).
//
// Backend-kontrakten (docs/kontrakt-info-og-for-du-drar.md på backend-grenen info-story) fantes ikke da dette ble skrevet. ANTATT:
//   GET  /api/dashboard/for-du-drar        → { aktiv, fra, til, skjult?, antall, kunder?:[{ customer_id, navn, fornavn?, telefon|null, uker_siden, sendt? }] }
//   POST /api/dashboard/for-du-drar/borte  { hendelse:'story'|'stengt', fra, til }
//   POST /api/dashboard/for-du-drar/sendt  { customer_id }
//   POST /api/dashboard/for-du-drar/skjul  { fra, til }
//
//   const m = await installerForDuDrarMock(page, fddData({ antall: 7, fraOm: 11, sendt: [1], utenTelefon: [3] }))
//   m.poster  [{ sti, body }]
const NAVN = ['Jonas Berg', 'Ali Hassan', 'Markus Lie', 'Emil Olsen', 'Sander Nilsen', 'Ola Hansen', 'Tobias Moe', 'Kasper Aas', 'Leon Dahl'];
const UKER = [5, 6, 4, 7, 5, 8, 6, 5, 9];
export const osloIdag = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Oslo' });
export const pluss = (ymd, n) => new Date(Date.parse(ymd + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export function fddData({ antall = 2, fraOm = 11, lengde = 4, sendt = [], utenTelefon = [], aktiv = true, medKunder = true } = {}) {
  const fra = pluss(osloIdag(), fraOm), til = pluss(fra, lengde - 1);
  const kunder = Array.from({ length: antall }, (_, i) => ({ customer_id: 'k' + (i + 1), navn: NAVN[i % NAVN.length], fornavn: NAVN[i % NAVN.length].split(' ')[0],
    telefon: utenTelefon.includes(i) ? null : '+479' + String(1000000 + i * 1111).slice(0, 7), uker_siden: UKER[i % UKER.length], sendt: sendt.includes(i) }));
  return { aktiv, fra, til, antall, ...(medKunder ? { kunder } : {}) };
}
export { NAVN as FDD_NAVN };

export async function installerForDuDrarMock(page, data, o = {}) {
  const m = { data, poster: [] };
  await page.route(u => /^\/api\/dashboard\/for-du-drar(\/|$)/.test(new URL(u).pathname), route => {
    const req = route.request(), sti = new URL(req.url()).pathname;
    if (req.method() === 'GET') {
      if (o.feil) return route.fulfill({ status: o.feil, contentType: 'application/json', body: '{"error":"x"}' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(m.data) });
    }
    let body = null; try { body = req.postDataJSON(); } catch (_) {}
    m.poster.push({ sti: sti.replace('/api/dashboard/for-du-drar', '') || '/', body });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  return m;
}

// tools/render/fixtures/for-du-drar.mjs — TESTDATA for «Før du drar» på Oversikt, i formen til backend-kontrakten
// (barberhq-backend docs/kontrakt-info-og-for-du-drar.md på grenen info-story, lest 17.12.2026; ruta src/routes/dashboardForDuDrar.js
// på backend-grenen for-du-drar).
//
//   GET  /api/dashboard/for-du-drar → { aktiv, skjult, tilgang:'full'|'antall', periode:{ fra, til, tilbake, dato_tekst }|null, antall,
//        kunder?:[{ customer_id, navn, telefon, siste_besok, sendt }] }
//        · ikke aktiv: periode null, antall 0 (+ kunder [] med 'full') · skjult: antall 0 (+ kunder []) · tilgang 'antall' (Gratis): ALDRI kunder
//   POST /api/dashboard/for-du-drar/periode { fra, til, kilde:'delt'|'lastet_ned'|'steng_dagene' } → { ok, periode }
//   POST /api/dashboard/for-du-drar/kunder/:customerId/sendt { sendt:true|false } → { ok, sendt }   (Gratis → 403)
//   POST /api/dashboard/for-du-drar/skjul → { ok }
//
// IKKE i kontrakten ennå (Henrik 17.12.2026) — ANTATT her, og bare her + i dashbordets kommentar; rettes når backend har skrevet det:
//   · GET har også melding:{ tekst:string|null, maks_tegn:300 } (null = standardteksten); en ny periode nullstiller teksten.
//     POST /api/dashboard/for-du-drar/melding { tekst:string|null } → { ok, melding } · 400 { error } når teksten er for lang.
//   · POST /api/dashboard/for-du-drar/skjul { skjult:true|false } («Vis» = false), og et skjult svar BEHOLDER antall (kunder tom).
//     fddData({ skjult:true, skjultSomIDag:true }) gir dagens form (antall 0) — da kan ikke linja «N kunder bør …» vises.
//
//   const m = await installerForDuDrarMock(page, fddData({ antall: 7, fraOm: 11, sendt: [1], utenTelefon: [3] }))
//   m.poster  [{ sti, body }]   (sti etter /for-du-drar)
const NAVN = ['Jonas Berg', 'Ali Hassan', 'Markus Lie', 'Emil Olsen', 'Sander Nilsen', 'Ola Hansen', 'Tobias Moe', 'Kasper Aas', 'Leon Dahl'];
const UKER = [8, 7, 6, 6, 5, 5, 4, 4, 4];   // backend sorterer: lengst siden sist først
const MND = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
export const osloIdag = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Oslo' });
export const pluss = (ymd, n) => new Date(Date.parse(ymd + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const kundeId = i => `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
const datoTekst = (a, b) => a === b ? `${+a.slice(8)}. ${MND[+a.slice(5, 7) - 1]}` : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}.–${+b.slice(8)}. ${MND[+b.slice(5, 7) - 1]}`
  : `${+a.slice(8)}. ${MND[+a.slice(5, 7) - 1]} – ${+b.slice(8)}. ${MND[+b.slice(5, 7) - 1]}`;
export const periodeUt = (fra, til) => ({ fra, til, tilbake: pluss(til, 1), dato_tekst: datoTekst(fra, til) });

// tilgang 'full' (Vekst) eller 'antall' (Gratis). medKunder: tving kunder inn i svaret (for å prøve at frontend ikke viser dem på Gratis).
export const MELDING_MAKS = 300;
export function fddData({ antall = 2, fraOm = 11, lengde = 4, sendt = [], utenTelefon = [], aktiv = true, skjult = false, skjultSomIDag = false, tilgang = 'full', medKunder = null, melding = null } = {}) {
  if (!aktiv) return { aktiv: false, skjult: false, tilgang, periode: null, antall: 0, ...(tilgang === 'full' ? { kunder: [] } : {}) };
  const fra = pluss(osloIdag(), fraOm), til = pluss(fra, lengde - 1), ut = { aktiv: true, skjult, tilgang, periode: periodeUt(fra, til), melding: { tekst: melding, maks_tegn: MELDING_MAKS } };
  if (skjult) return { ...ut, antall: skjultSomIDag ? 0 : antall, ...(tilgang === 'full' ? { kunder: [] } : {}) };
  const kunder = Array.from({ length: antall }, (_, i) => ({ customer_id: kundeId(i), navn: NAVN[i % NAVN.length],
    telefon: utenTelefon.includes(i) ? null : '+479' + String(1000000 + i * 1111).slice(0, 7), siste_besok: pluss(osloIdag(), -(UKER[i % UKER.length] * 7 + 2)), sendt: sendt.includes(i) }));
  return { ...ut, antall, ...((medKunder ?? tilgang === 'full') ? { kunder } : {}) };
}
export { NAVN as FDD_NAVN, UKER as FDD_UKER };

export async function installerForDuDrarMock(page, data, o = {}) {
  const m = { data, poster: [] };
  let aapen = o.aapen || (data && data.aktiv && !data.skjult ? data : null);   // det uskjulte svaret («Vis» gir det tilbake); o.aapen når testen starter skjult
  await page.route(u => /^\/api\/dashboard\/for-du-drar(\/|$)/.test(new URL(u).pathname), route => {
    const req = route.request(), sti = new URL(req.url()).pathname.replace('/api/dashboard/for-du-drar', '') || '/';
    const svar = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (req.method() === 'GET') return o.feil ? svar(o.feil, { error: 'x' }) : svar(200, m.data);
    let body = null; try { body = req.postDataJSON(); } catch (_) {}
    m.poster.push({ sti, body });
    if (sti === '/periode') {
      if (!['delt', 'lastet_ned', 'steng_dagene'].includes(body?.kilde)) return svar(400, { error: 'kilde må være delt, lastet_ned, steng_dagene.' });
      const til = body.til || body.fra;
      if (m.data.tilgang) { m.data = { ...fddData({ antall: (m.data.kunder || []).length || m.data.antall || 2, tilgang: m.data.tilgang }), periode: periodeUt(body.fra, til) }; aapen = m.data; }   // ny periode: uten merker, standardteksten
      return svar(200, { ok: true, periode: periodeUt(body.fra, til) });
    }
    const s = sti.match(/^\/kunder\/([^/]+)\/sendt$/);
    if (s) {
      if (m.data.tilgang !== 'full') return svar(403, { error: '«Før du drar» krever Vekst.' });
      if (typeof body?.sendt !== 'boolean') return svar(400, { error: 'sendt må være true eller false.' });
      const k = (m.data.kunder || []).find(x => x.customer_id === s[1]); if (!k) return svar(404, { error: 'Kunden står ikke på lista.' });
      k.sendt = body.sendt; return svar(200, { ok: true, sendt: body.sendt });
    }
    if (sti === '/melding') {
      const t = body?.tekst == null ? null : String(body.tekst).trim() || null;
      if (o.meldingFeil) return svar(o.meldingFeil, { error: 'Kunne ikke lagre meldingen.' });
      if (t && [...t].length > MELDING_MAKS) return svar(400, { error: `Meldingen kan ha høyst ${MELDING_MAKS} tegn.` });
      m.data = { ...m.data, melding: { tekst: t, maks_tegn: MELDING_MAKS } }; if (aapen) aapen = { ...aapen, melding: m.data.melding };
      return svar(200, { ok: true, melding: m.data.melding });
    }
    if (sti === '/skjul') {
      if (body && body.skjult === false) { if (aapen) m.data = { ...aapen, skjult: false, melding: m.data.melding }; return svar(200, { ok: true }); }
      if (!m.data.skjult) aapen = m.data;
      m.data = { ...m.data, skjult: true, ...(m.data.tilgang === 'full' ? { kunder: [] } : {}) };   // antatt: antall beholdes
      return svar(200, { ok: true });
    }
    return svar(404, { error: 'ukjent' });
  });
  return m;
}

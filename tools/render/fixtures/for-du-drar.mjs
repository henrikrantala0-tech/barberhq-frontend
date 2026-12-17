// tools/render/fixtures/for-du-drar.mjs — TESTDATA for «Før du drar» på Oversikt, i formen til backend-kontrakten
// (barberhq-backend docs/kontrakt-for-du-drar.md på grenen for-du-drar — gjelder fra 17.12.2026, lest 17.12; ruta
// src/routes/dashboardForDuDrar.js).
//
//   GET  /api/dashboard/for-du-drar
//        Vekst  → { aktiv, skjult, tilgang:'full', periode:{ fra, til, tilbake, dato_tekst }, antall,
//                   melding:{ tekst, egen, standard, maks_tegn, hilsen:'Hei <fornavn>!', lenke },
//                   kunder:[{ customer_id, navn, telefon, siste_besok, sendt, melding }] }      (kunder[].melding er ferdig satt sammen)
//        Gratis → { aktiv, skjult, tilgang:'antall', periode, antall }                           (ALDRI kunder eller melding)
//        ikke aktiv: periode null, antall 0 (+ melding null, kunder [] på Vekst) · skjult: antall 0, kunder [] (melding følger med)
//   POST /api/dashboard/for-du-drar/periode { fra, til, kilde:'delt'|'lastet_ned'|'steng_dagene' } → { ok, periode }
//        nye datoer: uten «sendt»-merker, ikke skjult, standardteksten igjen
//   PUT  /api/dashboard/for-du-drar/melding { tekst|null } → { ok, melding } · 400 { error } (over 300 tegn) · 403 Gratis · 409 uten periode
//   POST /api/dashboard/for-du-drar/skjul { skjult:true|false } → { ok, skjult }   (uten body = skjul)
//   POST /api/dashboard/for-du-drar/kunder/:customerId/sendt { sendt:true|false } → { ok, sendt }   (Gratis → 403)
//
//   const m = await installerForDuDrarMock(page, fddData({ antall: 7, fraOm: 11, sendt: [1], utenTelefon: [3] }))
//   m.poster  [{ metode, sti, body }]   (sti etter /for-du-drar)
const NAVN = ['Jonas Berg', 'Ali Hassan', 'Markus Lie', 'Emil Olsen', 'Sander Nilsen', 'Ola Hansen', 'Tobias Moe', 'Kasper Aas', 'Leon Dahl'];
const UKER = [8, 7, 6, 6, 5, 5, 4, 4, 4];   // backend sorterer: lengst siden sist først
const MND = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
export const MELDING_MAKS = 300, LENKE = 'https://trybarberhq.com/grand-barber';
export const osloIdag = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Oslo' });
export const pluss = (ymd, n) => new Date(Date.parse(ymd + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const kundeId = i => `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
const lang = y => `${+y.slice(8)}. ${MND[+y.slice(5, 7) - 1]}`;
const datoTekst = (a, b) => a === b ? lang(a) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}.–${lang(b)}` : `${lang(a)} – ${lang(b)}`;
export const periodeUt = (fra, til) => ({ fra, til, tilbake: pluss(til, 1), dato_tekst: datoTekst(fra, til) });
// Standardteksten (backend): én dag / samme måned / ulike måneder
export const stdTekst = (fra, til) => `Jeg er borte ${fra === til ? lang(til) : 'fra ' + (fra.slice(0, 7) === til.slice(0, 7) ? +fra.slice(8) + '.' : lang(fra)) + ' til ' + lang(til)}. Vil du ha klipp før det, kan du booke her:`;
const meldingUt = (fra, til, egen) => ({ tekst: egen || stdTekst(fra, til), egen: !!egen, standard: stdTekst(fra, til), maks_tegn: MELDING_MAKS, hilsen: 'Hei <fornavn>!', lenke: LENKE });
const kundeMelding = (navn, tekst) => `Hei${navn ? ' ' + navn.split(' ')[0] : ''}! ${tekst} ${LENKE}`;

// tilgang 'full' (Vekst) eller 'antall' (Gratis). medKunder: tving kunder inn i svaret (for å prøve at frontend ikke viser dem på Gratis).
// melding: barberens egen tekst (null = standardteksten).
export function fddData({ antall = 2, fraOm = 11, lengde = 4, sendt = [], utenTelefon = [], aktiv = true, skjult = false, tilgang = 'full', medKunder = null, melding = null } = {}) {
  const full = tilgang === 'full';
  if (!aktiv) return { aktiv: false, skjult: false, tilgang, periode: null, antall: 0, ...(full ? { melding: null, kunder: [] } : {}) };
  const fra = pluss(osloIdag(), fraOm), til = pluss(fra, lengde - 1), mld = meldingUt(fra, til, melding);
  const ut = { aktiv: true, skjult, tilgang, periode: periodeUt(fra, til), ...(full ? { melding: mld } : {}) };
  if (skjult) return { ...ut, antall: 0, ...(full ? { kunder: [] } : {}) };   // kontrakten: skjult → antall 0, kunder tom
  const kunder = Array.from({ length: antall }, (_, i) => ({ customer_id: kundeId(i), navn: NAVN[i % NAVN.length],
    telefon: utenTelefon.includes(i) ? null : '+479' + String(1000000 + i * 1111).slice(0, 7), siste_besok: pluss(osloIdag(), -(UKER[i % UKER.length] * 7 + 2)), sendt: sendt.includes(i),
    melding: kundeMelding(NAVN[i % NAVN.length], mld.tekst) }));
  return { ...ut, antall, ...((medKunder ?? full) ? { kunder } : {}) };
}
export { NAVN as FDD_NAVN, UKER as FDD_UKER };

// o: { feil (GET-status), meldingFeil (PUT-status), aapen (det uskjulte svaret når testen starter skjult) }
export async function installerForDuDrarMock(page, data, o = {}) {
  const m = { data, poster: [] };
  let aapen = o.aapen || (data && data.aktiv && !data.skjult ? data : null);   // det uskjulte svaret («Vis» gir det tilbake)
  const medTekst = (d, mld) => ({ ...d, melding: mld, ...(Array.isArray(d.kunder) ? { kunder: d.kunder.map(k => ({ ...k, melding: kundeMelding(k.navn, mld.tekst) })) } : {}) });
  await page.route(u => /^\/api\/dashboard\/for-du-drar(\/|$)/.test(new URL(u).pathname), route => {
    const req = route.request(), sti = new URL(req.url()).pathname.replace('/api/dashboard/for-du-drar', '') || '/', metode = req.method();
    const svar = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (metode === 'GET') return o.feil ? svar(o.feil, { error: 'x' }) : svar(200, m.data);
    let body = null; try { body = req.postDataJSON(); } catch (_) {}
    m.poster.push({ metode, sti, body });
    const full = m.data.tilgang === 'full';
    if (sti === '/periode' && metode === 'POST') {
      if (!['delt', 'lastet_ned', 'steng_dagene'].includes(body?.kilde)) return svar(400, { error: 'kilde må være delt, lastet_ned, steng_dagene.' });
      const til = body.til || body.fra, nye = !m.data.periode || m.data.periode.fra !== body.fra || m.data.periode.til !== til;
      if (nye && m.data.tilgang) {   // nye datoer: uten merker, ikke skjult, standardteksten
        const n = (aapen?.kunder || []).length || aapen?.antall || 2, grunn = fddData({ antall: n, tilgang: m.data.tilgang });
        m.data = { ...grunn, periode: periodeUt(body.fra, til) }; if (full) m.data = medTekst(m.data, meldingUt(body.fra, til, null)); aapen = m.data;
      }
      return svar(200, { ok: true, periode: periodeUt(body.fra, til) });
    }
    if (sti === '/melding' && metode === 'PUT') {
      if (!full) return svar(403, { error: '«Før du drar» krever Vekst.' });
      if (!m.data.aktiv) return svar(409, { error: 'Ingen aktiv Borte-periode.' });
      if (o.meldingFeil) return svar(o.meldingFeil, { error: 'Kunne ikke lagre meldingen.' });
      if (body?.tekst != null && typeof body.tekst !== 'string') return svar(400, { error: 'tekst må være tekst.' });
      const t = (body?.tekst || '').trim() || null;
      if (t && [...t].length > MELDING_MAKS) return svar(400, { error: `Meldingen kan ha høyst ${MELDING_MAKS} tegn.` });
      const mld = meldingUt(m.data.periode.fra, m.data.periode.til, t);
      m.data = medTekst(m.data, mld); if (aapen) aapen = medTekst(aapen, mld);
      return svar(200, { ok: true, melding: mld });
    }
    const s = sti.match(/^\/kunder\/([^/]+)\/sendt$/);
    if (s && metode === 'POST') {
      if (!full) return svar(403, { error: '«Før du drar» krever Vekst.' });
      if (typeof body?.sendt !== 'boolean') return svar(400, { error: 'sendt må være true eller false.' });
      const k = (m.data.kunder || []).find(x => x.customer_id === s[1]); if (!k) return svar(404, { error: 'Kunden står ikke på lista.' });
      k.sendt = body.sendt; return svar(200, { ok: true, sendt: body.sendt });
    }
    if (sti === '/skjul' && metode === 'POST') {
      if (body && 'skjult' in body && typeof body.skjult !== 'boolean') return svar(400, { error: 'skjult må være true eller false.' });
      if (body && body.skjult === false) { if (aapen) m.data = { ...aapen, skjult: false, ...(full ? { melding: m.data.melding } : {}) }; return svar(200, { ok: true, skjult: false }); }
      if (!m.data.skjult) aapen = m.data;
      m.data = { ...m.data, skjult: true, antall: 0, ...(full ? { kunder: [] } : {}) };
      return svar(200, { ok: true, skjult: true });
    }
    return svar(404, { error: 'ukjent' });
  });
  return m;
}

// tools/render/fixtures/for-du-drar.mjs — TESTDATA for «Før du drar» på Oversikt (17.12.2026: BarberHQ sender SMS-en, bare Vekst),
// i formen til backend (docs/kontrakt-for-du-drar.md på grenen for-du-drar; ruta src/routes/dashboardForDuDrar.js).
//
//   GET  /api/dashboard/for-du-drar
//        Vekst  → { tilgang:'full', aktiv, skjult, periode:{ fra, til, tilbake, dato_tekst }, antall, uten_samtykke,
//                   sms:{ kan_sendes, grunn, eksempel, vindu:{ fra, til, apent, apner } },
//                   kunder:[{ customer_id, navn, telefon, siste_besok, intervall_dager, eget_intervall_uker, status:'klar'|'i_ko'|'sendt', sendt_at }] }
//        Gratis → { tilgang:'ingen' }
//        ikke aktiv: periode null, sms null, antall 0, kunder [] · skjult: antall 0, kunder []
//   POST /api/dashboard/for-du-drar/send { customer_ids:[…] } → { ok, sendt, i_ko, hoppet_over, hvorfor, sendes_fra, kunder:[{ customer_id, utfall, grunn }] }
//        utenfor tidsvinduet (09:00–21:30): alle i_ko (utenfor_vindu) · feil { error }
//   POST /api/dashboard/for-du-drar/periode { fra, til, kilde:'delt'|'lastet_ned'|'steng_dagene' } → { ok, periode }
//   POST /api/dashboard/for-du-drar/skjul { skjult:true|false } → { ok, skjult }   (uten body = skjul)
//
//   const m = await installerForDuDrarMock(page, fddData({ antall: 7, uten: 2 }))
//   m.poster  [{ metode, sti, body }]   (sti etter /for-du-drar) · m.gets  antall GET · m.data  svaret (kan byttes underveis)
const NAVN = ['Jonas Berg', 'Ali Hassan', 'Markus Lie', 'Emil Olsen', 'Sander Nilsen', 'Ola Hansen', 'Tobias Moe', 'Kasper Aas', 'Leon Dahl'];
const UKER = [8, 7, 6, 6, 5, 5, 4, 4, 4];   // backend sorterer: lengst siden sist først
const MND = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
export const LENKE = 'https://trybarberhq.com/grand-barber';
// Klokka i testdataene: ekte tid, til en vakt låser den med laasNaa(ISO) (og setter samme tid i nettleseren).
let laast = null;
export const laasNaa = iso => { laast = iso; };
const naaIso = () => laast || new Date().toISOString();
export const osloIdag = () => new Date(naaIso()).toLocaleDateString('en-CA', { timeZone: 'Europe/Oslo' });
export const pluss = (ymd, n) => new Date(Date.parse(ymd + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const kundeId = i => `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
const lang = y => `${+y.slice(8)}. ${MND[+y.slice(5, 7) - 1]}`;
const datoTekst = (a, b) => a === b ? lang(a) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}.–${lang(b)}` : `${lang(a)} – ${lang(b)}`;
export const periodeUt = (fra, til) => ({ fra, til, tilbake: pluss(til, 1), dato_tekst: datoTekst(fra, til) });
// Den faste teksten (backend, smsMaler.js buildForDuDrarBody) for eksempelkunden — uten avmeldingslinja.
const smsDato = (a, b) => a === b ? lang(a) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}.-${lang(b)}` : `${lang(a)}-${lang(b)}`;
export const eksempel = (fra, til) => `Hei Ola! Grand Barber er borte ${smsDato(fra, til)}. Trenger du klipp før det? Book her: trybarberhq.com/grand-barber`;
// Klokkeslett i Oslo som ISO (sommer- og vintertid): «i morgen kl 09:00» = osloIso(pluss(osloIdag(), 1), '09:00')
export const osloIso = (ymd, hhmm) => ['+01:00', '+02:00'].map(o => new Date(`${ymd}T${hhmm}:00${o}`)).find(d => d.toLocaleTimeString('nb-NO', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit' }).replace('.', ':') === hhmm).toISOString();
export const smsUt = (fra, til, apner = null) => ({ kan_sendes: true, grunn: null, eksempel: eksempel(fra, til), vindu: { fra: '09:00', til: '21:30', apent: !apner, apner } });
export const kunde = (i, x = {}) => ({ customer_id: kundeId(i), navn: NAVN[i % NAVN.length], telefon: '+479' + String(1000000 + i * 1111).slice(0, 7),
  siste_besok: pluss(osloIdag(), -(UKER[i % UKER.length] * 7 + 2)), intervall_dager: 35, eget_intervall_uker: null, status: 'klar', sendt_at: null, ...x });

// antall: kunder på lista (har sagt ja til SMS) · start: første kundenummer (nye kunder senere) · uten: kunder til uten ja til SMS
// sendt: så mange av de første er sendt til fra før (sendtAt) · apner: ISO når tidsvinduet åpner (null = åpent nå)
// eget: { kundenummer: uker } — kunder med eget intervall (ellers barberens 35 dager, eget_intervall_uker null)
export function fddData({ antall = 7, start = 0, fraOm = 11, lengde = 4, uten = 0, sendt = 0, sendtAt = naaIso(), apner = null, eget = {}, aktiv = true, skjult = false, tilgang = 'full' } = {}) {
  if (tilgang !== 'full') return { tilgang: 'ingen' };
  if (!aktiv) return { tilgang, aktiv: false, skjult: false, periode: null, sms: null, antall: 0, uten_samtykke: 0, kunder: [] };
  const fra = pluss(osloIdag(), fraOm), til = pluss(fra, lengde - 1);
  const ut = { tilgang, aktiv: true, skjult, periode: periodeUt(fra, til), sms: smsUt(fra, til, apner) };
  if (skjult) return { ...ut, antall: 0, uten_samtykke: 0, kunder: [] };   // skjult → ingen kunder og intet antall
  return { ...ut, antall, uten_samtykke: uten, kunder: Array.from({ length: antall }, (_, i) => kunde(start + i, { ...(i < sendt ? { status: 'sendt', sendt_at: sendtAt } : {}), ...(eget[start + i] ? { intervall_dager: eget[start + i] * 7, eget_intervall_uker: eget[start + i] } : {}) })) };
}
export { NAVN as FDD_NAVN, UKER as FDD_UKER };

// o: { feil (GET-status), sendFeil: { status, error? }, sendVent (ms før svaret), hoppOver: [kundenummer] (har booket i mellomtiden),
//      kunneIkke: [kundenummer] (ugyldig_nummer — står på lista igjen etterpå), koGrunn: [kundenummer, grunn] (i_ko med den grunnen),
//      tak (dagens SMS-er: når så mange er sendt, blir resten stående i kø med grunn dagstak), frist (så mange rekker backend per kall,
//      resten i_ko/opptatt), mist: [kallnummer] (backend behandler kallet, men svaret kommer aldri fram),
//      aapen (det uskjulte svaret når testen starter skjult) }
export async function installerForDuDrarMock(page, data, o = {}) {
  const m = { data, poster: [], gets: 0 };
  let aapen = o.aapen || (data && data.aktiv && !data.skjult ? data : null);   // det uskjulte svaret («Vis» gir det tilbake)
  await page.route(u => /^\/api\/dashboard\/for-du-drar(\/|$)/.test(new URL(u).pathname), async route => {
    const req = route.request(), sti = new URL(req.url()).pathname.replace('/api/dashboard/for-du-drar', '') || '/', metode = req.method();
    const svar = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (metode === 'GET') { m.gets++; return o.feil ? svar(o.feil, { error: 'x' }) : svar(200, m.data); }
    let body = null; try { body = req.postDataJSON(); } catch (_) {}
    m.poster.push({ metode, sti, body });
    if (sti === '/periode' && metode === 'POST') {
      if (!['delt', 'lastet_ned', 'steng_dagene'].includes(body?.kilde)) return svar(400, { error: 'kilde må være delt, lastet_ned, steng_dagene.' });
      const til = body.til || body.fra, nye = !m.data.periode || m.data.periode.fra !== body.fra || m.data.periode.til !== til;
      if (nye && m.data.tilgang === 'full') {   // nye datoer: ingenting sendt, ikke skjult
        m.data = { ...fddData({ antall: 2 }), periode: periodeUt(body.fra, til), sms: smsUt(body.fra, til) }; aapen = m.data;
      }
      return svar(200, { ok: true, periode: periodeUt(body.fra, til) });
    }
    if (sti === '/send' && metode === 'POST') {
      if (o.sendVent) await new Promise(r => setTimeout(r, o.sendVent));
      if (o.sendFeil) return svar(o.sendFeil.status, o.sendFeil.error ? { error: o.sendFeil.error } : {});
      if (m.data.tilgang !== 'full') return svar(403, { error: '«Før du drar» krever Vekst.' });
      if (!m.data.aktiv) return svar(409, { error: 'Ingen aktiv Borte-periode.' });
      const ids = Array.isArray(body?.customer_ids) ? body.customer_ids : null;
      if (!ids || !ids.length) return svar(400, { error: 'customer_ids må være en liste med minst én kunde.' });
      if (ids.length > 100) return svar(400, { error: 'Høyst 100 kunder per sending.' });
      let iKallet = 0; const sendtNaa = () => m.data.kunder.filter(k => k.status === 'sendt').length;
      const stengt = m.data.sms.vindu.apent === false, hopp = (o.hoppOver || []).map(kundeId), naa = naaIso();
      const kunder = ids.map(id => { const k = m.data.kunder.find(x => x.customer_id === id);
        if (!k || hopp.includes(id)) return { customer_id: id, utfall: 'hoppet_over', grunn: k ? 'har_booket' : 'ikke_pa_lista' };
        if (k.status === 'sendt') return { customer_id: id, utfall: 'hoppet_over', grunn: 'allerede_sendt' };
        if ((o.kunneIkke || []).map(kundeId).includes(id)) return { customer_id: id, utfall: 'hoppet_over', grunn: 'ugyldig_nummer' };
        if (o.koGrunn && kundeId(o.koGrunn[0]) === id) { k.status = 'i_ko'; return { customer_id: id, utfall: 'i_ko', grunn: o.koGrunn[1] }; }
        if (stengt) { k.status = 'i_ko'; return { customer_id: id, utfall: 'i_ko', grunn: 'utenfor_vindu' }; }
        if (o.tak != null && sendtNaa() >= o.tak) { k.status = 'i_ko'; return { customer_id: id, utfall: 'i_ko', grunn: 'dagstak' }; }
        if (o.frist != null && iKallet >= o.frist) { k.status = 'i_ko'; return { customer_id: id, utfall: 'i_ko', grunn: 'opptatt' }; }
        iKallet++; k.status = 'sendt'; k.sendt_at = naa; return { customer_id: id, utfall: 'sendt', grunn: null }; });
      m.data = { ...m.data, kunder: m.data.kunder.filter(k => !hopp.includes(k.customer_id)) }; m.data.antall = m.data.kunder.length;
      if ((o.mist || []).includes(m.poster.filter(p => p.sti === '/send').length)) return route.abort();
      const tell = u => kunder.filter(k => k.utfall === u).length;
      return svar(200, { ok: true, sendt: tell('sendt'), i_ko: tell('i_ko'), hoppet_over: tell('hoppet_over'), hvorfor: { i_ko: {}, hoppet_over: {} }, sendes_fra: stengt ? m.data.sms.vindu.apner : null, kunder });
    }
    if (sti === '/skjul' && metode === 'POST') {
      if (body && 'skjult' in body && typeof body.skjult !== 'boolean') return svar(400, { error: 'skjult må være true eller false.' });
      if (body && body.skjult === false) { if (aapen) m.data = { ...aapen, skjult: false }; return svar(200, { ok: true, skjult: false }); }
      if (!m.data.skjult) aapen = m.data;
      m.data = { ...m.data, skjult: true, antall: 0, uten_samtykke: 0, kunder: [] };
      return svar(200, { ok: true, skjult: true });
    }
    return svar(404, { error: 'ukjent' });
  });
  return m;
}

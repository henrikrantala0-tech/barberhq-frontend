// tools/render/vinn-tilbake.mjs — Vinn tilbake i Vekst (Henrik 21.12.2026).
//   node tools/render/vinn-tilbake.mjs
// Kontrakt: backend docs/kontrakt-vinn-tilbake.md (grenen vinn-tilbake-grenser): GET /winback → { no_show[], lapsed[], antall:{no_show,lapsed} }
// (antall = lengden på listene, ikke kappet); POST /winback/:customerId/contacted { kanal:'ring'|'sms' } logger kontakten (backend tar
// kunden ut av lista i 30 dager). Sjekker (exit 1 ved avvik):
//   · 5 første i hver gruppe, «Vis alle N» under gruppa (N = antallet fra backend), trykk → hele gruppa i samme kort, knappen borte
//   · gruppe med 5 eller færre: ingen knapp
//   · tallet ved tittelen = antallet fra backend (no_show + lapsed); uten antall i svaret → lengden på listene
//   · trykk på telefonnummeret på mobil → POST /winback/<customer_id>/contacted { kanal:'ring' } (lenka åpnes som før); på PC kopieres
//     nummeret og ingenting logges
//   · ingen sideveis scroll, ingen JS-feil, ingen kall mot prod
// Bilder 320/375 × mørk/lys (TESTDATA) → .render-ut/vinn-tilbake/ + ARK-vinn-tilbake.png.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { apneDashbord, stoppServer, UUID } from './fixtures/dashbord-full.mjs';
import { lagArk } from './fixtures/ark.mjs';
import { sjekk, ferdig } from './fixtures/sjekk.mjs';

const UT = path.resolve(import.meta.dirname, '../../.render-ut/vinn-tilbake'); fs.rmSync(UT, { recursive: true, force: true }); fs.mkdirSync(UT, { recursive: true });
const NAVN = ['Ola Nordmann', 'Kari Hansen', 'Jonas Berg', 'Ali Rahimi', 'Emil Johansen', 'Ida Larsen', 'Madhav Singh', 'Per Olsen', 'Sander Lie', 'Mohammed Ahmed', 'Tobias Moe', 'Markus Lie'];
const dag = n => new Date(Date.now() - n * 864e5).toISOString();
const rad = (i, reason) => ({ customer_id: UUID(500 + i + (reason === 'lapsed' ? 100 : 0)), name: NAVN[i % NAVN.length], phone: '+4791' + String(100000 + i * 37).slice(0, 6),
  reason, completed_count: 12 - (i % 9), last_booking_at: dag(reason === 'no_show' ? 2 + i : 70 + i * 9), days_since: reason === 'no_show' ? 2 + i : 70 + i * 9, eldre: false, sms_consent: true });
const data = (ns, lap, medAntall = true) => ({ lapsed_threshold: 60, group: 'alle', no_show: Array.from({ length: ns }, (_, i) => rad(i, 'no_show')),
  lapsed: Array.from({ length: lap }, (_, i) => rad(i, 'lapsed')), ...(medAntall ? { antall: { no_show: ns, lapsed: lap } } : {}) });
const LES = () => { const v = e => !!e && e.checkVisibility();
  const g = k => { const c = document.getElementById('wb-card-' + k), b = document.querySelector(`[data-wb-alle="${k}"]`); return { rader: c ? c.querySelectorAll('.wb-row').length : 0, knapp: v(b) ? b.textContent.trim() : null }; };
  return { no_show: g('no_show'), lapsed: g('lapsed'), teller: (b => v(b) ? b.textContent.trim() : null)(document.getElementById('wbBadge')), over: document.documentElement.scrollWidth - innerWidth }; };
const aapne = async p => { await p.evaluate(() => switchPanel('vekst')); await p.waitForTimeout(600);
  await p.evaluate(() => { const h = document.querySelector('#accWinback .acc-head'); if (h.getAttribute('aria-expanded') !== 'true') h.click(); });
  await p.waitForFunction(() => document.querySelector('#wbList .wb-row, #wbList .wb-empty'), null, { timeout: 10000 }); await p.waitForTimeout(300); };

const browser = await chromium.launch(); const bilder = [];
// ── 1) 12 no-show og 8 borte (5 + «Vis alle N»), 3 + 2 (ingen knapp), uten antall i svaret ──
for (const [navn, ns, lap, med] of [['12-og-8', 12, 8, true], ['3-og-2', 3, 2, true], ['uten-antall', 7, 1, false]]) {
  for (const tema of ['dark', 'light']) for (const [bredde, hoyde] of [[320, 568], [375, 812]]) {
    const id = `${navn} ${bredde} ${tema === 'dark' ? 'mørk' : 'lys'}`;
    const d = await apneDashbord(browser, { bredde, hoyde, tema, lagring: { 'bhq-varsel-kort': 'ferdig' }, mock: { fdd: null, data: { winback: data(ns, lap, med) } } });
    const p = d.page; await p.waitForTimeout(800); await aapne(p);
    const m = await p.evaluate(LES), N = x => x > 5 ? `Vis alle ${x}` : null;
    sjekk(m.no_show.rader === Math.min(ns, 5) && m.lapsed.rader === Math.min(lap, 5) && m.no_show.knapp === N(ns) && m.lapsed.knapp === N(lap), `${id}: 5 første i hver gruppe, «Vis alle N» under`, JSON.stringify(m));
    sjekk(m.teller === String(ns + lap), `${id}: tallet ved tittelen = ${med ? 'antallet fra backend' : 'lengden på listene (uten antall)'} (${ns + lap})`, String(m.teller));
    sjekk(m.over <= 0, `${id}: ingen sideveis scroll`, String(m.over));
    if (tema === 'dark' || navn === '12-og-8') {   // bilder: alle tilstandene mørk, 12 og 8 også lys
      const st = await p.addStyleTag({ content: '.bunn-nav{visibility:hidden!important}' });   // bildet: hele Vinn tilbake, uten bunnmenyen oppå
      const fil = path.join(UT, `TESTDATA-${navn}-${bredde}-${tema}.png`); await p.locator('#accWinback').screenshot({ path: fil }); bilder.push({ fil, tekst: id });
      await st.evaluate(e => e.remove());
    }
    if (ns > 5) {
      await p.click('[data-wb-alle="no_show"]'); await p.waitForTimeout(200);
      const e = await p.evaluate(LES);
      sjekk(e.no_show.rader === ns && e.no_show.knapp === null && e.lapsed.rader === Math.min(lap, 5), `${id}: «Vis alle ${ns}» → hele gruppa i samme kort, knappen borte`, JSON.stringify(e));
      sjekk(await p.evaluate(() => document.querySelectorAll('#wbList .wb-group-h').length) === (lap ? 2 : 1), `${id}: ingen dobbel overskrift`);
    }
    sjekk(!d.feil.length, `${id}: ingen JS-feil`, d.feil.join(' | ')); sjekk(d.m.prod === 0, `${id}: ingen kall mot prod`);
    await d.ctx.close();
  }
}
// ── 2) Trykk på telefonnummeret: mobil logger «ring», PC kopierer uten å logge ──
for (const [bredde, mobil] of [[375, true], [1280, false]]) {
  const d = await apneDashbord(browser, { bredde, hoyde: 900, tema: 'dark', mock: { fdd: null, data: { winback: data(3, 2) } }, ctxOpt: mobil ? {} : { permissions: ['clipboard-read', 'clipboard-write'] } });
  const p = d.page; await p.waitForTimeout(800); await aapne(p);
  await p.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('.wb-phone')) e.preventDefault(); }));   // testen: ikke la tel: navigere
  const fr = await p.evaluate(() => { const a = document.querySelector('#wb-card-lapsed .wb-phone'); a.scrollIntoView({ block: 'center' }); return a.dataset.kunde; });
  await p.click('#wb-card-lapsed .wb-phone'); await p.waitForTimeout(500);
  const post = d.m.kall.filter(k => k.metode === 'POST' && /\/winback\/.+\/contacted$/.test(k.sti));
  if (mobil) sjekk(post.length === 1 && post[0].sti === `/api/dashboard/winback/${fr}/contacted` && post[0].body && post[0].body.kanal === 'ring', 'mobil: trykk på nummeret logger kontakten (kanal ring, riktig kunde)', JSON.stringify(post));
  else sjekk(post.length === 0, 'PC: nummeret kopieres, ingenting logges', JSON.stringify(post));
  sjekk(!d.feil.length, `trykk ${mobil ? 'mobil' : 'PC'}: ingen JS-feil`, d.feil.join(' | '));
  await d.ctx.close();
}
// ── 3) «Send melding»: sms: med nummeret og ferdig tekst (fornavn + barberens lenke), riktig format per plattform, logges som «sms» ──
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
for (const [plattform, ua, skille] of [['Android', null, '?'], ['iPhone', IPHONE, '&']]) {
  const d = await apneDashbord(browser, { bredde: 320, hoyde: 700, tema: 'dark', mock: { fdd: null, data: { winback: data(3, 2) } }, ctxOpt: ua ? { userAgent: ua } : {} });
  const p = d.page; await p.waitForTimeout(800); await aapne(p);
  await p.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('.wb-sms,.wb-phone')) e.preventDefault(); }));   // testen: ikke la sms: navigere
  const m = await p.evaluate(() => { const r = document.querySelector('#wb-card-lapsed .wb-row'), s = r.querySelector('.wb-sms'), t = r.querySelector('.wb-phone'), sr = s.getBoundingClientRect(), tr = t.getBoundingClientRect();
    return { href: s.getAttribute('href'), navn: r.querySelector('.wb-name').textContent.trim(), tel: t.dataset.tel, kunde: s.dataset.kunde, tekst: s.textContent.trim(),
      sammeLinje: Math.abs(sr.top - tr.top) < 4, innenfor: sr.right <= innerWidth - 8 }; });
  const fornavn = m.navn.split(/\s+/)[0], vent = `sms:${m.tel}${skille}body=` + encodeURIComponent(`Hei ${fornavn}! Lenge siden sist. Klar for en ny klipp? Her ser du ledige timer: trybarberhq.com/grand-barber`);
  sjekk(m.tekst === 'Send melding' && m.href === vent, `${plattform}: «Send melding» åpner Meldinger med nummeret og ferdig tekst (${skille}body=)`, JSON.stringify({ href: m.href, vent }));
  sjekk(m.sammeLinje && m.innenfor, `${plattform} 320: «Send melding» på linje med nummeret, innenfor skjermen`, JSON.stringify(m));
  await p.click('#wb-card-lapsed .wb-sms'); await p.waitForTimeout(500);
  const post = d.m.kall.filter(k => k.metode === 'POST' && /\/winback\/.+\/contacted$/.test(k.sti));
  sjekk(post.length === 1 && post[0].sti === `/api/dashboard/winback/${m.kunde}/contacted` && post[0].body && post[0].body.kanal === 'sms', `${plattform}: trykket logges som kontakt (kanal sms)`, JSON.stringify(post));
  const t = await p.evaluate(() => { const a = document.querySelector('.wb-sms'); a.scrollIntoView({ block: 'center' }); const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let h = 0; for (let d2 = 0; d2 < 30; d2++) { const x = document.elementFromPoint(cx, cy - d2), y = document.elementFromPoint(cx, cy + d2); if (!(x && a.contains(x)) || !(y && a.contains(y))) break; h = d2 * 2 + 1; } return h; });
  sjekk(t >= 43, `${plattform}: trykkflaten til «Send melding» ≥ 44`, String(t));
  sjekk(!d.feil.length, `${plattform}: ingen JS-feil`, d.feil.join(' | '));
  await d.ctx.close();
}
// ── 4) «Logget som kontaktet · Angre» (21.12.2026): POST svarer kontakt_id → meldingen med Angre; Angre → DELETE /winback/kontakt/:id →
//      lista hentes på nytt; 404 → «Kan ikke angres lenger.»; meldingen går bort etter ~6 s (synlig side) ──
for (const [bredde, tema, utfall] of [[320, 'dark', 200], [375, 'light', 200], [375, 'dark', 404]]) {
  const d = await apneDashbord(browser, { bredde, hoyde: 760, tema, lagring: { 'bhq-varsel-kort': 'ferdig' }, mock: { fdd: null, data: { winback: data(3, 2) } } });
  const p = d.page, kall = [], wbGet = []; p.on('request', q => { if (q.method() === 'GET' && new URL(q.url()).pathname === '/api/dashboard/winback') wbGet.push(1); });
  await p.route(u => /\/api\/dashboard\/winback\/(kontakt\/\d+|[^/]+\/contacted)$/.test(new URL(u).pathname), r => { const q = r.request(), sti = new URL(q.url()).pathname; kall.push(q.method() + ' ' + sti);
    if (q.method() === 'POST') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ kontakt_id: 77, customer_id: sti.split('/')[4], kanal: 'sms', kontaktet_at: new Date().toISOString(), skjult_til: null }) });
    if (utfall === 404) return r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'Kan ikke angres lenger.' }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ kontakt_id: 77, customer_id: 'x', slettet: true }) }); });
  await p.waitForTimeout(800); await aapne(p);
  await p.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('.wb-sms,.wb-phone')) e.preventDefault(); }));
  const hentFor = wbGet.length;
  await p.click('#wb-card-lapsed .wb-sms'); await p.waitForTimeout(600);
  const vist = await p.evaluate(() => { const t = document.getElementById('wbToast'), r = t.getBoundingClientRect(); return { synlig: !t.hidden && r.width > 0, tekst: t.innerText.replace(/\s+/g, ' ').trim(), innenfor: r.left >= 0 && r.right <= innerWidth }; });
  sjekk(vist.synlig && vist.tekst === 'Logget som kontaktet Angre' && vist.innenfor, `${bredde} ${tema}: «Logget som kontaktet · Angre» vises etter loggingen`, JSON.stringify(vist));
  const etterLogg = wbGet.length;
  sjekk(etterLogg === hentFor + 1, `${bredde} ${tema}: lista hentes på nytt etter loggingen (kunden går ut)`, `${hentFor} → ${etterLogg}`);
  if (utfall === 200 && bredde === 320) { const fil = path.join(UT, `TESTDATA-angre-${bredde}-${tema}.png`); await p.screenshot({ path: fil }); bilder.push({ fil, tekst: `«Logget som kontaktet · Angre» · ${bredde} ${tema === 'dark' ? 'mørk' : 'lys'}` }); }
  if (utfall === 200 && bredde === 375) { const fil = path.join(UT, `TESTDATA-angre-${bredde}-${tema}.png`); await p.screenshot({ path: fil }); bilder.push({ fil, tekst: `«Logget som kontaktet · Angre» · ${bredde} ${tema === 'dark' ? 'mørk' : 'lys'}` }); }
  await p.click('#wbAngre'); await p.waitForTimeout(700);
  const etter = await p.evaluate(() => ({ skjult: document.getElementById('wbToast').hidden, toast: document.getElementById('toast').textContent }));
  sjekk(kall.includes('DELETE /api/dashboard/winback/kontakt/77'), `${bredde} ${tema}: Angre sletter akkurat den kontakten (DELETE /winback/kontakt/77)`, kall.join(', '));
  if (utfall === 200) sjekk(etter.skjult && etter.toast === 'Angret' && wbGet.length === etterLogg + 1, `${bredde} ${tema}: Angre → «Angret» og lista hentes på nytt (kunden tilbake)`, JSON.stringify(etter));
  else sjekk(etter.skjult && etter.toast === 'Kan ikke angres lenger.', `${bredde} ${tema}: for sent (404) → «Kan ikke angres lenger.»`, JSON.stringify(etter));
  if (utfall === 200) { await p.click('#wb-card-lapsed .wb-sms'); await p.waitForTimeout(600);
    sjekk(await p.evaluate(() => !document.getElementById('wbToast').hidden), `${bredde} ${tema}: ny logging viser meldingen igjen`);
    await p.waitForTimeout(6200); sjekk(await p.evaluate(() => document.getElementById('wbToast').hidden), `${bredde} ${tema}: meldingen går bort etter ~6 s`); }
  sjekk(!d.feil.length, `${bredde} ${tema} Angre: ingen JS-feil`, d.feil.join(' | ')); sjekk(d.m.prod === 0, `${bredde} ${tema} Angre: ingen kall mot prod`);
  await d.ctx.close();
}
await lagArk(browser, { tittel: 'Vinn tilbake — 5 per gruppe, «Vis alle N», tallet fra backend, «Send melding», «Logget som kontaktet · Angre»', bilder, ut: path.join(UT, 'ARK-vinn-tilbake.png'), kolonner: 4, bredde: 1800,
  merknad: 'TESTDATA — mocket API. Kontrakt: backend docs/kontrakt-vinn-tilbake.md (grenen vinn-tilbake-grenser, ikke pushet).' });
await browser.close(); stoppServer();
ferdig();

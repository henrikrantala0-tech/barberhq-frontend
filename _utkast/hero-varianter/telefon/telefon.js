// telefon.js — fyller hver <figure class="ph" data-skjerm="…"> med statuslinje + skjermbilde(r) (utkast 05.12.2026).
// Skjermene er gjenbrukbare biter: flytt en skjerm mellom heroen og resten av siden ved å endre data-skjerm.
// Alle skjermbildene er 390×806 @2x av det ekte produktet (TESTDATA, mocket API, demobarberen Grand Barber): 772 px skjerm + 34 px sikker sone.
//   data-historie      → bruk historie-tilstandene (samme testdata i alle tre: Marcus, Skinfade, fre 25. sep kl. 11:00)
//   data-klokke="08:15" → klokka i statuslinja (standard 9:41)
//   data-prio          → første bilde lastes med høy prioritet
//   data-ramme + data-klokke → figurens eget innhold legges i rammens skjerm UNDER statuslinja, i .innhold (seksjon 3)
// Rammen er den kanoniske iPhone-rammen (ramme/iphone.css). Markupen bygges HER, ett sted:
//   <figure class="ph" data-skjerm="…">  → ramme + statuslinje + skjermbilde(r)
//   <figure class="ph" data-ramme>…</figure> → det som alt står i figuren, flyttes inn i rammens skjerm (mobilsporet i index.html)
// API: bhqTelefon.vis(figur, tilstand) bytter synlig tilstand; bhqTelefon.lag(figur) gir laget over skjermbildet;
//      bhqTelefon.statuslinje(klokke, medOy) gir statuslinja (klokke + ikoner) — den ENE kilden, også for mobilsporet i index.html.
(function () {
  var BASE = (document.currentScript && document.currentScript.src.replace(/[^/]*$/, '')) || 'telefon/';
  var H = 'historie/TESTDATA-';
  var SKJERMER = {
    booking: { lys: true, navn: 'Bookingsiden', alt: 'Kundens bookingside: Grand Barber, tjenester med priser',
      fil: 'TESTDATA-booking.webp',
      historie: { forside: H + 'booking-forside.webp', valgt: H + 'booking-valgt.webp', dag: H + 'booking-dag.webp', tid: H + 'booking-tid.webp', kvittering: H + 'booking-kvittering.webp' } },
    kalender: { lys: false, navn: 'Kalenderen', alt: 'Kalenderen i dashbordet: dagens timer på en tidslinje',
      fil: 'TESTDATA-kalender.webp', historie: { 'for': H + 'kalender-for.webp', etter: H + 'kalender-etter.webp' } },
    oversikt: { lys: false, navn: 'Oversikt', alt: 'Oversikt i dashbordet: dagens timer og nøkkeltall',
      fil: 'TESTDATA-oversikt.webp', historie: { 'for': H + 'oversikt-for.webp', etter: H + 'oversikt-etter.webp' } },
    vekst: { lys: false, navn: 'Vekst', alt: 'Vekst i dashbordet: kunder per måned med rekordmåneden i gull', fil: 'TESTDATA-vekst.webp' }
  };
  var NAVN = {}; Object.keys(SKJERMER).forEach(function (k) { NAVN[k] = SKJERMER[k].navn; });
  // Statusikonene, tegnet selv i iPhone-stil (alle 12 enheter høye, i currentColor): dekning (fire stolper), wifi (tre buer + prikk),
  // batteri (svakt omriss, nesten fullt, knott til høyre).
  var IKONER = '<span class="ikoner" aria-hidden="true">' +
    '<svg class="sig" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>' +
    '<svg class="wifi" viewBox="0 0 17 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M1.71 4.41A9.6 9.6 0 0 1 15.29 4.41"/><path d="M3.83 6.53A6.6 6.6 0 0 1 13.17 6.53"/><path d="M5.95 8.65A3.6 3.6 0 0 1 11.05 8.65"/><circle cx="8.5" cy="10.95" r="1.05" fill="currentColor" stroke="none"/></svg>' +
    '<svg class="bat" viewBox="0 0 26 12"><rect x=".5" y=".5" width="22" height="11" rx="3.3" fill="none" stroke="currentColor" stroke-opacity=".4"/><rect x="2" y="2" width="17.5" height="8" rx="1.9" fill="currentColor"/><rect x="24" y="4" width="1.6" height="4" rx=".8" fill="currentColor" fill-opacity=".45"/></svg>' +
    '</span>';
  function statuslinje(klokke, medOy) { return '<div class="status">' + (klokke || '9:41') + (medOy ? '<span class="oy"></span>' : '') + IKONER + '</div>'; }
  // Den kanoniske rammen, nøyaktig som i README-en til ramme/iphone.css: body > bezel > screen + fire sideknapper.
  var RAMME_FOR = '<div class="iphone"><div class="body"><div class="bezel"><div class="screen">';
  var RAMME_ETTER = '</div></div></div><i class="btn left action"></i><i class="btn left volup"></i><i class="btn left voldn"></i><i class="btn right power"></i></div>';
  function rammInn(el) {   // flytter figurens eget innhold inn i rammens skjerm (nodene beholdes, så id-er og lyttere overlever)
    var barn = [].slice.call(el.childNodes);
    el.insertAdjacentHTML('afterbegin', RAMME_FOR + RAMME_ETTER);
    var skjerm = el.querySelector('.iphone .screen');
    if (el.hasAttribute('data-klokke')) {   // med statuslinje: innholdet havner under den, i .innhold
      skjerm.insertAdjacentHTML('beforeend', '<div class="skjerm">' + statuslinje(el.getAttribute('data-klokke'), true) + '<div class="innhold"></div></div>');
      skjerm = skjerm.querySelector('.innhold');
    }
    barn.forEach(function (n) { skjerm.appendChild(n); });
  }
  function fyll(el) {
    var s = SKJERMER[el.getAttribute('data-skjerm')]; if (!s) return;
    el.classList.toggle('lys', s.lys);
    var tilst = el.hasAttribute('data-historie') && s.historie ? s.historie : { standard: s.fil };
    var navn = Object.keys(tilst), prio = el.hasAttribute('data-prio');
    var bilder = navn.map(function (n, i) {
      return '<img data-t="' + n + '" src="' + BASE + 'skjermer/' + tilst[n] + '" width="780" height="1612" alt="' + (i === 0 ? s.alt : '') + '"' +
        (i === 0 ? ' class="vis"' : ' aria-hidden="true"') + (i === 0 && prio ? ' fetchpriority="high"' : ' decoding="async"') + '>';
    }).join('');
    el.innerHTML = RAMME_FOR + '<div class="skjerm">' + statuslinje(el.getAttribute('data-klokke'), true) +
      '<div class="bilder">' + bilder + '<div class="lag"></div></div></div>' + RAMME_ETTER;
  }
  function vis(el, t) {
    var bs = el.querySelectorAll('.bilder > img'); var fant = false;
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-t') === t) fant = true;
    if (!fant) return;
    for (var j = 0; j < bs.length; j++) { var ja = bs[j].getAttribute('data-t') === t; if (bs[j].classList.contains('vis') !== ja) bs[j].classList.toggle('vis', ja); }
  }
  function bildeUrl(skjerm, t) { var s = SKJERMER[skjerm]; return s && s.historie && s.historie[t] ? BASE + 'skjermer/' + s.historie[t] : null; }
  window.bhqTelefon = { fyll: fyll, vis: vis, statuslinje: statuslinje, lag: function (el) { return el.querySelector('.lag'); }, bildeUrl: bildeUrl, skjermer: Object.keys(SKJERMER), navn: NAVN };
  [].forEach.call(document.querySelectorAll('figure.ph[data-skjerm]'), fyll);
  [].forEach.call(document.querySelectorAll('figure.ph[data-ramme]'), rammInn);
})();

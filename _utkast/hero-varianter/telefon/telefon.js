// telefon.js — fyller hver <figure class="ph" data-skjerm="…"> med statuslinje + skjermbilde(r) (utkast 05.12.2026).
// Skjermene er gjenbrukbare biter: flytt en skjerm mellom heroen og resten av siden ved å endre data-skjerm.
// Alle skjermbildene er 390×844 @2x av det ekte produktet (TESTDATA, mocket API, demobarberen Grand Barber).
//   data-historie      → bruk historie-tilstandene (samme testdata i alle tre: Marcus, Skinfade, fre 25. sep kl. 11:00)
//   data-klokke="7:31" → klokka i statuslinja (standard 9:41)
//   data-prio          → første bilde lastes med høy prioritet
// API: bhqTelefon.vis(figur, tilstand) bytter synlig tilstand; bhqTelefon.lag(figur) gir laget over skjermbildet.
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
  function fyll(el) {
    var s = SKJERMER[el.getAttribute('data-skjerm')]; if (!s) return;
    el.classList.toggle('lys', s.lys);
    var tilst = el.hasAttribute('data-historie') && s.historie ? s.historie : { standard: s.fil };
    var navn = Object.keys(tilst), prio = el.hasAttribute('data-prio');
    var bilder = navn.map(function (n, i) {
      return '<img data-t="' + n + '" src="' + BASE + 'skjermer/' + tilst[n] + '" width="780" height="1688" alt="' + (i === 0 ? s.alt : '') + '"' +
        (i === 0 ? ' class="vis"' : ' aria-hidden="true"') + (i === 0 && prio ? ' fetchpriority="high"' : ' decoding="async"') + '>';
    }).join('');
    var klokke = el.getAttribute('data-klokke') || '9:41';
    el.innerHTML = '<div class="skjerm"><div class="status">' + klokke + '<span class="oy"></span><span class="ikoner"><i class="sig"></i><i class="bat"></i></span></div>' +
      '<div class="bilder">' + bilder + '<div class="lag"></div></div></div>';
  }
  function vis(el, t) {
    var bs = el.querySelectorAll('.bilder > img'); var fant = false;
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-t') === t) fant = true;
    if (!fant) return;
    for (var j = 0; j < bs.length; j++) { var ja = bs[j].getAttribute('data-t') === t; if (bs[j].classList.contains('vis') !== ja) bs[j].classList.toggle('vis', ja); }
  }
  function bildeUrl(skjerm, t) { var s = SKJERMER[skjerm]; return s && s.historie && s.historie[t] ? BASE + 'skjermer/' + s.historie[t] : null; }
  window.bhqTelefon = { fyll: fyll, vis: vis, lag: function (el) { return el.querySelector('.lag'); }, bildeUrl: bildeUrl, skjermer: Object.keys(SKJERMER), navn: NAVN };
  [].forEach.call(document.querySelectorAll('figure.ph[data-skjerm]'), fyll);
})();

// seksjon3.js — SEKSJON 3 «PRODUKTET» (utkast 07.12.2026). Hører til seksjon3.css og markupen i index.html. Lastes etter telefon.js.
//  1. KARUSELLEN (under 1000 px): CSS scroll-snap gjør sveipet; scriptet finner bare hvilket lysbilde som står i midten og
//     oppdaterer fanene og teksten. Fanene kan trykkes og styres med piltaster. Ingen automatisk rotasjon. Fra 1000 px står
//     alle tre side om side og dette gjør ingenting.
//  2. AVSPILLEREN: hvert lysbilde har en liste med steg ([ventetid i ms, funksjon]). Den spiller når mobilen synes (minst 60 %
//     av den i vinduet — på mobil er det bare den i midten), står på pause ellers, og går i løkke med 1,5 s pause på slutten.
//     Stegene setter bare klasser/transform/opacity. Ved prefers-reduced-motion spilles ingenting: sluttilstanden vises.
(function () {
  var sek = document.getElementById('produkt'); if (!sek) return;
  var kar = document.getElementById('pKar'), lys = [].slice.call(kar.querySelectorAll('.p-lys')),
    faner = [].slice.call(sek.querySelectorAll('.p-faner [role="tab"]')), tekster = [].slice.call(sek.querySelectorAll('.p-tekst'));
  var pc = window.matchMedia('(min-width:1000px)'), rm = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ── 1. Karusellen ──
  var aktiv = -1, laastTil = 0, venter = false;
  function settAktiv(i) {
    if (i === aktiv) return; aktiv = i;
    faner.forEach(function (f, n) { f.setAttribute('aria-selected', n === i ? 'true' : 'false'); f.tabIndex = n === i ? 0 : -1; });
    tekster.forEach(function (t, n) { t.classList.toggle('vis', n === i); });
    lys.forEach(function (l, n) { l.classList.toggle('aktiv', n === i); });
  }
  function midten() {   // lysbildet med midten nærmest midten av karusellen
    var m = kar.scrollLeft + kar.clientWidth / 2, best = 0, minst = 1e9;
    lys.forEach(function (l, n) { var a = Math.abs(l.offsetLeft + l.offsetWidth / 2 - m); if (a < minst) { minst = a; best = n; } });
    return best;
  }
  function gaaTil(i, straks) {
    var l = lys[i]; settAktiv(i); laastTil = Date.now() + 700;   // mens den glir dit, skal ikke fanene blinke innom lysbildet imellom
    kar.scrollTo({ left: l.offsetLeft - (kar.clientWidth - l.offsetWidth) / 2, behavior: straks || rm.matches ? 'auto' : 'smooth' });
  }
  kar.addEventListener('scroll', function () {
    if (venter) return; venter = true;
    requestAnimationFrame(function () { venter = false; if (pc.matches || Date.now() < laastTil) return; settAktiv(midten()); });
  }, { passive: true });
  faner.forEach(function (f, n) {
    f.addEventListener('click', function () { gaaTil(n); });
    f.addEventListener('keydown', function (e) {
      var til = e.key === 'ArrowRight' ? (n + 1) % faner.length : e.key === 'ArrowLeft' ? (n + faner.length - 1) % faner.length : e.key === 'Home' ? 0 : e.key === 'End' ? faner.length - 1 : -1;
      if (til < 0) return; e.preventDefault(); gaaTil(til); faner[til].focus();
    });
  });
  function oppsett() {   // PC: ingen karusell — karusellen skal ikke kunne fokuseres, og alle tre er «aktive»
    if (pc.matches) { kar.removeAttribute('tabindex'); lys.forEach(function (l) { l.classList.add('aktiv'); }); aktiv = -1; }
    else { kar.tabIndex = 0; var i = midten(); aktiv = -1; settAktiv(i); }
  }
  if (pc.addEventListener) pc.addEventListener('change', oppsett);
  oppsett();

  // ── 2. Avspilleren ──
  // o = { fig (figuren), flate (.s3-flate), steg: [[ms, fn], …], nullstill(), ferdig() }
  var spillere = [];
  function lagSpiller(o) {
    var i = 0, t = null, gaar = false, synlig = false;
    // Slutten av løkka: 1,5 s pause, flaten tones ut, alt settes tilbake til start, flaten tones inn.
    var steg = o.steg.concat([[1500, function () { o.flate.classList.add('s3-ut'); }], [330, function () { o.nullstill(); o.flate.classList.remove('s3-ut'); }]]);
    function neste() { if (!gaar) return; if (i >= steg.length) i = 0; var s = steg[i]; t = setTimeout(function () { t = null; i++; s[1](); neste(); }, s[0]); }
    function styr() {
      var skal = synlig && !document.hidden && !rm.matches;
      if (skal && !gaar) { gaar = true; neste(); }
      else if (!skal && gaar) { gaar = false; if (t) { clearTimeout(t); t = null; } }
    }
    var s = { styr: styr, gaar: function () { return gaar; }, steg: function () { return i; }, lysbilde: lys.indexOf(o.fig.closest('.p-lys')),
      ferdig: function () { gaar = false; if (t) { clearTimeout(t); t = null; } o.flate.classList.remove('s3-ut'); o.ferdig(); },
      start: function () { o.flate.classList.remove('s3-ut'); o.nullstill(); i = 0; } };
    if (rm.matches || !('IntersectionObserver' in window)) o.ferdig();
    else { o.nullstill(); new IntersectionObserver(function (es) { synlig = es[0].intersectionRatio >= .6; styr(); }, { threshold: [0, .6, 1] }).observe(o.fig); }
    spillere.push(s); return s;
  }
  document.addEventListener('visibilitychange', function () { spillere.forEach(function (s) { s.styr(); }); });
  if (rm.addEventListener) rm.addEventListener('change', function () { spillere.forEach(function (s) { if (rm.matches) s.ferdig(); else { s.start(); s.styr(); } }); });
  function klokke(fig, tekst) { var st = fig.querySelector('.status'); if (st && st.firstChild && st.firstChild.nodeType === 3 && st.firstChild.nodeValue !== tekst) st.firstChild.nodeValue = tekst; }

  // ── Lysbilde 3: SMS. Påminnelsen til Marcus kommer inn (søndag 19:00), så glir det over til Jonas sin telefon, der
  //    rebooking-meldingen kommer inn. ──
  (function () {
    var fig = sek.querySelector('.s3-sms'); if (!fig) return;
    var flate = fig.querySelector('.s3-flate'), chat = [].slice.call(flate.querySelectorAll('.sms-chat'));
    var del = function (c) { return [].slice.call(c.querySelectorAll('.sms-merke,.sms-boble')); };
    function vis(c, ja) { del(c).forEach(function (e) { e.classList.toggle('skjult', !ja); }); }
    function plass(n) { chat[0].classList.toggle('forbi', n === 1); chat[1].classList.toggle('venter', n === 0); klokke(fig, chat[n].getAttribute('data-klokke')); }
    lagSpiller({ fig: fig, flate: flate,
      nullstill: function () { plass(0); vis(chat[0], false); vis(chat[1], false); },
      ferdig: function () { plass(1); vis(chat[0], true); vis(chat[1], true); },
      steg: [[900, function () { vis(chat[0], true); }], [3400, function () { plass(1); }], [1000, function () { vis(chat[1], true); }], [2600, function () {}]] });
  })();

  // Bare for utkastet (skjermbilder og tester): sluttilstanden i alle tre, eller start fra begynnelsen.
  window.bhqS3 = { gaaTil: gaaTil, aktiv: function () { return aktiv; },
    ferdig: function () { spillere.forEach(function (s) { s.ferdig(); }); },
    tilstand: function () { return spillere.map(function (s) { return { lysbilde: s.lysbilde, gaar: s.gaar(), steg: s.steg() }; }); } };
})();

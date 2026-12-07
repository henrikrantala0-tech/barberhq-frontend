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
    // Sett en tilstand UTEN overganger (.s3-straks slår dem av mens tilstanden settes), så ingenting glir tilbake på plass.
    function straks(fn) { o.flate.classList.add('s3-straks'); fn(); void o.flate.offsetWidth; o.flate.classList.remove('s3-straks'); }
    // Slutten av løkka: 1,5 s pause, flaten tones ut, alt settes tilbake til start, flaten tones inn.
    var steg = o.steg.concat([[1500, function () { o.flate.classList.add('s3-ut'); }], [330, function () { straks(o.nullstill); o.flate.classList.remove('s3-ut'); }]]);
    function neste() { if (!gaar) return; if (i >= steg.length) i = 0; var s = steg[i]; t = setTimeout(function () { t = null; i++; s[1](); neste(); }, s[0]); }
    function styr() {
      var skal = synlig && !document.hidden && !rm.matches;
      if (skal && !gaar) { gaar = true; neste(); }
      else if (!skal && gaar) { gaar = false; if (t) { clearTimeout(t); t = null; } }
    }
    var s = { styr: styr, gaar: function () { return gaar; }, steg: function () { return i; }, lysbilde: lys.indexOf(o.fig.closest('.p-lys')),
      ferdig: function () { gaar = false; if (t) { clearTimeout(t); t = null; } straks(o.ferdig); o.flate.classList.remove('s3-ut'); },
      start: function () { straks(o.nullstill); o.flate.classList.remove('s3-ut'); i = 0; } };
    if (rm.matches || !('IntersectionObserver' in window)) straks(o.ferdig);
    else { straks(o.nullstill); new IntersectionObserver(function (es) { synlig = es[0].intersectionRatio >= .6; styr(); }, { threshold: [0, .6, 1] }).observe(o.fig); }
    spillere.push(s); return s;
  }
  document.addEventListener('visibilitychange', function () { spillere.forEach(function (s) { s.styr(); }); });
  if (rm.addEventListener) rm.addEventListener('change', function () { spillere.forEach(function (s) { if (rm.matches) s.ferdig(); else { s.start(); s.styr(); } }); });
  function klokke(fig, tekst) { var st = fig.querySelector('.status'); if (st && st.firstChild && st.firstChild.nodeType === 3 && st.firstChild.nodeValue !== tekst) st.firstChild.nodeValue = tekst; }

  // Bildene i mobilene lastes ikke før seksjonen nærmer seg vinduet (600 px unna): de står med data-src til da.
  var lastet = null;
  function lastBilder() {
    if (lastet) return lastet;
    lastet = Promise.all([].map.call(sek.querySelectorAll('img[data-src]'), function (b) {
      return new Promise(function (ok) { b.onload = b.onerror = ok; b.src = b.getAttribute('data-src'); b.removeAttribute('data-src'); });
    }));
    return lastet;
  }
  if ('IntersectionObserver' in window) { var lo = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { lo.disconnect(); lastBilder(); } }, { rootMargin: '600px 0px' }); lo.observe(sek); }
  else lastBilder();

  // ── Lysbilde 1: bookingsiden. Skjermbilder av den ekte v2-siden (sjekk/seksjon3-booking.mjs → booking/ + booking-data.js),
  //    ett per steg, i hele sidens høyde. Fire «sider» glir sideveis som i den ekte flyten (forside, dato og tid, opplysninger,
  //    kvittering); innen en side byttes bildet når noe velges, og siden glir oppover der den må rulles. Før hvert trykk vises
  //    en trykkring der det trykkes. Navn og nummer skrives inn tegn for tegn (tekst lagt over det tomme feltet). ──
  (function () {
    var fig = sek.querySelector('.s3-booking'), D = window.bhqS3Booking; if (!fig || !D) return;
    var flate = fig.querySelector('.s3-flate'), VH = D.vindu;
    var SIDER = [['1-forside', '2-valgt'], ['3-dato', '4-dag', '5-tid'], ['6-skjema', '7-utfylt'], ['8-kvittering']];
    var html = SIDER.map(function (navn) {
      return '<div class="bk-side"><div class="bk-rull">' + navn.map(function (n, i) { var b = D.bilder[n];
        return '<img' + (i === 0 ? ' class="vis"' : '') + ' data-src="seksjon3/booking/' + b.fil + '" width="' + D.bredde + '" height="' + b.h + '" alt="" decoding="async">'; }).join('') + '</div></div>';
    }).join('');
    flate.insertAdjacentHTML('afterbegin', html + '<i class="bk-ring"></i>');
    var sider = [].slice.call(flate.querySelectorAll('.bk-side')), rull = sider.map(function (s) { return s.firstChild; }), ring = flate.querySelector('.bk-ring'), ruller = [0, 0, 0, 0];
    // Feltene i skjemaet: en flate over innsiden av feltet (dekker plassholderen) med teksten, ett tegn per <i>.
    var skriv = ['navn', 'tlf'].map(function (k) { var f = D.felt[k], e = document.createElement('span'); e.className = 'bk-skriv';
      e.style.cssText = 'left:' + (f.x + f.kant) + 'px;top:' + (f.y + f.kant) + 'px;width:' + (f.w - 2 * f.kant) + 'px;height:' + (f.h - 2 * f.kant) + 'px;padding-left:' + (f.innrykk - f.kant) + 'px;border-radius:' + (f.radius - f.kant) + 'px;background:' + f.bakgrunn + ';color:' + f.farge + ';font-size:' + f.skrift + 'px;font-weight:' + f.vekt;
      e.innerHTML = f.verdi.split('').map(function (c, n) { return '<i style="--n:' + n + '">' + (c === ' ' ? '&nbsp;' : c) + '</i>'; }).join('');
      rull[2].appendChild(e); return e; });
    function side(n) { sider.forEach(function (s, i) { s.classList.toggle('forbi', i < n); s.classList.toggle('venter', i > n); }); }
    function bilde(s, n) { [].forEach.call(rull[s].querySelectorAll('img'), function (b, i) { b.classList.toggle('vis', i === n); }); }
    function rullTil(s, y) { ruller[s] = y; rull[s].style.transform = y ? 'translateY(' + (-y) + 'px)' : ''; }
    function bunn(navn) { return Math.max(0, D.bilder[navn].h - VH); }
    function trykk(s, r) {   // ringen midt på det som trykkes (r er i sidens piksler; siden kan være rullet)
      var x = r.x + r.w / 2 - 22, y = r.y + r.h / 2 - 22 - ruller[s], t = 'translate(' + x + 'px,' + y + 'px) ';
      if (ring.animate) ring.animate([{ opacity: 0, transform: t + 'scale(.45)' }, { opacity: 1, transform: t + 'scale(1)', offset: .4 }, { opacity: 0, transform: t + 'scale(1.3)' }], { duration: 650, easing: 'ease-out' });
    }
    function start() { side(0); [0, 1, 2, 3].forEach(function (s) { bilde(s, 0); rullTil(s, 0); }); skriv.forEach(function (e) { e.classList.remove('skriver', 'ferdig'); }); }
    var T = D.trykk, R = 430;   // R: fra ringen vises til det som ble trykket, skjer
    lagSpiller({ fig: fig, flate: flate, nullstill: start,
      ferdig: function () { start(); side(3); },
      steg: [
        [1500, function () { trykk(0, T.skinfade); }], [R, function () { bilde(0, 1); }],                       // Skinfade velges
        [900, function () { rullTil(0, bunn('2-valgt')); }],                                                   // ned til knappen
        [1200, function () { trykk(0, T.velgDato); }], [R, function () { side(1); }],                          // «Velg dato og tid»
        [1700, function () { trykk(1, T.dag); }], [R, function () { bilde(1, 1); }],                           // mandag 28. sep
        [600, function () { rullTil(1, bunn('4-dag')); }],                                                     // ned til klokkeslettene
        [1400, function () { trykk(1, T.tid); }], [R, function () { bilde(1, 2); }],                           // kl. 11:00
        [1300, function () { trykk(1, T.opplysninger); }], [R, function () { side(2); }],                      // «Opplysninger»
        [1300, function () { skriv[0].classList.add('skriver'); }],                                            // navnet skrives
        [1200, function () { skriv[1].classList.add('skriver'); }],                                            // nummeret skrives
        [1600, function () { bilde(2, 1); skriv.forEach(function (e) { e.classList.add('ferdig'); }); rullTil(2, 110); }],
        [1300, function () { trykk(2, T.send); }], [R, function () { side(3); }],                              // «Bekreft time»
        [2400, function () {}]                                                                                  // «Timen er bekreftet»
      ] });
  })();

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
  window.bhqS3 = { gaaTil: gaaTil, aktiv: function () { return aktiv; }, klar: lastBilder,
    ferdig: function () { spillere.forEach(function (s) { s.ferdig(); }); },
    tilstand: function () { return spillere.map(function (s) { return { lysbilde: s.lysbilde, gaar: s.gaar(), steg: s.steg() }; }); } };
})();

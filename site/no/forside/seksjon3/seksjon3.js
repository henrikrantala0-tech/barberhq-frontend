// seksjon3.js — SEKSJON 3 «PRODUKTET» (utkast 07.12.2026). Hører til seksjon3.css og markupen i index.html. Lastes etter telefon.js.
//  1. KARUSELLEN (under 1000 px): CSS scroll-snap gjør sveipet; scriptet finner bare hvilket lysbilde som står i midten og
//     oppdaterer fanene og teksten. Fanene kan trykkes og styres med piltaster. Ingen automatisk rotasjon. Fra 1000 px står
//     alle tre side om side og karusellen gjør ingenting.
//  2. AVSPILLEREN: hvert lysbilde har en liste med steg ([ventetid i ms, funksjon]) som bare setter klasser/transform/opacity.
//     Den spiller når mobilen synes (minst 60 % av den i vinduet), står på pause ellers, og går i løkke: etter siste steg
//     1,5 s pause, så tilbake til første tilstand (tilbake()).
//     · Under 1000 px spiller bare lysbildet i midten av karusellen, og det går i løkke for seg selv.
//     · Fra 1000 px spiller de ETTER TUR: booking → oversikt → SMS → booking … Bare én om gangen; den neste starter når den
//       forrige er ferdig og tilbake på første tilstand. De to som venter står stille, dempet (CSS: .tur/.spiller), på første
//       tilstand — eller på lysbildets ventetilstand (hvile) der første tilstand er tom: SMS-mobilen venter med påminnelsen
//       inne, og starter fra tom samtale når det blir dens tur.
//     BRUKEREN BYTTER SELV, når som helst: i karusellen med sveip eller fanene (lysbildet som forlates settes til start når det
//     er ute av syne, så det nye alltid starter forfra); på PC med klikk på en mobil eller teksten under, eller Tab + Enter
//     (den får turen med en gang, og turen fortsetter derfra). Karusellen bytter aldri av seg selv.
//     · Ved prefers-reduced-motion spilles ingenting: alle tre viser sluttilstanden i full styrke.
//     MOBILEN ER ALDRI TOM: en avspiller starter ikke før innholdet er lastet (klar), og første tilstand står i mobilen fra
//     start. Tilbake til start skjer ved at første tilstand legges OVER det som står (toner eller glir inn) — innholdet tones
//     aldri ut til en tom skjerm. tilbake() har sin egen klokke og fullføres selv om avspilleren settes på pause underveis.
(function () {
  var sek = document.getElementById('produkt'); if (!sek) return;
  var kar = document.getElementById('pKar'), lys = [].slice.call(kar.querySelectorAll('.p-lys')),
    faner = [].slice.call(sek.querySelectorAll('.p-faner [role="tab"]')), tekster = [].slice.call(sek.querySelectorAll('.p-tekst'));
  var pc = window.matchMedia('(min-width:1000px)'), rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var spillere = [], tur = 0;   // tur: lysbildet som spiller på PC

  // ── 1. Karusellen ──
  var aktiv = -1, laastTil = 0, venter = false;
  function settAktiv(i) {
    if (i === aktiv) return; var forrige = aktiv; aktiv = i;
    faner.forEach(function (f, n) { f.setAttribute('aria-selected', n === i ? 'true' : 'false'); f.tabIndex = n === i ? 0 : -1; });
    tekster.forEach(function (t, n) { t.classList.toggle('vis', n === i); });
    lys.forEach(function (l, n) { l.classList.toggle('aktiv', n === i); });
    // Brukeren bytter når som helst, også midt i en animasjon: lysbildet som forlates settes tilbake til start når det er
    // ute av syne (ikke mens det glir ut), så det starter forfra neste gang det kommer i midten.
    if (!pc.matches) { spillere.forEach(function (s) { if (s.lysbilde === i) s.inn(); else if (s.lysbilde === forrige) s.ut(); }); styrAlle(); }
  }
  function midten() {   // lysbildet med midten nærmest midten av karusellen
    var m = kar.scrollLeft + kar.clientWidth / 2, best = 0, minst = 1e9;
    lys.forEach(function (l, n) { var a = Math.abs(l.offsetLeft + l.offsetWidth / 2 - m); if (a < minst) { minst = a; best = n; } });
    return best;
  }
  function gaaTil(i, straksNaa) {
    var l = lys[i]; settAktiv(i); laastTil = Date.now() + 700;   // mens den glir dit, skal ikke fanene blinke innom lysbildet imellom
    kar.scrollTo({ left: l.offsetLeft - (kar.clientWidth - l.offsetWidth) / 2, behavior: straksNaa || rm.matches ? 'auto' : 'smooth' });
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

  // ── 2. Avspilleren ──
  function etterTur() { return pc.matches && !rm.matches; }
  // Merk hvem som har turen (bare PC med bevegelse): .tur på seksjonen, .spiller på lysbildet og teksten under.
  function merk() {
    var paa = etterTur(); sek.classList.toggle('tur', paa);
    lys.forEach(function (l, n) { l.classList.toggle('spiller', paa && n === tur);
      // Når de spiller etter tur, er hver mobil en knapp (klikk, eller Tab + Enter): den får turen med en gang.
      if (paa) { l.setAttribute('role', 'button'); l.tabIndex = 0; l.setAttribute('aria-pressed', n === tur ? 'true' : 'false'); }
      else { l.setAttribute('role', 'tabpanel'); l.removeAttribute('tabindex'); l.removeAttribute('aria-pressed'); } });
    tekster.forEach(function (t, n) { t.classList.toggle('spiller', paa && n === tur); });
  }
  // PC: brukeren velger selv. Et klikk på en mobil eller teksten under (eller Enter/mellomrom på mobilen) gir den turen med en
  // gang, fra start; de andre går til ventetilstanden, og turen fortsetter derfra. Den som alt spiller, røres ikke.
  function velg(n) { if (!etterTur() || n === tur || !spillere.some(function (s) { return s.lysbilde === n; })) return; forfra(n); }
  lys.forEach(function (l, n) {
    l.addEventListener('click', function () { velg(n); });
    l.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === l && etterTur()) { e.preventDefault(); velg(n); } });
  });
  tekster.forEach(function (t, n) { t.addEventListener('click', function () { velg(n); }); });
  function nesteTur(fra) {   // neste lysbilde som har en avspiller (klonen i lysbilde 2 kan mangle hvis den ikke er hentet)
    var finnes = spillere.map(function (s) { return s.lysbilde; }).sort(), etter = finnes.filter(function (n) { return n > fra; });
    return etter.length ? etter[0] : finnes[0];
  }
  function styrAlle() { spillere.forEach(function (s) { s.styr(); }); }
  // Sett en tilstand UTEN overganger (.s3-straks slår dem av mens tilstanden settes), så ingenting glir på plass.
  function straks(flate, fn) { flate.classList.add('s3-straks'); fn(); void flate.offsetWidth; flate.classList.remove('s3-straks'); }
  // o = { fig, flate, steg: [[ms, fn], …], nullstill() (første tilstand), ferdig() (sluttilstanden),
  //       tilbake(vent, ferdig, tilHvile) (overgangen fra sluttilstanden til første tilstand — eller til ventetilstanden når
  //       tilHvile er sann; vent(ms, fn) er avspillerens klokke),
  //       hvile() (valgfritt: ventetilstanden på PC mens lysbildet venter på tur; uten den brukes første tilstand),
  //       klar (valgfritt: et løfte — avspilleren starter ikke før det er oppfylt) }
  function lagSpiller(o) {
    var i = 0, t = null, tb = null, gaar = false, synlig = false, bytter = false, hviler = false, klar = !o.klar, s;
    var forhold = 0, tilStartUte = false;   // hvor mye av mobilen som synes (0–1), og om den skal settes til start når den er ute av syne
    // Vente på tur: ventetilstanden hvis lysbildet har en og det spilles etter tur (PC), ellers første tilstand.
    function tilVent() { var h = etterTur() && o.hvile; straks(o.flate, h || o.nullstill); hviler = !!h; }
    function neste() {
      if (!gaar) return;
      if (i >= o.steg.length) {   // ferdig: 1,5 s pause, så tilbake til første tilstand — og på PC går turen videre
        t = setTimeout(function () { t = null; gaar = false; bytter = true; var tilHvile = etterTur() && !!o.hvile;
          o.tilbake(function (ms, fn) { tb = setTimeout(function () { tb = null; fn(); }, ms); }, function () {
            bytter = false; i = 0; hviler = tilHvile;
            if (etterTur()) { tur = nesteTur(s.lysbilde); merk(); styrAlle(); } else styr();
          }, tilHvile); }, 1500);
        return;
      }
      var st = o.steg[i]; t = setTimeout(function () { t = null; i++; st[1](); neste(); }, st[0]);
    }
    function stopp() { gaar = false; if (t) { clearTimeout(t); t = null; } }
    function avbryt() { stopp(); if (tb) { clearTimeout(tb); tb = null; } bytter = false; }
    function styr() {
      // Bare én spiller om gangen: den som har turen (PC), eller lysbildet i midten av karusellen (mobil og nettbrett).
      var skal = klar && !bytter && synlig && !document.hidden && !rm.matches && (etterTur() ? tur : aktiv) === s.lysbilde;
      if (skal && !gaar) { if (hviler) { hviler = false; o.nullstill(); }   // fra ventetilstanden til første tilstand, med overgang
        gaar = true; neste(); } else if (!skal && gaar) stopp();
    }
    s = { styr: styr, gaar: function () { return gaar; }, steg: function () { return i; }, lysbilde: lys.indexOf(o.fig.closest('.p-lys')),
      ferdig: function () { avbryt(); hviler = false; tilStartUte = false; straks(o.flate, o.ferdig); },
      start: function () { avbryt(); i = 0; tilStartUte = false; tilVent(); },
      // Karusellen: ut() når lysbildet forlates — tilbake til start med en gang hvis det alt er ute av syne (under 25 %
      // synlig), ellers når det kommer dit. inn() når det blir aktivt: rakk det ikke å gå ut (nettbrett, der naboen synes
      // godt, eller et sveip som ble angret), settes det til start nå — det nye lysbildet starter alltid forfra.
      ut: function () { if (rm.matches) return; if (forhold < .25) s.start(); else tilStartUte = true; },
      inn: function () { if (tilStartUte) s.start(); } };
    if (rm.matches || !('IntersectionObserver' in window)) straks(o.flate, o.ferdig);
    else { tilVent(); new IntersectionObserver(function (es) { forhold = es[0].intersectionRatio; synlig = forhold >= .6;
      if (tilStartUte && forhold < .25) s.start(); styr(); }, { threshold: [0, .25, .6, 1] }).observe(o.fig); }
    if (o.klar) o.klar.then(function () { klar = true; styr(); });
    spillere.push(s); return s;
  }
  // Start forfra: alle på første tilstand (eller sluttilstanden ved redusert bevegelse), turen til lysbilde n.
  function forfra(n) {
    spillere.forEach(function (s) { if (rm.matches) s.ferdig(); else s.start(); });
    tur = n || 0; merk(); styrAlle();
  }
  function oppsett() {   // PC: ingen karusell — den skal ikke kunne fokuseres. Mobil/nettbrett: lysbildet i midten er aktivt.
    if (pc.matches) { kar.removeAttribute('tabindex'); lys.forEach(function (l) { l.classList.add('aktiv'); }); aktiv = -1; }
    else { kar.tabIndex = 0; var i = midten(); aktiv = -1; settAktiv(i); }
    forfra(0);
  }
  document.addEventListener('visibilitychange', styrAlle);
  if (rm.addEventListener) rm.addEventListener('change', function () { forfra(0); });
  if (pc.addEventListener) pc.addEventListener('change', oppsett);
  function klokke(fig, tekst) { var st = fig.querySelector('.status'); if (st && st.firstChild && st.firstChild.nodeType === 3 && st.firstChild.nodeValue !== tekst) st.firstChild.nodeValue = tekst; }

  // Bildene i mobilene hentes først når seksjonen nærmer seg vinduet (600 px unna): de står med data-src til da.
  // bilderKlar oppfylles når alle er lastet (eller har feilet) — avspilleren til lysbilde 1 venter på den.
  var lastet = null, bilderFerdig, bilderKlar = new Promise(function (ok) { bilderFerdig = ok; });
  function lastBilder() {
    if (lastet) return lastet;
    lastet = Promise.all([].map.call(sek.querySelectorAll('img'), function (b) {
      return new Promise(function (ok) {
        var kilde = b.getAttribute('data-src'); if (!kilde && b.complete) return ok();
        b.addEventListener('load', ok); b.addEventListener('error', ok);
        if (kilde) { b.src = kilde; b.removeAttribute('data-src'); } else b.loading = 'eager';
      });
    })).then(bilderFerdig);
    return lastet;
  }
  // Dashbordklonen (seksjon3/dashklon.js, ca. 44 KB) hentes på samme tidspunkt, som et eget script.
  var klonLastet = null, vedKlon = null;
  function lastKlon() {
    if (klonLastet) return klonLastet;
    klonLastet = new Promise(function (ok) {
      if (!vedKlon) return ok();
      var s = document.createElement('script'); s.src = 'forside/seksjon3/dashklon.js';
      s.onload = function () { try { vedKlon(window.bhqS3Klon); } finally { ok(); } }; s.onerror = ok; document.head.appendChild(s);
    });
    return klonLastet;
  }

  // ── Lysbilde 1: bookingsiden. Skjermbilder av den ekte v2-siden i mørk modus med gull (tools/forside/booking-bilder.mjs → booking/
  //    + booking-data.js), ett per steg, i hele sidens høyde. Fire «sider» glir sideveis som i den ekte flyten (forside, dato og
  //    tid, opplysninger, kvittering); innen en side byttes bildet når noe velges, og siden glir oppover der den må rulles.
  //    Navn og nummer skrives inn tegn for tegn (tekst lagt over det tomme feltet).
  //    Forsiden står i mobilen fra start: først en bitte liten forhåndsvisning (data-URI i booking-data.js), så det ekte
  //    bildet — det eneste som lastes med nettleserens egen lazy-lasting. Resten hentes når seksjonen nærmer seg. ──
  (function () {
    var fig = sek.querySelector('.s3-booking'), D = window.bhqS3Booking; if (!fig || !D) return;
    var flate = fig.querySelector('.s3-flate'), VH = D.vindu;
    flate.style.setProperty('--bk-bg', D.sideBakgrunn); fig.style.setProperty('--sb', D.sideBakgrunn);   // sidens egen bakgrunn, også i statuslinja
    var SIDER = [['1-forside', '2-valgt'], ['3-dato', '4-dag', '5-tid'], ['6-skjema', '7-utfylt'], ['8-kvittering']];
    var html = SIDER.map(function (navn, s) {
      return '<div class="bk-side"><div class="bk-rull">' + navn.map(function (n, i) { var b = D.bilder[n], forst = s === 0 && i === 0;
        return '<img' + (i === 0 ? ' class="vis"' : '') + (forst ? ' src' : ' data-src') + '="forside/seksjon3/booking/' + b.fil + '"' + (forst ? ' loading="lazy"' : '') + ' width="' + D.bredde + '" height="' + b.h + '" alt="" decoding="async">'; }).join('') + '</div></div>';
    }).join('');
    flate.insertAdjacentHTML('afterbegin', html);
    var sider = [].slice.call(flate.querySelectorAll('.bk-side')), rull = sider.map(function (s) { return s.firstChild; }), forste = rull[0].firstChild;
    // Forhåndsvisningen ligger bak forsiden til det ekte bildet er lastet (så tas den bort, ellers skinner den gjennom når bildene byttes).
    function utenForhaand() { sider[0].style.backgroundImage = ''; }
    if (!(forste.complete && forste.naturalWidth)) { sider[0].style.backgroundImage = 'url(' + D.forhaand + ')'; forste.addEventListener('load', utenForhaand); }
    // Feltene i skjemaet: en flate over innsiden av feltet (dekker plassholderen) med teksten, ett tegn per <i>.
    var skriv = ['navn', 'tlf'].map(function (k) { var f = D.felt[k], e = document.createElement('span'); e.className = 'bk-skriv';
      e.style.cssText = 'left:' + (f.x + f.kant) + 'px;top:' + (f.y + f.kant) + 'px;width:' + (f.w - 2 * f.kant) + 'px;height:' + (f.h - 2 * f.kant) + 'px;padding-left:' + (f.innrykk - f.kant) + 'px;border-radius:' + (f.radius - f.kant) + 'px;background:' + f.bakgrunn + ';color:' + f.farge + ';font-size:' + f.skrift + 'px;font-weight:' + f.vekt;
      e.innerHTML = f.verdi.split('').map(function (c, n) { return '<i style="--n:' + n + '">' + (c === ' ' ? '&nbsp;' : c) + '</i>'; }).join('');
      rull[2].appendChild(e); return e; });
    function side(n) { sider.forEach(function (s, i) { s.classList.toggle('forbi', i < n); s.classList.toggle('venter', i > n); }); }
    function bilde(s, n) { [].forEach.call(rull[s].querySelectorAll('img'), function (b, i) { b.classList.toggle('vis', i === n); }); }
    function rullTil(s, y) { rull[s].style.transform = y ? 'translateY(' + (-y) + 'px)' : ''; }
    function bunn(navn) { return Math.max(0, D.bilder[navn].h - VH); }
    function start() { sider[0].classList.remove('tilbake', 'inn'); side(0); [0, 1, 2, 3].forEach(function (s) { bilde(s, 0); rullTil(s, 0); }); skriv.forEach(function (e) { e.classList.remove('skriver', 'ferdig'); }); }
    lagSpiller({ fig: fig, flate: flate, klar: bilderKlar, nullstill: start,
      ferdig: function () { start(); side(3); },
      // Tilbake: forsiden tones inn OVER kvitteringen, og resten settes tilbake under den.
      tilbake: function (vent, ferdig) {
        straks(flate, function () { bilde(0, 0); rullTil(0, 0); sider[0].classList.add('tilbake'); });
        sider[0].classList.add('inn');
        vent(480, function () { straks(flate, start); ferdig(); });
      },
      steg: [
        [1700, function () { bilde(0, 1); }],                                                                  // Skinfade velges
        [1000, function () { rullTil(0, bunn('2-valgt')); }],                                                  // ned til knappen
        [1600, function () { side(1); }],                                                                      // «Velg dato og tid»
        [1900, function () { bilde(1, 1); }],                                                                  // mandag 28. sep
        [700, function () { rullTil(1, bunn('4-dag')); }],                                                     // ned til klokkeslettene
        [1700, function () { bilde(1, 2); }],                                                                  // kl. 11:00
        [1600, function () { side(2); }],                                                                      // «Opplysninger»
        [1300, function () { skriv[0].classList.add('skriver'); }],                                            // navnet skrives
        [1200, function () { skriv[1].classList.add('skriver'); }],                                            // nummeret skrives
        [1600, function () { bilde(2, 1); skriv.forEach(function (e) { e.classList.add('ferdig'); }); rullTil(2, 110); }],
        [1700, function () { side(3); }],                                                                      // «Bekreft time»
        [2400, function () {}]                                                                                  // «Timen er bekreftet»
      ] });
  })();

  // ── Lysbilde 2: dashbordet. En HTML-klon av det ekte dashbordet (tools/forside/dashklon.mjs → dashklon.js) i en skyggerot.
  //    Kalenderen mandag 28. sep kl. 08:15 med fire timer → to nye timer popper inn i de ledige lukene → kalenderen lukkes og
  //    klokka hopper til 18:30 (Oversikt teller bare FULLFØRTE timer, så tallene kan ikke stige før timene er over) → Oversikt
  //    ruller ned til nøkkeltallene → dagens stolpe vokser mens Kunder og omsetning teller opp i samme takt (de seks timene).
  //    Stolpen vokser uten å strekke gradienten: en luke (.s3-luke) glir opp mens stolpen inni glir like mye ned, så stolpen
  //    står stille i grafen og bare mer av den kommer til syne. Bare transform og opacity.
  //    Avspilleren lages først når klonen er hentet; til da er mobilen mørk som dashbordet. ──
  (function () {
    var fig = sek.querySelector('.s3-dash'); if (!fig) return;
    var flate = fig.querySelector('.s3-flate'), vert = flate.querySelector('.dk-vert');
    var EKSTRA = '[data-s3-rull]{transition:transform 1.2s cubic-bezier(.4,0,.2,1)}' +
      '#calOverlay{transition:transform .6s cubic-bezier(.4,0,.2,1),opacity .5s}#calOverlay.s3-lukket{transform:translateY(100%);opacity:0}' +
      '[data-s3^="ny"]{transition:transform .5s cubic-bezier(.2,1.3,.4,1),opacity .25s}[data-s3^="ny"].s3-skjult{opacity:0;transform:scale(.72)}' +
      '.s3-klipp{position:relative;overflow:hidden}.s3-luke{position:absolute;inset:0;overflow:hidden;border-radius:3px 3px 0 0}.s3-luke>.stolpe{width:100%;max-width:none;height:100%!important}' +
      '.s3-straks,.s3-straks *{transition:none!important}';
    vedKlon = function (K) {
      if (!K) return;
      var M = K.meta, rot = K.monter(vert, EKSTRA), topp = rot.querySelector('.kl-html');
      flate.style.background = M.navBakgrunn || '#0a0a0a'; fig.style.setProperty('--sb', M.sideBakgrunn || '#0a0a0a');   // sonen under bunnmenyen og statuslinja
      var kal = rot.getElementById('calOverlay'), nye = [rot.querySelector('[data-s3="ny1"]'), rot.querySelector('[data-s3="ny2"]')], ant = rot.querySelector('[data-s3="ant"]'),
        rull = [].slice.call(rot.querySelectorAll('[data-s3-rull]')), kunder = rot.getElementById('kpiCount'), oms = rot.getElementById('estRevValue'),
        stolpe = rot.querySelector('#chartBars .cbar-col.idag .stolpe'), hoyde = stolpe.offsetHeight, klipp = document.createElement('div'), luke = document.createElement('div'), raf = 0;
      klipp.className = 'cbar-bar s3-klipp'; klipp.style.height = hoyde + 'px'; luke.className = 's3-luke';
      stolpe.parentNode.insertBefore(klipp, stolpe); klipp.appendChild(luke); luke.appendChild(stolpe);
      function vokst(p) {   // p 0–1: hvor mye av dagens stolpe som synes, og tallene i samme takt
        var d = Math.round((1 - p) * hoyde * 10) / 10;
        luke.style.transform = d ? 'translateY(' + d + 'px)' : ''; stolpe.style.transform = d ? 'translateY(' + (-d) + 'px)' : '';
        kunder.textContent = M.tall.kunderFra + Math.round(p * M.tall.mandagKunder);
        oms.textContent = (M.tall.omsFra + Math.round(p * M.tall.mandagKr)).toLocaleString('no-NO');
      }
      function voks(ms) { var t0 = performance.now(); cancelAnimationFrame(raf);
        (function bilde(naa) { var x = Math.min(1, (naa - t0) / ms), p = x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; vokst(p); if (x < 1) raf = requestAnimationFrame(bilde); })(t0); }
      function nyeInne(n) { nye.forEach(function (e, i) { e.classList.toggle('s3-skjult', i >= n); }); ant.textContent = M.antall.fra + n; }
      function sett(n, lukket, rullet, p) {
        cancelAnimationFrame(raf); nyeInne(n);
        kal.classList.toggle('s3-lukket', lukket); klokke(fig, lukket ? M.klokke.oversikt : M.klokke.kalender);
        rull.forEach(function (e) { e.style.transform = rullet ? 'translateY(' + (-M.rullY) + 'px)' : ''; }); vokst(p);
      }
      function straksI(fn) { straks(topp, fn); }   // .s3-straks må stå INNE i skyggeroten for å virke på klonen
      lagSpiller({ fig: fig, flate: flate,
        nullstill: function () { straksI(function () { sett(0, false, false, 0); }); },
        ferdig: function () { straksI(function () { sett(2, true, true, 1); }); },
        // Tilbake: kalenderen (med de fire timene fra morgenen) glir opp over Oversikt, som når den åpnes; resten settes tilbake under den.
        tilbake: function (vent, ferdig) {
          cancelAnimationFrame(raf); straksI(function () { nyeInne(0); });
          kal.classList.remove('s3-lukket'); klokke(fig, M.klokke.kalender);
          vent(680, function () { straksI(function () { sett(0, false, false, 0); }); ferdig(); });
        },
        steg: [
          [1700, function () { sett(1, false, false, 0); }],          // første nye time popper inn
          [1500, function () { sett(2, false, false, 0); }],          // andre nye time
          [2000, function () { sett(2, true, false, 0); }],           // kalenderen lukkes, klokka hopper til 18:30
          [1100, function () { sett(2, true, true, 0); }],            // ned til nøkkeltallene
          [1500, function () { voks(1700); }],                        // dagens stolpe vokser, tallene teller opp
          [3400, function () {}]
        ] });
      merk(); styrAlle();
    };
  })();

  // ── Lysbilde 3: SMS. Påminnelsen til Marcus kommer inn (søndag 19:00), så glir det over til Jonas sin telefon, der
  //    rebooking-meldingen kommer inn. Første tilstand er en tom samtale, så mens mobilen venter på tur (PC) står den med
  //    påminnelsen inne (hvile) — aldri en tom skjerm. Når det blir dens tur, tones meldingen ut og kommer inn på nytt. ──
  (function () {
    var fig = sek.querySelector('.s3-sms'); if (!fig) return;
    var flate = fig.querySelector('.s3-flate'), chat = [].slice.call(flate.querySelectorAll('.sms-chat'));
    var del = function (c) { return [].slice.call(c.querySelectorAll('.sms-merke,.sms-boble')); };
    function vis(c, ja) { del(c).forEach(function (e) { e.classList.toggle('skjult', !ja); }); }
    function plass(n) { chat[0].classList.remove('tilbake', 'inn'); chat[0].classList.toggle('forbi', n === 1); chat[1].classList.toggle('venter', n === 0); klokke(fig, chat[n].getAttribute('data-klokke')); }
    function start() { plass(0); vis(chat[0], false); vis(chat[1], false); }
    function hvile() { plass(0); vis(chat[0], true); vis(chat[1], false); }   // ventetilstanden: påminnelsen til Marcus står inne
    lagSpiller({ fig: fig, flate: flate, nullstill: start, hvile: hvile,
      ferdig: function () { plass(1); vis(chat[0], true); vis(chat[1], true); },
      // Tilbake: den første samtalen tones inn OVER den andre — uten melding når løkka fortsetter (mobil), med påminnelsen
      // inne når mobilen skal vente på tur (PC).
      tilbake: function (vent, ferdig, tilHvile) {
        straks(flate, function () { vis(chat[0], !!tilHvile); chat[0].classList.add('tilbake'); });
        chat[0].classList.add('inn'); klokke(fig, chat[0].getAttribute('data-klokke'));
        vent(480, function () { straks(flate, tilHvile ? hvile : start); ferdig(); });
      },
      steg: [[900, function () { vis(chat[0], true); }], [3400, function () { plass(1); }], [1000, function () { vis(chat[1], true); }], [2600, function () {}]] });
  })();

  oppsett();

  // Bildene og klonen hentes når seksjonen er 600 px fra vinduet.
  function lastAlt() { lastBilder(); lastKlon(); }
  if ('IntersectionObserver' in window) { var lo = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { lo.disconnect(); lastAlt(); } }, { rootMargin: '600px 0px' }); lo.observe(sek); }
  else lastAlt();

  // Bare for utkastet (skjermbilder og tester).
  window.bhqS3 = { gaaTil: gaaTil, aktiv: function () { return aktiv; }, klar: function () { return Promise.all([lastBilder(), lastKlon()]); },
    tur: function () { return etterTur() ? tur : -1; },
    ferdig: function () { spillere.forEach(function (s) { s.ferdig(); }); },
    tilstand: function () { return spillere.map(function (s) { return { lysbilde: s.lysbilde, gaar: s.gaar(), steg: s.steg() }; }); } };
})();

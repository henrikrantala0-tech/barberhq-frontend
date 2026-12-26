/* funksjoner.html: «Følg én time». Én time (#timen) er med hele veien og skifter form:
   knappen på bookingsiden → varselet → plassen i kalenderen → stolpen → storyen → SMS-en → raden → kunden → stempelet → «Kom i gang gratis».

   Lerretet (.lerret) er position:sticky, og alt regnes ut fra scrollposisjonen: filmtiden t = uskru(scroll / U). Reload midt i en scene,
   scroll tilbake og ankerlenker blir derfor riktige av seg selv. Ingen biblioteker.
     K(element, { egenskap: [[t, verdi, kurve], …] })   egenskapene: x y z rx ry rz s sx sy (transform), o (opacity), w h r (px), ty (%), fn
   Billettene, stemplene, kortene og turen til knappen går på egen klokke (klokke): scrollen starter dem, og så fullfører de selv.
   Det eneste som huskes, er det den besøkende selv trykker på i stolpene (bruker). Da slutter pilen å styre.
   Avslutningen (#slutten) ligger i vanlig flyt etter lerretet, så footeren kommer rett etter siste linje på alle skjermer.
   Redusert bevegelse, uten JS og svært lave skjermer: scenene er vanlige seksjoner under hverandre (film.css). */
(function () {
  'use strict';
  var rot = document.documentElement, film = document.getElementById('film'), lerret = document.getElementById('lerret'), slutten = document.getElementById('slutten');
  if (!film || !lerret || !slutten) return;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var redusert = matchMedia('(prefers-reduced-motion: reduce)');
  var NAV = 69, SLUTT = 5.74, ANKER = 4.16;
  /* Hvor rolig filmen går på PC (Henrik 26.12.2026): scrollavstanden i ALLE scenene ganges med dette tallet. 1 = som på mobil. Gjelder bare bred skjerm med
     mus. Mobil og nettbrett (GROV) har alltid 1. Avslutningen etter filmen (t > SLUTT) er vanlig side og ganges ikke.
     Dagtellingen i rebooking har i tillegg sin egen avstand (REB_DAG). Dette er de eneste to stedene tempoet på PC settes. */
  var PC_ROLIG = 1.8, GROV = matchMedia('(pointer:coarse)').matches, PC = false;
  /* Tempoet: [til filmtid, px scroll på mobil, 1 = hvilepunkt]. I et hvilepunkt står teksten helt framme. Mellom to hvilepunkter ligger en kort
     overgang. Stopper siden midt i en overgang, legger filmen seg til ro i nærmeste hvilepunkt (hvil), så ingen stopp er uten tekst.
     Fram til START følger bildet fingeren hele veien, uten overganger og uten etterslep. Bare overskriften har egen klokke. På mobil er det de fire
     første scenene. På desktop bytter tekst og bilde side etter «Siden er din», og da trengs de korte overgangene. */
  var PX = 560, START, TAKT, TEMPO, FORST = [[.42, 300, 1], [.98, 390, 1], [1.10, 186, 1], [1.28, 85, 1], [1.46, 115, 1], [1.64, 70, 1], [2.13, 380, 1]], FORST_B = [[.42, 300, 1], [.98, 370, 1], [1.27, 90], [1.45, 225, 1], [1.80, 90], [2.13, 245, 1]],
    RESTEN = [[2.50, 95], [2.71, 75, 1], [2.95, 150, 1], [3.19, 85], [3.39, 230, 1], [3.62, 80], [3.77, 230, 1], [4.12, 90],
    [4.27, 225, 1], [4.52, 85], [4.70, 240, 1], [4.99, 90], [5.21, 245, 1], [5.45, 85], [SLUTT, 260, 1]];
  /* Dagtellingen i rebooking på PC: REB_DAG px scroll per dag, fra «1 dag før timen» til 35, uansett skjermhøyde. Den ligger i overgangen fra 3,77 til
     4,12, og resten av overgangen har samme tempo som ellers. Tellingen er et hvilepunkt, så tallet står på dagen man stopper på. Er den kommet til 35,
     går filmen alltid videre til SMS-en (2 = legg deg til ro framover). Mobil og nettbrett bruker RESTEN urørt. */
  var REB_DAG = 28, REB = [3.861, 4.02];
  function rebTakt() { var ut = []; RESTEN.forEach(function (q, i) { if (q[0] !== 4.12) { ut.push(q); return; } var fra = RESTEN[i - 1][0], p = q[1] / (q[0] - fra); ut.push([REB[0], (REB[0] - fra) * p], [REB[1], 36 * REB_DAG * PX / U, 1], [q[0], (q[0] - REB[1]) * p, 2]); }); return ut; }
  function settTakt(B) { START = B ? .98 : 2.13; TAKT = (B ? FORST_B : FORST).concat(PC ? rebTakt() : RESTEN); TEMPO = TAKT.map(function (q, i) { var fra = i ? TAKT[i - 1][0] : 0; return [fra, q[1] / PX / (q[0] - fra)]; }).concat([[SLUTT, 1 / (PC ? PC_ROLIG : 1)]]); }
  function hvil(t) { for (var i = 1; i < TAKT.length; i++) if (TAKT[i][2] === 2 && t > TAKT[i - 1][0] && t < TAKT[i][0]) return TAKT[i][0]; else if (!TAKT[i][2] && t > TAKT[i - 1][0] && t < TAKT[i][0]) return t - TAKT[i - 1][0] < TAKT[i][0] - t ? TAKT[i - 1][0] : TAKT[i][0]; return t; }
  function skru(t) { for (var s = 0, i = 0; i < TEMPO.length && t > TEMPO[i][0]; i++) s += (Math.min(t, i + 1 < TEMPO.length ? TEMPO[i + 1][0] : t) - TEMPO[i][0]) * TEMPO[i][1]; return s; }
  function uskru(s) { for (var i = 0; ; i++) { var l = i + 1 < TEMPO.length ? (TEMPO[i + 1][0] - TEMPO[i][0]) * TEMPO[i][1] : Infinity; if (s <= l) return TEMPO[i][0] + s / TEMPO[i][1]; s -= l; } }

  /* ---------- Innholdet i kalenderen, stolpene og stempelkortet (vises også uten film) ---------- */
  var F = { b: '#4d8bff', g: '#3ecf7e', y: '#f5d93a', o: '#e0844a' };
  var DAG = [[600, 645, 'Adrian', 'Skinfade + Skjegg', 'y'], [645, 675, 'Kristian', 'Saksklipp', 'g'], [675, 705, 'William', 'Skinfade', 'b'], [735, 765, 'Aksel', 'BarneKlipp', 'o'],
    [765, 795, 'Jakob', 'Saksklipp', 'g'], [795, 840, 'Theodor', 'Skinfade + Skjegg', 'y'], [840, 870, 'Noah', 'Saksklipp', 'g'], [870, 900, 'Isak', 'BarneKlipp', 'o'],
    [900, 930, 'Jonas', 'Skinfade', 'b'], [930, 975, 'Magnus', 'Skinfade + Skjegg', 'y'], [975, 1005, 'Elias', 'Saksklipp', 'g'], [1005, 1035, 'Oskar', 'Skinfade', 'b']];
  var JONAS = 8, PPM = 1.17, KTOPP = 92, KH = KTOPP + (1035 - 600) * PPM;
  // ALLE tallene i stolpene kommer herfra: [kunder, kroner, nye kunder] for 1.–29. januar 2027. Fredag 29. er dagen i kalenderen over.
  var DAGER = [[0, 0, 0], [5, 1899, 1], [0, 0, 0], [3, 1249, 0], [6, 2399, 1], [5, 1948, 1], [8, 3148, 2], [10, 3948, 2], [7, 2798, 2], [0, 0, 0],
    [4, 1549, 1], [7, 2749, 1], [5, 1899, 1], [9, 3648, 2], [11, 4397, 2], [8, 3148, 2], [0, 0, 0], [5, 1699, 1], [7, 2648, 2], [4, 1399, 1],
    [10, 3897, 2], [11, 4397, 3], [7, 2798, 2], [0, 0, 0], [4, 1549, 1], [8, 2998, 2], [6, 2298, 1], [9, 3547, 2], [12, 4746, 3]];
  var IDAG = 28, MAKS = 4746, PER = { uke: 22, '2uker': 15, maaned: 0 };   // første dag i hver periode. Alle slutter i dag, som i dashbordet.
  var ukedag = function (i) { return ['fre', 'lør', 'søn', 'man', 'tir', 'ons', 'tor'][i % 7]; }, dato = function (i) { return ('0' + (i + 1)).slice(-2) + '.01'; };
  function sum(p, k) { for (var s = 0, i = PER[p]; i <= IDAG; i++) s += DAGER[i][k]; return s; }
  var kl = function (m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); };
  var tusen = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0'); };
  var blkHtml = function (b) { return '<b>' + b[2] + '</b><time>' + kl(b[0]) + '–' + kl(b[1]) + '</time><span>' + b[3] + '</span>'; };
  var HAKE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
  var kal = $('#kal'), stempler = $('#stempler'), segs = $$('#segs button'), hud = $('#hud'), hudCaret = $('#hudCaret'), hudStrek = $('#hudStrek'), treff = $('#treff');
  (function bygg() {
    var h = '<div class="kal-topp"><span class="kal-dato">Fredag 29. jan</span><div class="kal-dager">' + ['MAN 25', 'TIR 26', 'ONS 27', 'TOR 28', 'FRE 29', 'LØR 30', 'SØN 31'].map(function (d) {
      var p = d.split(' '); return '<span' + (p[1] === '29' ? ' class="paa"' : '') + '>' + p[0] + '<b>' + p[1] + '</b></span>'; }).join('') + '</div></div>';
    for (var m = 600; m <= 1020; m += 60) h += '<span class="kal-kl" style="top:' + (KTOPP + (m - 600) * PPM) + 'px">' + kl(m) + '</span><span class="kal-linje" style="top:' + (KTOPP + (m - 600) * PPM) + 'px"></span>';
    DAG.forEach(function (b, i) { h += '<div class="blk" data-i="' + i + '" style="--b:' + F[b[4]] + ';top:' + (KTOPP + (b[0] - 600) * PPM) + 'px;height:' + ((b[1] - b[0]) * PPM - 2) + 'px">' + blkHtml(b) + '</div>'; });
    kal.innerHTML = h; kal.style.height = KH + 'px';
    for (var s = '', i = 0; i < 10; i++) s += '<div class="stp' + (i === 9 ? ' siste' : '') + '"><i>' + HAKE + '</i></div>';
    stempler.innerHTML = s;
  })();
  function settTekst(el, s) { if (el.textContent !== s) el.textContent = s; }
  function settTall(kunder, kr) { settTekst($('#tKunder'), String(Math.round(kunder))); settTekst($('#tKr'), tusen(kr)); }
  function settSeg(p) { segs.forEach(function (b) { var v = b.dataset.p === p ? 'true' : 'false'; if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); }); }
  // Boksen har samme innhold som i Oversikt (fillHud i dashboard.html)
  function fyllHud(i) { if (hud.dataset.i === String(i)) return; hud.dataset.i = i; var d = DAGER[i]; $('#hudDag').textContent = ukedag(i) + ' ' + dato(i); $('#hudKr').textContent = tusen(d[1]) + ' kr'; $('#hudKunder').textContent = '· ' + d[0] + (d[0] === 1 ? ' kunde' : ' kunder'); $('#hudNye').textContent = d[2] + ' nye'; $('#hudIgjen').textContent = (d[0] - d[2]) + ' gjengangere'; }

  /* ---------- Motoren ---------- */
  var E = { lin: function (p) { return p; }, io: function (p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }, s: function (p) { return p * p * (3 - 2 * p); },
    ut: function (p) { return 1 - Math.pow(1 - p, 3); }, inn: function (p) { return p * p * p; }, g: function (p) { return p * (1.5 - .5 * p); }, u: function (p) { return p * (1.75 - .75 * p); }, sprett: function (p) { var c = 1.5; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); } };
  var spor = [];
  function verdi(k, t) {
    if (t <= k[0][0]) return k[0][1]; var n = k.length - 1; if (t >= k[n][0]) return k[n][1];
    for (var i = 1; i <= n; i++) if (t < k[i][0]) { var a = k[i - 1], b = k[i], p = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * (E[b[2]] || E.s)(p); }
    return k[n][1];
  }
  var TR = ['x', 'y', 'z', 'rx', 'ry', 'rz', 's', 'sx', 'sy', 'ty'];
  function K(el, p, valg) {
    if (!el) return; var a = Infinity, b = -Infinity, tr = [];
    for (var n in p) { if (n === 'fn') continue; a = Math.min(a, p[n][0][0]); b = Math.max(b, p[n][p[n].length - 1][0]); if (TR.indexOf(n) >= 0) tr.push(n); }
    spor.push({ el: el, p: p, a: a, b: b, tr: tr, skjul: !(valg && valg.synlig), kl: valg && valg.kl, alltid: valg && valg.alltid, sist: {}, forrige: null });
  }
  /* Klokker: en bevegelse som først har startet, skal alltid bli ferdig, uansett hvor den besøkende stopper. Scrollen bestemmer bare OM den har
     startet (t >= naar). Da går p fra 0 til 1 på ms millisekunder, og sporet går fra a til e. Scroller du opp igjen, går den tilbake. I ro er
     p alltid 0 eller 1 og følger av scrollposisjonen alene, så reload og ankerlenker blir riktige. */
  var klokker = [], klNye = true;
  function klokke(naar, a, e, ms, opp) { var c = { naar: naar, a: a, e: e, ms: ms, opp: opp || ms * .65, p: 0 }; klokker.push(c); return c; }
  function klTid(kl, t) { if (kl[0].til) return txTid(kl[0], t); for (var i = kl.length - 1; i >= 0; i--) if (kl[i].p > 0) return kl[i].a + kl[i].p * (kl[i].e - kl[i].a); return Math.min(t, kl[0].a); }
  function klGaa(t, dt) { var gaar = false; klokker.forEach(function (c) { var m = t >= c.naar ? 1 : 0; if (c.p === m) return; c.p = dt == null || (c.hopp && !m) || t < c.naar - .35 ? m : m ? Math.min(1, c.p + dt / c.ms) : Math.max(0, c.p - dt / c.opp); if (c.p !== m) gaar = true; }); return txGaa(t, dt) || gaar; }
  /* Overskriftene i de fire første scenene: scrollen bestemmer hvilken som gjelder, og byttet går av seg selv. q er −1 før teksten kommer, 0 når den
     står og 1 når den er borte. Den gamle er ute før den nye kommer inn. En overskrift som hoppes over i et raskt sveip, vises ikke. */
  var tekster = [], TI = .17, TU = .09;
  // fri: 1 = bare inn på egen klokke, ut følger scrollen. 2 = omvendt
  function txKl(fra, til, inn, ut, fri) { var c = { fra: fra, til: til, inn: inn, ut: ut, fri: fri, q: -1 }; tekster.push(c); return c; }
  function txTid(c, t) { return c.fri === 2 ? (c.q > 0 ? c.ut + c.q * TU : Math.min(t, c.ut)) : c.q < 0 ? c.inn + (1 + c.q) * TI : c.q > 0 ? c.ut + c.q * TU : c.fri ? Math.max(c.inn + TI, t) : c.inn + TI; }
  function txGaa(t, dt) { var gaar = false, opptatt = false; tekster.forEach(function (c) { var m = t < c.fra ? -1 : t >= c.til ? 1 : 0; if (dt == null || c.q * m === -1) c.q = m; if (!m || c.q === m) return; gaar = true; c.q = m > 0 ? Math.min(1, c.q + dt / 150) : Math.max(-1, c.q - dt / 150); if (Math.abs(c.q) < .7) opptatt = true; });
    tekster.forEach(function (c) { if (!c.q || t < c.fra || t >= c.til) return; gaar = true; if (!opptatt) c.q = c.q < 0 ? Math.min(0, c.q + dt / 260) : Math.max(0, c.q - dt / 200); }); return gaar; }
  var HVIL = 'translate3d(0px,0px,0px)';
  function f2(v) { return Math.round(v * 100) / 100; }
  function skriv(q, t) {
    var side = t <= q.a ? -1 : t >= q.b ? 1 : 0; if (side && q.forrige === side && !q.alltid) return; q.forrige = side;
    var p = q.p, st = q.el.style, l = q.sist, v = {};
    for (var n in p) if (n !== 'fn') v[n] = verdi(p[n], t);
    if (p.o) { var o = f2(v.o); if (l.o !== o) { l.o = o; st.opacity = o; if (q.skjul) st.visibility = o <= 0 ? 'hidden' : 'visible'; } if (o <= 0 && q.skjul) { q.forrige = side || null; if (!side) return; } }
    if (q.tr.length) {
      var s = '';
      if ('ty' in v) s = 'translate3d(0,' + f2(v.ty) + '%,0)'; else s = 'translate3d(' + f2(v.x || 0) + 'px,' + f2(v.y || 0) + 'px,' + f2(v.z || 0) + 'px)';
      if (v.rx) s += ' rotateX(' + f2(v.rx) + 'deg)'; if (v.ry) s += ' rotateY(' + f2(v.ry) + 'deg)'; if (v.rz) s += ' rotateZ(' + f2(v.rz) + 'deg)';
      if ('s' in v && v.s !== 1) s += ' scale(' + Math.round(v.s * 1e4) / 1e4 + ')'; if ('sx' in v || 'sy' in v) s += ' scale(' + Math.round((v.sx == null ? 1 : v.sx) * 1e4) / 1e4 + ',' + Math.round((v.sy == null ? 1 : v.sy) * 1e4) / 1e4 + ')';
      if (s === HVIL || s === 'translate3d(0,0%,0)') s = 'none';   // i ro: ingen egen flate, så teksten tegnes skarpt (will-change låste den til en halv piksel)
      if (l.t !== s) { l.t = s; st.transform = s; }
    }
    if ('w' in v) { var w = f2(v.w) + 'px', h = f2(v.h) + 'px'; if (l.w !== w) { l.w = w; st.width = w; } if (l.h !== h) { l.h = h; st.height = h; } }
    if ('r' in v) { var r = f2(v.r) + 'px'; if (l.r !== r) { l.r = r; st.borderRadius = r; } }
    if (p.fn) p.fn(v, t, st);
  }
  function tekst(navn, inn, ut, kl) {
    var sc = $('[data-sc="' + navn + '"]'), tx = $('.tx', sc);
    $$('.l>span', tx).forEach(function (s, i) { var a = inn + i * .028, k = [];
      if (inn > 0) k.push([a, 140], [a + .11, 0, 'ut']); else k.push([0, 0]);
      if (ut) k.push([ut + i * .014, 0], [ut + .075 + i * .014, -140, 'inn']); K(s, { ty: k }, { synlig: 1, kl: kl }); });
    $$('p', tx).forEach(function (p) { var o = [], y = [];
      if (inn > 0) { o.push([inn + .06, 0], [inn + .15, 1]); y.push([inn + .06, 18], [inn + .15, 0, 'ut']); } else { o.push([0, 1]); y.push([0, 0]); }
      if (ut) { o.push([ut, 1], [ut + .06, 0]); y.push([ut, 0], [ut + .07, -14, 'inn']); } K(p, { o: o, y: y }, { synlig: 1, kl: kl }); });
  }

  /* ---------- Gløden ----------
     En myk overgang fra blått til #0a0a0a er bare 60–90 fargetrinn over flere hundre piksler, og da ser man ringene. Derfor regnes all glød
     ut med desimaler, får finkornet støy, og rundes av til slutt. Bildene lages her i nettleseren, så ingen bildekomprimering kan lage
     trinnene på nytt. Flatene er tette (bakgrunnen er regnet med), slik at rødt, grønt og blått får hver sin støy. Helt ytterst løses de opp
     piksel for piksel: en tett flate med litt gjennomsiktighet blir ett nivå mørkere enn siden, og da ville man sett firkanten rundt. */
  var BUNN = 10, BLA = [77, 139, 255], STOY = (function () { var a = new Float32Array(8192), s = 20270129, r = function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; for (var i = 0; i < 8192; i++) a[i] = r() + r() - 1; return a; })();
  // Et ferdig bilde: styrke(x, y) er 0–1. Støyen tones ut der gløden slutter, så kanten av bildet ikke synes.
  function malGlod(c, w, h, styrke, korn) {
    c.width = w; c.height = h; var x = c.getContext('2d'), b = x.createImageData(w, h), d = b.data, i = 0, n = 0;
    for (var py = 0; py < h; py++) { n = (py * 2654435 + 977) & 8191; for (var px = 0; px < w; px++, i += 4) { var s = styrke(px + .5, py + .5), k = korn * Math.min(1, s * 160);
      d[i] = BUNN + (BLA[0] - BUNN) * s + STOY[n++ & 8191] * k; d[i + 1] = BUNN + (BLA[1] - BUNN) * s + STOY[n++ & 8191] * k; d[i + 2] = BUNN + (BLA[2] - BUNN) * s + STOY[n++ & 8191] * k; d[i + 3] = s > .02 || Math.abs(STOY[(n + 4001) & 8191]) < s * 50 ? 255 : 0; } }
    x.putImageData(b, 0, 0);
  }
  var GLO = 900, gloKlar = 0;
  function malRund(px) { if (gloKlar === px) return; gloKlar = px; var m = px / 2; malGlod($('.glo'), px, px, function (x, y) { var r = ((x - m) * (x - m) + (y - m) * (y - m)) / (m * m); return r >= 1 ? 0 : .36 * (1 - r) * (1 - r) * (1 - r); }, 2.6); }
  // Gløden bak et kort: avstand til et avrundet rektangel
  function malKort(kort) {
    var c = $('.kortglod', kort); if (!c) return; var ut = 78, w = kort.offsetWidth, h = kort.offsetHeight, n = w + 'x' + h; if (c.dataset.n === n) return; c.dataset.n = n; var r = 24, W2 = w + ut * 2, H2 = h + ut * 2;
    malGlod(c, Math.round(W2), Math.round(H2), function (x, y) { var qx = Math.abs(x - W2 / 2) - w / 2 + r, qy = Math.abs(y - H2 / 2) - h / 2 + r, d = Math.sqrt(Math.max(qx, 0) * Math.max(qx, 0) + Math.max(qy, 0) * Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; if (d < -4) return 0; d = Math.max(0, d) / ut; return d >= 1 ? 0 : .46 * (1 - d) * (1 - d) * (1 - .5 * d); }, 1.8);
    c.style.cssText = 'left:' + -ut + 'px;top:' + -ut + 'px;width:' + W2 + 'px;height:' + H2 + 'px';
  }
  /* Lys fra kilder som flytter seg (stolpene): regnes ut i et grovt rutenett for hvert bilde, glattes og får støy på vei ut.
     kilde: x, y0 og y1 (loddrett strek, samme tall = punkt), i styrke, s2 rekkevidden i annen, f følger stolpefargen, n hvor høyt på skalaen */
  var lys = $('#lys'), lc = lys.getContext('2d'), LY = null, lysTid = 0, iRo = true;
  function lysOppsett(x, y, w, h) { var ut = 2, rute = 14; LY = { x: x, y: y, k: rute / ut, rute: rute, bw: Math.ceil(w / ut), bh: Math.ceil(h / ut), synlig: false }; LY.gw = Math.ceil(LY.bw / LY.k) + 2; LY.gh = Math.ceil(LY.bh / LY.k) + 2; LY.f = new Float32Array(LY.gw * LY.gh * 3); lys.width = LY.bw; lys.height = LY.bh; LY.b = lc.createImageData(LY.bw, LY.bh); LY.d = new Uint32Array(LY.b.data.buffer); lys.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + LY.bw * ut + 'px;height:' + LY.bh * ut + 'px;visibility:hidden'; }
  function lysAv() { if (LY && LY.synlig) { LY.synlig = false; lys.style.visibility = 'hidden'; } }
  function tegnLys(kilder, gulv) {
    var tid = performance.now(); if (LY.synlig && !iRo && tid - lysTid < 30) return; lysTid = tid;   // annethvert bilde holder mens siden ruller, og alltid når den stopper
    if (!LY.synlig) { LY.synlig = true; lys.style.visibility = 'visible'; }
    kilder.forEach(function (k) { k.rekk = k.s2 * (Math.sqrt(k.i / .0008) - 1); }); kilder = kilder.filter(function (k) { return k.rekk > 0; });
    var L = LY, f = L.f, gw = L.gw, gh = L.gh, rute = L.rute, n = kilder.length, i = 0;
    for (var gy = 0; gy < gh; gy++) { var y = L.y + gy * rute, under = gulv != null && y > gulv, yy = under ? 2 * gulv - y : y, demp = under ? .42 * Math.exp((gulv - y) / 70) : 1, topp = Math.max(0, Math.min(1, (y - NAV - 4) / 90)); demp *= topp * topp * (3 - 2 * topp);
      for (var gx = 0; gx < gw; gx++, i += 3) { var x = L.x + gx * rute, r = 0, g = 0, b = 0, va = L.x > 0 ? Math.max(0, Math.min(1, (x - L.x) / 160)) : 1, dd = demp * va * va * (3 - 2 * va);
        if (dd > .002) for (var q = 0; q < n; q++) { var k = kilder[q], dx = x - k.x, dy = yy < k.y1 ? k.y1 - yy : yy > k.y0 ? yy - k.y0 : 0, d2 = dx * dx + dy * dy; if (d2 > k.rekk) continue; var a = 1 + d2 / k.s2, st = k.i / (a * a), h = k.y0 - k.y1;
          var fr = h > 1 ? Math.max(0, Math.min(1, (k.y0 - yy) / h)) : 1; if (h > 1) st *= .18 + .82 * fr; var c = k.f ? LUT[Math.max(0, Math.min(56, fr * k.n * 63 | 0))] : BLA; r += c[0] * st; g += c[1] * st; b += c[2] * st; }
        f[i] = BUNN + 200 * (1 - Math.exp(-r * dd / 200)); f[i + 1] = BUNN + 200 * (1 - Math.exp(-g * dd / 200)); f[i + 2] = BUNN + 215 * (1 - Math.exp(-b * dd / 215)); } }
    // Ut på lerretet, rute for rute. Mørke ruter fylles rett ut, de andre får støy på hver kanal før avrundingen.
    var d = L.d, bw = L.bw, bh = L.bh, ke = L.k, G0 = BUNN + .15, MORK = 0xff000000 | BUNN << 16 | BUNN << 8 | BUNN;
    for (var by = 0; by < bh; by++) { var ry = by / ke | 0, fy = by / ke - ry, A = ry * gw * 3, B = A + gw * 3, s = (by * 2654435 + 311) & 8191, p = by * bw;
      for (var j = 0, X = 0; X < bw; j += 3) { var z = X + ke > bw ? bw - X : ke; if (f[A + j + 2] < G0 && f[A + j + 5] < G0 && f[B + j + 2] < G0 && f[B + j + 5] < G0 && f[A + j + 1] < G0 && f[B + j + 1] < G0) { d.fill(MORK, p, p + z); p += z; X += z; s += 3 * z; continue; }
        var r0 = f[A + j] + (f[B + j] - f[A + j]) * fy + .5, g0 = f[A + j + 1] + (f[B + j + 1] - f[A + j + 1]) * fy + .5, b0 = f[A + j + 2] + (f[B + j + 2] - f[A + j + 2]) * fy + .5,
          r1 = (f[A + j + 3] + (f[B + j + 3] - f[A + j + 3]) * fy + .5 - r0) / ke, g1 = (f[A + j + 4] + (f[B + j + 4] - f[A + j + 4]) * fy + .5 - g0) / ke, b1 = (f[A + j + 5] + (f[B + j + 5] - f[A + j + 5]) * fy + .5 - b0) / ke, m = Math.min(1, (Math.max(b0, g0) - BUNN - .5) * .7) * 1.7;
        for (X += z; z--; p++, s += 3) { d[p] = 0xff000000 | (b0 + STOY[s + 2 & 8191] * m) << 16 | (g0 + STOY[s + 1 & 8191] * m) << 8 | r0 + STOY[s & 8191] * m; r0 += r1; g0 += g1; b0 += b1; } } }
    lc.putImageData(L.b, 0, 0);
  }

  /* ---------- Stolpene (canvas): sylindere på et mørkt gulv, sett av et kamera som går rundt dem ---------- */
  var cv = $('#graf'), cx = cv.getContext('2d'), G = null;
  var STOPP = [[0, 12, 22, 48], [.16, 42, 74, 156], [.42, 77, 139, 255], [.66, 63, 176, 255], [.9, 62, 207, 126], [1, 178, 243, 205]];
  function stoppfarge(n) { for (var s = 1; s < 5 && n > STOPP[s][0]; s++); var a = STOPP[s - 1], b = STOPP[s], m = Math.max(0, Math.min(1, (n - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(function (x) { return a[x] + (b[x] - a[x]) * m; }); }
  var LUT = []; for (var q0 = 0; q0 < 64; q0++) LUT.push(stoppfarge(q0 / 63));
  // Hvor stolpene står i hver periode. Plass 29 er i morgen: den ledige lørdagen som storyen vokser ut av.
  function oppstilling(p) { var a = PER[p], n = 30 - a, steg = 15 / n, o = { x: [], v: [], r: Math.min(.5, steg * .36), kunder: sum(p, 0), kr: sum(p, 1), e: {} }; for (var i = 0; i < 30; i++) { o.x.push((i - a + .5) * steg - .5); o.v.push(i >= a ? 1 : 0); } for (var q in PER) o.e[q] = q === p ? 1 : 0; return o; }
  var LA = { uke: oppstilling('uke'), '2uker': oppstilling('2uker'), maaned: oppstilling('maaned') };
  function bland(a, b, p) { if (p <= 0) return a; if (p >= 1) return b; var l = function (u, v) { return u + (v - u) * p; }, o = { r: l(a.r, b.r), kunder: l(a.kunder, b.kunder), kr: l(a.kr, b.kr), x: [], v: [], e: {} }; for (var i = 0; i < 30; i++) { o.x.push(l(a.x[i], b.x[i])); o.v.push(l(a.v[i], b.v[i])); } for (var q in PER) o.e[q] = l(a.e[q], b.e[q]); return o; }
  // Pilen: trykker på fredag 22. og bytter så til «Denne måneden». Har den besøkende trykket selv, gjelder det i stedet.
  var PILDAG = 21, PV = [[2.772, 0], [2.782, 1], [2.852, 1], [2.862, 0]], PP = [[2.884, 0], [2.908, 1, 'io']], bruker = null;
  function stilling(t) { var m = bruker ? bland(bruker.fra, LA[bruker.p], E.io(bruker.b)) : bland(LA['2uker'], LA.maaned, verdi(PP, t)); return bland(LA['2uker'], m, verdi([[2.62, 0], [2.74, 1]], t)); }
  function valget(t) { var paa = verdi([[2.72, 0], [2.75, 1], [2.955, 1], [2.99, 0]], t); return bruker ? { i: bruker.dag, v: bruker.d * paa } : { i: PILDAG, v: verdi(PV, t) }; }
  function kamera(t) { var k = G.kam, o = {}; for (var n in k) o[n] = verdi(k[n], t); return o; }
  function proj(k, x, y, z) {
    var vx = x - k.tx, ca = Math.cos(k.yaw), sa = Math.sin(k.yaw), cp = Math.cos(k.pit), sp = Math.sin(k.pit), x1 = vx * ca + z * sa, z1 = -vx * sa + z * ca, d = k.d + z1 * cp - y * sp, f = G.f / Math.max(.5, d);
    return { x: k.ox + x1 * f, y: k.oy - (y * cp + z1 * sp) * f, f: f, d: d };
  }
  function tak(t) { var k = kamera(t); return Math.min(G.hm, G.plass / Math.max(proj(k, 0, 0, 0).f, proj(k, 13, 0, 0).f) / Math.cos(k.pit)); }
  function hoyde(i, t, hmt) { if (i === IDAG) return Math.min(hmt, verdi(G.hIdag, t)); if (i < PER['2uker']) return DAGER[i][1] / MAKS * hmt; var a = 2.41 + (IDAG - 1 - i) * .013; return DAGER[i][1] / MAKS * hmt * verdi([[a, 0], [a + .15, 1, 'ut']], t); }
  function boksen(i, t, L) { var k = kamera(t), h = i === 29 ? G.hm * .1 : hoyde(i, t, tak(t)), b = proj(k, L.x[i], 0, 0), a = proj(k, L.x[i], h, 0), w = 2 * L.r * b.f; return { x: b.x - w / 2, y: a.y, w: w, h: b.y - a.y }; }
  function tegnGraf(t) {
    if (!(t > 2.34 && t < 3.06)) return false;
    var alfa = verdi([[2.34, 0], [2.375, 1], [2.97, 1], [3.06, 0]], t), form = verdi([[2.40, 0], [2.52, 1]], t), k = kamera(t), hmt = tak(t), L = stilling(t), V = valget(t), i, c = cx, a0 = verdi([[2.42, 0], [2.72, 1]], t);
    c.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); c.clearRect(0, 0, G.w, G.h);
    var rekke = [], kilder = [], tett = L.r / .36; for (i = 0; i <= IDAG; i++) if (L.v[i] > .01) { var a = L.v[i] * Math.max(0, Math.min(1, (L.x[i] + 1.3) / .7)); if (a > .01) rekke.push({ i: i, p: proj(k, L.x[i], 0, 0), a: a, h: hoyde(i, t, hmt) * L.v[i] }); }
    rekke.sort(function (a, b) { return b.p.d - a.p.d; });
    // Lyset kommer fra stolpene: styrken følger høyden, fargen følger stolpen, og gulvet speiler det
    rekke.forEach(function (o) { o.q = proj(k, L.x[o.i], o.h, 0); if (o.h < .05 || o.p.x < -120 || o.p.x > G.w + 120) return; var n = o.h / hmt, val = o.i === V.i ? 1 + 1.5 * V.v : 1 - .62 * V.v, sk = Math.min(2.4, o.p.f / G.f1); kilder.push({ x: o.p.x, y0: o.p.y, y1: o.q.y, n: n, f: 1, i: .40 * n * n * tett * o.a * val * alfa * (.55 + .45 * form), s2: Math.pow((26 + 56 * n) * G.lys * Math.sqrt(sk), 2) }); });
    tegnLys(kilder, k.oy);
    rekke.forEach(function (o) {
      var j = o.i, p = o.p, h = o.h, w = L.r * p.f, el = w * Math.sin(Math.max(0, k.pit)) * form, val = j === V.i ? V.v : 0, demp = j === V.i ? 1 : 1 - .52 * V.v; if (p.x + w < -40 || p.x - w > G.w + 40 || p.d < 1) return;
      c.globalAlpha = alfa * o.a * demp;
      if (h < .05) { if (DAGER[j][1] === 0 && t > 2.5) { c.globalAlpha *= verdi([[2.5, 0], [2.6, 1]], t); c.fillStyle = '#26282d'; c.beginPath(); c.ellipse(p.x, p.y, w, Math.max(1.5, el), 0, 0, 7); c.fill(); } return; }
      var loft = 6 * val, by = p.y - loft, qy = o.q.y - loft, topp = proj(k, L.x[j], hmt, 0), hel = p.y - topp.y, bh = by - qy, r0 = 4 * (1 - form);
      var lg = c.createLinearGradient(0, by, 0, by - hel); STOPP.forEach(function (s) { lg.addColorStop(s[0], 'rgb(' + s[1] + ',' + s[2] + ',' + s[3] + ')'); });
      var sk = c.createLinearGradient(p.x - w, 0, p.x + w, 0); sk.addColorStop(0, 'rgba(0,4,20,' + .55 * form + ')'); sk.addColorStop(.36, 'rgba(255,255,255,' + .16 * form + ')'); sk.addColorStop(.62, 'rgba(0,4,20,' + .05 * form + ')'); sk.addColorStop(1, 'rgba(0,4,20,' + .62 * form + ')');
      // Speilbildet i gulvet: stolpen opp ned, svak og kort
      if (form > .05) { var sh = Math.min(bh * .42, 60), sg = c.createLinearGradient(0, p.y, 0, p.y + sh); [0, .25, .5, .75, 1].forEach(function (s) { var f = stoppfarge(Math.min(1, .14 + sh * s / hel * 1.3)); sg.addColorStop(s, 'rgba(' + f.map(Math.round).join(',') + ',' + f2(.28 * (1 - s) * (1 - s) * form) + ')'); }); c.fillStyle = sg; c.fillRect(p.x - w, p.y + el * .6, 2 * w, sh); }
      var kropp = function () { c.beginPath(); if (el < .6) { if (c.roundRect) c.roundRect(p.x - w, qy, 2 * w, bh, [r0 + 2, r0 + 2, 0, 0]); else c.rect(p.x - w, qy, 2 * w, bh); return; }
        c.moveTo(p.x - w, qy); c.lineTo(p.x - w, by); c.ellipse(p.x, by, w, el, 0, Math.PI, 0, true); c.lineTo(p.x + w, qy); c.ellipse(p.x, qy, w, el, 0, 0, Math.PI, true); c.closePath(); };
      kropp(); c.fillStyle = lg; c.fill(); if (form > .02) { c.fillStyle = sk; c.fill(); } if (val > .01) { c.fillStyle = 'rgba(255,255,255,' + f2(.22 * val) + ')'; c.fill(); }
      if (el >= .6) { var f = stoppfarge(h / hmt); c.beginPath(); c.ellipse(p.x, qy, w, el, 0, 0, 7); c.fillStyle = 'rgb(' + f.map(function (x) { return Math.min(255, Math.round(x * 1.02 + 46 + 40 * val)); }).join(',') + ')'; c.fill(); }
    });
    // Etikettene, som i Oversikt: ukedag og dato, bare dato i måneden, og tynnet ut på mobil
    var la = verdi([[2.66, 0], [2.74, 1]], t); c.textAlign = 'center'; c.textBaseline = 'top';
    if (la > 0) for (var per in PER) { var e = L.e[per]; if (e < .5) continue; var vis = alfa * la * (e - .5) * 2, mnd = per === 'maaned';
      for (i = PER[per]; i <= IDAG; i++) { var l = proj(k, L.x[i], 0, -.6), dempet = i !== V.i ? 1 - .5 * V.v : 1; c.globalAlpha = vis * dempet;
        if (mnd) { if (!G.bred && i !== 0 && (i + 1) % 5) continue; c.font = '600 ' + (G.fs - 1) + 'px Inter,system-ui,sans-serif'; c.fillStyle = i === IDAG ? '#fff' : '#8a8a8a'; c.fillText(String(i + 1), l.x, l.y + 9); continue; }
        if (per === '2uker' && !G.bred && (IDAG - i) % 2) continue; c.font = '600 ' + G.fs + 'px Inter,system-ui,sans-serif'; c.fillStyle = i === IDAG ? '#fff' : '#8a8a8a'; c.fillText(ukedag(i).toUpperCase(), l.x, l.y + 9); c.font = '400 ' + (G.fs - .5) + 'px Inter,system-ui,sans-serif'; c.fillStyle = '#8a8a8a'; c.fillText(dato(i), l.x, l.y + 9 + G.fs + 3); } }
    var ta = verdi([[2.915, 0], [2.935, 1], [2.955, 1], [2.965, 0]], t); if (ta > 0) { var b = boksen(29, t, L); c.globalAlpha = alfa * ta; c.strokeStyle = '#4d8bff'; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeRect(b.x, b.y, b.w, b.h); c.setLineDash([]); }
    c.globalAlpha = 1;
    settTall(DAGER[IDAG][0] + (L.kunder - DAGER[IDAG][0]) * a0, DAGER[IDAG][1] + (L.kr - DAGER[IDAG][1]) * a0); settSeg(bruker ? bruker.p : t < PP[0][0] ? '2uker' : 'maaned');
    // Boksen med dagen: fast høyde over stolpene, midt over stolpen, aldri utenfor skjermen
    if (V.v > 0 && V.i >= 0) { fyllHud(V.i); var B0 = boksen(V.i, t, L), mx = B0.x + B0.w / 2, hw = G.hudW, hx = Math.max(G.hudA, Math.min(mx - hw / 2, G.hudB - hw)), hb = G.hudY + G.hudH, o = f2(V.v); hud.style.cssText = 'visibility:visible;opacity:' + o + ';left:' + f2(hx) + 'px;top:' + G.hudY + 'px'; hudCaret.style.cssText = 'visibility:visible;opacity:' + o + ';left:' + f2(mx - 4.5) + 'px;top:' + (hb - 4.5) + 'px'; hudStrek.style.cssText = 'visibility:visible;opacity:' + f2(o * .5) + ';left:' + f2(mx - 1) + 'px;top:' + hb + 'px;height:' + f2(Math.max(0, B0.y - 6 - hb)) + 'px'; G.hud = 1; }
    else skjulHud();
    return true;
  }
  function skjulHud() { if (G && G.hud) { G.hud = 0; [hud, hudCaret, hudStrek].forEach(function (e) { e.style.cssText = ''; }); } }

  /* ---------- Oppsettet: alle mål i piksler for denne skjermen ---------- */
  var U = 600, W = 0, H = 0, timen = $('#timen'), flater = {}, tomK = null, dokk = 6, land = null, fly = null, tell = null;
  function plassI(rotEl, el) { var x = 0, y = 0, e = el; while (e && e !== rotEl) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight }; }   // uten transform
  function rel(el) { return plassI(lerret, el); }
  function dok(el) { return plassI(film, el); }
  function flate(n, html, css) { var d = document.createElement('div'); d.className = 'fl fl-' + n; d.innerHTML = html || ''; if (css) d.style.cssText = css; timen.appendChild(d); flater[n] = d; return d; }
  function plass(sc, k) { var e = $('[data-sc="' + sc + '"]'); ['topp', 'bunn', 'midt', 'hoyre'].forEach(function (c) { e.classList.remove(c); }); k.split(' ').forEach(function (c) { e.classList.add(c); }); return e; }

  function oppsett() {
    W = lerret.clientWidth; H = $('[data-sc="hero"]').clientHeight; var LH = lerret.offsetHeight, B = W >= 900, lav = H < 640, brett = !B && W >= 600, m = $('[data-sc="hero"] .tx').offsetLeft;
    var sp = (W - 2 * m - 64) / 2, vm = m + sp / 2, hm0 = W - m - sp / 2; PC = B && !GROV; U = B ? Math.max(620, Math.min(860, H * .88)) * (PC ? PC_ROLIG : 1) : Math.max(PX, Math.min(600, H * .70));
    settTakt(B); var SPOR = Math.round(skru(SLUTT) * U); rot.style.setProperty('--spor', SPOR + 'px'); rot.style.setProperty('--anker', Math.round(skru(ANKER) * U) + 'px');
    spor = []; klokker = []; tekster = []; klNye = true; $$('[style]', film).forEach(function (e) { if (e === lys) return; ['transform', 'opacity', 'visibility', 'clipPath', 'borderRadius'].forEach(function (p) { e.style[p] = ''; }); });
    timen.innerHTML = ''; flater = {}; lerret.classList.remove('slipp');
    var P = B ? { hero: 'midt', side: 'midt', varsel: 'midt hoyre', kal: 'midt', tall: 'bunn', story: 'midt hoyre', sms: 'bunn', reb: 'bunn', linje: 'midt hoyre', verv: 'midt', lojal: 'midt' }
      : { hero: 'topp', side: 'topp', varsel: 'bunn', kal: 'bunn', tall: 'bunn', story: 'topp', sms: 'bunn', reb: 'bunn', linje: 'topp', verv: 'bunn', lojal: 'topp' };
    var l0 = lerret.getBoundingClientRect().top; for (var n in P) { var tx = $('.tx', plass(n, P[n])), y0 = tx.getBoundingClientRect().top - l0; tx.style.transform = 'translateY(' + f2(Math.round(y0) - y0) + 'px)'; }   // hele piksler, ellers blir teksten uskarp
    var under = function (n) { var t = $('[data-sc="' + n + '"] .tx'); return t.offsetTop + t.offsetHeight; }, over = function (n) { return $('[data-sc="' + n + '"] .tx').offsetTop; };
    malRund(B ? 900 : 620); lysOppsett(B ? Math.round(W * .30) : 0, NAV, B ? W - Math.round(W * .30) : W, H - NAV);

    // Overskriften står til den neste kommer: hver inn-tid ligger rett etter ut-tiden før
    var KLOKKET = B ? 2 : 4, BYTT = [['hero', .35], ['side', B ? 1.03 : .98], ['varsel', B ? 1.50 : 1.55], ['kal', 2.17], ['tall', 3.01], ['story', 3.43], ['sms', PC ? REB[0] + .001 : 3.90], ['reb', B ? 4.35 : 4.33], ['linje', 4.74], ['verv', B ? 5.215 : 5.25], ['lojal', 0]];
    BYTT.forEach(function (q, i) { var inn = i ? BYTT[i - 1][1] + (B && q[0] === 'lojal' ? .07 : .02) : 0; tekst(q[0], inn, q[1], i < KLOKKET ? [txKl(i ? BYTT[i - 1][1] : -1, i < KLOKKET - 1 ? q[1] : 9, inn, q[1], i === KLOKKET - 1)] : PC && q[0] === 'sms' ? [txKl(-1, q[1], inn, q[1], 2)] : PC && q[0] === 'reb' ? [txKl(BYTT[i - 1][1], 9, inn, q[1], 1)] : null); });   // desktop: de to siste overskriftene står på samme sted, så den ene må ut først

    // På mobil glir siden opp bak «Ny booking.», og kalenderen trekker seg ut bak «Hele dagen». Skyggen under teksten holder den lesbar imens. Den følger
    // teksten, som har egen klokke, og skrives derfor også utenfor sporet (alltid). Ellers ble den stående når man scrollet opp igjen.
    [['varsel', [[.98, 1], [1.05, 1], [1.085, 0]]], ['kal', [[1.64, 1], [1.95, 1], [2.08, 0]]]].forEach(function (q, i) { var c = i + 2 < KLOKKET ? tekster[i + 2] : null, tx = $('[data-sc="' + q[0] + '"] .tx'); tx.style.removeProperty('--skygge'); if (c) K(tx, { v: q[1], fn: function (v, t, st) { st.setProperty('--skygge', f2(v.v * Math.max(0, 1 - Math.abs(c.q)))); } }, { synlig: 1, alltid: 1 }); });

    /* 0–1,1: tre barbere, tre sider. De ligger som en kortstokk der alle logoene og navnene synes, samles til én, og siden bytter eier:
       Grand Barber → BarberHQ → FadesByNoah → Grand Barber, der timen bookes. Så går kameraet ned til knappen. */
    var pw = B ? Math.min(380, H * .47, W * .28) : Math.min(W * .84, H * .46), ph = pw * 826 / 390, sx = B ? hm0 + 24 : W / 2;
    var ark = [$('.ark1'), $('.ark2'), $('.ark3'), $('.ark0')]; ark.forEach(function (a) { a.style.width = pw + 'px'; });
    var ss = B ? Math.min(.84, H / 1000) : 1, stripe = pw * ss * (B ? .45 : .415), hy = B ? NAV + 34 + stripe * 2 + ph * ss / 2 : under('hero') + (lav ? 15 : 16) + stripe * 1.62 + ph * .44, sy = B ? H * .56 + ph * .06 : under('side') + 20 + ph / 2, by = (B ? H * .5 : H * .56) - (785 / 826 - .5) * ph;
    var V = B ? [[-pw * .30, 0, 0], [pw * .02, -stripe, -60], [pw * .34, -stripe * 1.96, -120]] : [[-W * .015, 0, 0], [W * .035, -stripe * .96, -50], [W * .085, -stripe * 1.9, -100]], h = B ? { rx: 14, ry: -16, rz: 4 } : { rx: 26, ry: 0, rz: -7 };
    /* Skillet mellom to sider går oppover med fingeren, i jevn fart. Det neste kommer inn nederst idet det forrige går ut øverst, så noe beveger seg hele tiden. */
    var TOERK = [[.22, .61], [.445, .795], [.63, .98]], v0 = Math.min(1.12, (H - (sy - ph / 2)) / ph + .13), TOPP = 1.084;
    var stokk = function (v, r) { return { x: [[0, sx + v[0] - pw / 2], [.42, sx - pw / 2, r], [1.10, sx - pw / 2]], y: [[0, hy + v[1] - ph / 2], [.42, sy - ph / 2 + 8, r], [.98, sy - ph / 2 - 8, 'lin'], [TOPP, by - ph / 2, 'lin'], [1.26, by - ph / 2 - ph * .2, 'lin']],
      z: [[0, v[2]], [.42, 0, r], [1.10, 0], [1.26, -260, 'lin']], rx: [[0, h.rx], [.42, 0, r]], ry: [[0, h.ry], [.42, 0, r]], rz: [[0, h.rz], [.42, 0, r]], s: [[0, ss], [.42, 1, r]] }; };
    ark.forEach(function (a, i) { var siste = i === 3, k = stokk(V[i] || [0, 0, 0], 'g');
      k.o = siste ? [[.60, 0], [.601, 1], [1.086, 1], [1.13, 0]] : [[TOERK[i][1], 1], [TOERK[i][1] + .001, 0]];
      if (!siste) { k.v = [[TOERK[i][0], v0 * 100], [TOERK[i][1], -13, 'lin']]; k.fn = function (v, t, st) { st.clipPath = v.v >= v0 * 100 ? '' : 'polygon(-6% -6%,106% -6%,106% ' + f2(v.v - 11) + '%,-6% ' + f2(v.v + 11) + '%)'; }; }
      K(a, k); });

    // En lys kant følger skillet når siden bytter eier, ellers ser to mørke sider ut som én ødelagt side
    var sv = $('.sveip'), sk0 = Math.atan2(-.22 * ph, 1.12 * pw) * 180 / Math.PI, svk = stokk(V[0], 'g'); sv.style.width = pw + 'px'; sv.style.height = ph + 'px'; svk.o = [[TOERK[0][0] - .001, 0], [TOERK[0][0], 1], [TOERK[2][1], 1], [TOERK[2][1] + .001, 0]]; K(sv, svk);
    TOERK.forEach(function (q, i) { K(sv.children[i], { y: [[q[0], v0 * ph], [q[1], -.13 * ph, 'lin']], rz: [[0, sk0], [.01, sk0]], o: [[q[0], 0], [q[0] + .001, 1], [q[1], 1], [q[1] + .001, 0]] }); });

    /* Timen. Hver form er et rektangel [x, y, bredde, høyde, radius] og en flate med eget innhold. */
    var kn = { x: sx - pw / 2 + 16 / 390 * pw, y: by - ph / 2 + 759 / 826 * ph, w: 358 / 390 * pw, h: 52 / 826 * ph, r: 12 * pw / 390 };
    var vw = B ? Math.min(460, sp) : Math.min(W - 2 * m, brett ? 440 : 360), vh = B ? 96 : 76, va = { x: B ? vm - vw / 2 : (W - vw) / 2, y: B ? H * .62 - vh / 2 : H * .50, w: vw, h: vh, r: B ? 26 : 22 }, vb0 = { x: va.x, y: B ? H * .52 - vh / 2 : H * .40, w: vw, h: vh, r: va.r };
    var ur = $('.ur'); var urx = B ? vm - ur.offsetWidth / 2 : (W - ur.offsetWidth) / 2; K(ur, { x: [[1.1, urx], [1.11, urx]], y: [[1.15, va.y - ur.offsetHeight + 44], [1.28, va.y - ur.offsetHeight - 14, B ? 'ut' : 'lin'], [1.46, vb0.y - ur.offsetHeight - 26, 'lin'], [1.57, vb0.y - ur.offsetHeight - 90, B ? 'inn' : 'lin']], o: [[1.17, 0], [1.25, 1], [1.45, 1], [1.53, 0]] });
    // Kalenderen: kameraet tett på 15:00 → hele dagen på skrå → rett opp og klemt sammen til én stolpe
    var KW = B ? Math.min(440, sp * .92) : Math.min(350, W - 26); kal.style.width = KW + 'px'; var ks = B ? Math.min(1.45, sp / (KW - 44)) : (W - 28) / (KW - 44), kcx = B ? hm0 : W / 2, klx = B ? kcx : 14 - (44 - KW / 2) * ks;
    var j = DAG[JONAS], jy = KTOPP + (j[0] - 600) * PPM, jh = (j[1] - j[0]) * PPM - 2, jm = B ? H * .5 : H * .40;
    var k0 = { x: klx, y: jm - (jy + jh / 2 - KH / 2) * ks }, blk = { x: klx + (44 - KW / 2) * ks, y: jm - jh / 2 * ks, w: (KW - 44) * ks, h: jh * ks, r: 7 * ks };
    var kf = B ? Math.min(1.1, (H - 110) / KH) : Math.min(W / KW * .84, (over('kal') - NAV + (lav ? 6 : 46)) / KH), ky = B ? H * .53 : NAV + (over('kal') - NAV) * (lav ? .53 : .50);

    /* Stolpene. Øverst: perioden, tallene og plass til boksen, i samme rekkefølge som Oversikt. */
    var seg = $('#segs'), tall = $('#tall'), tb = tall.offsetTop + tall.offsetHeight; hud.style.cssText = ''; fyllHud(PILDAG);
    var oy = B ? H * .80 : over('tall') - (lav ? 40 : 54), hudY = B ? NAV + H * .035 : tb + (lav ? 8 : 14), hudH = hud.offsetHeight, gt = hudY + hudH + (lav ? 12 : 18), bredde = B ? sp + 90 : W - 24, f = 1000, d1 = f * 15.3 / bredde, hm = Math.max(3, (oy - gt) / (f / d1) / 1.02);
    var ox1 = B ? W - m - bredde / 2 : W / 2, w0 = B ? 64 : 48, d0 = f * 2 * .36 / w0, h0px = B ? H * .5 : Math.min(H * .34, oy - tb - 20), dpr = Math.min(2, window.devicePixelRatio || 1);
    G = { f: f, f1: f / d1, hm: hm, plass: oy - gt, w: W, h: H, dpr: dpr, bred: B, lys: B ? 1.35 : 1, fs: B ? 11.5 : 11, hIdag: [[2.40, h0px / (f / d0)], [2.60, hm, 's']], hudY: Math.round(hudY), hudH: hudH, hudW: hud.offsetWidth, hudA: B ? ox1 - bredde / 2 : m, hudB: W - m, hud: 0, synlig: null,
      kam: { tx: [[2.40, 13], [2.56, 8.6, 's'], [2.72, 7], [3.2, 7]], d: [[2.40, d0], [2.55, d1 * .72, 's'], [2.73, d1 * 1.0, 's'], [2.96, d1], [3.12, d1 * .9]], yaw: [[2.40, 0], [2.55, .72, 's'], [2.74, 0, 's']], pit: [[2.40, 0], [2.54, .20], [2.75, .07, 's']],
        ox: [[2.40, B ? ox1 : W / 2], [2.72, ox1]], oy: [[2.36, oy], [3, oy]] } };
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var st0 = boksen(IDAG, 2.36, LA['2uker']), KD = KH - KTOPP, KA = B ? 1.90 : 2.10, KK = B ? 's' : 'u';   // stolpen kalenderdagen skal bli til
    K(kal, { x: [[1.64, k0.x - KW / 2], [KA, kcx - KW / 2 - (B ? 0 : 6), KK], [2.14, kcx - KW / 2 - (B ? 0 : 14)], [2.36, st0.x + st0.w / 2 - KW / 2 - 22 * (st0.w / (KW - 44)), 'io']],
      y: [[1.64, k0.y - KH / 2], [KA, ky - KH / 2, KK], [2.14, ky - KH / 2 - 14], [2.36, st0.y + st0.h / 2 - KH / 2 - KTOPP / 2 * (st0.h / KD), 'io']],
      rx: [[1.64, 0], [KA, B ? 16 : 26, KK], [2.14, B ? 12 : 20], [2.34, 0, 'io']], ry: [[1.64, 0], [KA, B ? -24 : 0, KK], [2.14, B ? -18 : 0], [2.34, 0, 'io']], rz: [[1.64, 0], [KA, B ? 5 : -9, KK], [2.14, B ? 3 : -6], [2.34, 0, 'io']],
      sx: [[1.64, ks], [KA, kf, KK], [2.14, kf * 1.03], [2.36, st0.w / (KW - 44), 'io']], sy: [[1.64, ks], [KA, kf, KK], [2.14, kf * 1.03], [2.36, st0.h / KD, 'io']], o: [[1.48, 0], [1.62, 1], [2.372, 1], [2.40, 0]] });
    var rekkefolge = [9, 7, 6, 10, 5, 11, 4, 3, 2, 1, 0];
    $$('.blk', kal).forEach(function (b, i) { var a = 1.65 + rekkefolge.indexOf(i) * .028;
      if (i === JONAS) K(b, { o: [[1.638, 0], [1.64, 1]] }); else K(b, { o: [[a, 0], [a + .05, 1]], z: [[a, 190], [a + .1, 0, 'ut']], y: [[a, i < JONAS ? -46 : 46], [a + .1, 0, 'ut']] });
      $$('b,time,span', b).forEach(function (e) { K(e, { o: [[2.14, 1], [2.24, 0]] }, { synlig: 1 }); }); });
    $$('.kal-topp,.kal-kl,.kal-linje', kal).forEach(function (e) { K(e, { o: [[2.13, 1], [2.22, 0]] }, { synlig: 1 }); });
    K(kalGrad, { o: [[2.20, 0], [2.35, 1]] });
    [seg, tall].forEach(function (e, i) { var a = 2.38 + i * .03; K(e, { o: [[a, 0], [a + .09, 1], [2.95, 1], [3.03, 0]], y: [[a, 26], [a + .11, 0, 'ut'], [2.95, 0], [3.03, -16]] }); });
    var st1 = $('[data-sc="tall"]'); K(st1, { v: [[2.73, 0], [2.74, 1], [2.955, 1], [2.965, 0]], fn: function (v) { st1.classList.toggle('aktiv', v.v > .5); } }, { synlig: 1 });
    treff.style.cssText = 'left:' + f2(ox1 - bredde / 2) + 'px;top:' + f2(gt - 14) + 'px;width:' + f2(bredde) + 'px;height:' + f2(oy - gt + 50) + 'px';
    // Pilen
    var pb = boksen(PILDAG, 2.8, LA['2uker']), pm = rel(segs[2]), p1x = pb.x + pb.w / 2 - 4, p1y = pb.y + pb.h * .34, p2x = pm.x + pm.w * .56, p2y = pm.y + pm.h * .56, p0x = B ? W + 40 : W + 30, p0y = B ? H * .72 : oy + 60, trykk = function (a) { return [[a - .008, 1], [a, .8, 'ut'], [a + .012, 1, 's']]; };
    K($('#pil'), { x: [[2.715, p0x], [2.765, p1x, 'ut'], [2.845, p1x + 3], [2.876, p2x, 'io'], [2.915, p2x], [2.945, p2x + (B ? 60 : 44), 'inn']], y: [[2.715, p0y], [2.765, p1y, 'ut'], [2.845, p1y + 2], [2.876, p2y, 'io'], [2.915, p2y], [2.945, p2y + 90, 'inn']], s: trykk(2.774).concat(trykk(2.884)), o: [[2.715, 0], [2.735, 1], [2.92, 1], [2.944, 0]] });
    [[p1x, p1y, 2.774], [p2x, p2y, 2.884]].forEach(function (q, i) { K($$('.trykkring')[i], { x: [[q[2], q[0] - 22], [q[2] + .01, q[0] - 22]], y: [[q[2], q[1] - 22], [q[2] + .01, q[1] - 22]], s: [[q[2], .2], [q[2] + .035, 1.25, 'ut']], o: [[q[2] - .001, 0], [q[2], .8], [q[2] + .035, 0, 's']] }); });

    /* Storyen vokser ut av den ledige lørdagen, uansett hvilken periode som er valgt (se settTom) */
    var sm = B ? { h: H * .74 } : { h: Math.min((H - under('story') - 34) * (lav ? 1.25 : 1.06), W * .76 * 16 / 9) }; sm.w = sm.h * 9 / 16; sm.x = B ? vm - sm.w / 2 : (W - sm.w) / 2; sm.y = B ? (H + NAV - sm.h) / 2 : under('story') + 26; sm.r = 24;

    /* SMS: et stort tall teller dagene, og prikken går langs linjalen */
    var bw = B ? 440 : Math.min(W - 2 * m, brett ? 380 : 316), b1 = maal('<p>Hei Jonas! Minner om timen din hos Grand Barber i morgen kl 15:00.</p>', bw, B), b2 = maal('<p>Hei Jonas! Klar for ny time hos Grand Barber? <u>trybarberhq.com/grand-barber</u></p>', bw, B);
    var stort = $('#storttall'); stort.firstChild.textContent = '35'; stort.lastChild.textContent = 'dager siden sist'; var stp = B ? Math.min(320, H * .38) : Math.min(W * .60, H * (lav ? .205 : .27)); rot.style.setProperty('--st', stp + 'px'); stort.dataset.s = ''; var sty = B ? NAV + H * .09 : NAV + H * .045, liy = sty + stort.offsetHeight + (B ? 30 : lav ? 16 : 26), lx = m, lw = W - 2 * m;
    var luft = over('reb') - liy, by1 = B ? liy - b2 - 44 : liy + Math.max(lav ? 16 : 26, (luft - b2) * .42), bx = B ? W - m - bw : m, s1 = { x: bx, y: by1, w: bw, h: b1, r: 24 }, s2 = { x: B ? bx : W - m - bw, y: by1, w: bw, h: b2, r: 24 };
    var prikk = function (p) { return { x: lx + lw * p - 8, y: liy - 8, w: 16, h: 16, r: 8 }; };
    K(stort, { x: [[3.46, m], [3.47, m]], y: [[3.48, sty + 40], [3.62, sty, 'ut'], [4.27, sty], [4.36, sty - 40, 'inn']], o: [[3.48, 0], [3.58, 1], [4.27, 1], [4.35, 0]], v: PC ? [[REB[0], -1.5], [REB[1], 34.49, 'lin'], [REB[1] + .001, 35]] : [[3.861, -1], [4.02, 35, 's']],   // PC: like mange px på hver dag, og 35 idet SMS-en kommer
      fn: function (v) { var d = Math.round(v.v), s = String(Math.abs(d)), l = d < 0 ? 'dag før timen' : d === 0 ? 'timen er i dag' : d === 1 ? 'dag siden sist' : 'dager siden sist'; if (stort.dataset.s !== s + l) { stort.dataset.s = s + l; stort.firstChild.textContent = s; stort.lastChild.textContent = l; } } });
    linjal.style.width = lw + 'px'; K(linjal, { x: [[3.5, lx], [3.51, lx]], y: [[3.5, liy], [3.51, liy]], o: [[3.76, 0], [3.84, 1], [4.24, 1], [4.33, 0]], v: [[3.861, 0], [4.02, 1, PC ? 'lin' : 's']], fn: function (v, t, st) { st.setProperty('--p', f2(v.v * 100) + '%'); } });

    /* Tidslinjen: SMS-en flyr inn som første melding, så kommer den siste, og så blir det stille. Boblene krympes (k) til alt får plass. */
    var tl = $('#tidslinje'), bk = B ? .78 : lav ? .84 : .92, ly = 0; tl.style.width = (B ? sp - 12 : W - 2 * m) + 'px'; [['--bw', bw], ['--bf', B ? 21 : 16.5], ['--by', B ? 20 : 14], ['--bx', B ? 26 : 18]].forEach(function (q) { tl.style.setProperty(q[0], q[1]); });
    for (; ; bk -= .04) { tl.style.setProperty('--k', f2(bk)); ly = B ? Math.round((H + NAV - tl.offsetHeight) / 2) : Math.round(under('linje') + (lav ? 14 : 30)); if (bk <= .7 || (ly + tl.offsetHeight <= H - 14 && tl.scrollWidth <= tl.offsetWidth)) break; } bk = f2(bk);
    K(tl, { x: [[4.3, m], [4.31, m]], y: [[4.3, ly], [4.31, ly]], o: [[4.32, 0], [4.33, 1], [4.70, 1], [4.76, 0]] }, { synlig: 1 });
    /* På PC er scenen lengre: de to siste punktene kommer mens man scroller (egen klokke), så det aldri blir et strekk der ingenting skjer. */
    $$('li', tl).forEach(function (e, i) { var a = (PC ? [4.34, 4.38, 4.51, 4.61] : [4.34, 4.38, 4.43, 4.49])[i], o = PC && i > 1 ? { synlig: 1, kl: [klokke(a, a, a + .09, 420)] } : { synlig: 1 }; K(e, { o: [[a, 0], [a + .06, 1]], v: [[a + .03, 0], [a + .08, 1, 'io']], fn: function (v, t, st) { st.setProperty('--l', f2(v.v)); } }, o);
      $$('b,span,.boble', e).forEach(function (d, j) { if (!e.classList.contains('en') || j < 2) K(d, { y: [[a, 16 + j * 8], [a + .09, 0, 'ut']] }, o); }); });
    var pf = plassI(tl, $('.en .boble', tl)), mld = { x: m + pf.x, y: ly + pf.y, w: bw * bk, h: b2 * bk, r: 24 * bk };

    /* Lojalitet: billettene samler seg og blir ti ringer. Den tiende er timen. */
    var sb = B ? sp - 20 : Math.min(W - 2 * m, brett ? 560 : 340, H * .5); sb = 5 * Math.floor((sb - 48) / 5) + 48; stempler.style.width = sb + 'px'; var kt = $('.korttall'), kh = kt.offsetHeight, hs2 = stempler.offsetHeight, stx = Math.round(B ? W - m - sb : m), kty = Math.round(B ? H * .5 - (hs2 + kh + 34) / 2 : under('lojal') + (lav ? 16 : 34)), sty2 = kty + kh + (lav ? 16 : 28);
    K(kt, { x: [[5.2, stx], [5.21, stx]], y: [[5.28, kty + 28], [5.40, kty, 'ut']], o: [[5.28, 0], [5.36, 1]] });
    var st = $$('.stp', stempler); K(stempler, { x: [[5.2, stx], [5.21, stx]], y: [[5.2, sty2], [5.21, sty2]], o: [[5.27, 0], [5.275, 1]] }); st.forEach(function (s, i) { var a = 5.275 + (i % 5 + (i > 4 ? 1 : 0)) * .011; K(s, { o: [[a, 0], [a + .04, 1]], s: [[a, .55], [a + .06, 1, 'ut']] }); });
    var kst = st.slice(0, 9).map(function (s, i) { var fyll = 5.38 + i * .024, c = klokke(fyll, fyll, fyll + .055, 260); K($('i', s), { o: [[fyll, 0], [fyll + .03, 1]], s: [[fyll, 1.7], [fyll + .055, 1, 'ut']] }, { kl: [c] }); return c; }); K($('i', st[9]), { o: [[5, 0], [5.01, 0]] });
    land = klokke(5.60, 5.60, 5.66, 310, 170); kst.push(land); tell = function () { var n = String(kst.filter(function (c) { return c.p > .2; }).length); settTekst($('b', kt), n); kt.classList.toggle('fullt', n === '10'); };   // tallet teller stemplene som har landet
    var t10 = { x: stx + st[9].offsetLeft, y: sty2 + st[9].offsetTop, w: st[9].offsetWidth, h: st[9].offsetWidth, r: st[9].offsetWidth / 2 };

    /* Verving: SMS-en fra rebooking flyr opp og blir meldingen fra Jonas til Emil. Så går resten på én klokke, i sekunder fra 100: billetten til Emil,
       billetten til Jonas, valget, og en tur innom «Kun ny kunde». Billettene krympes (--b) til alt får plass mellom menyen og overskriften. */
    var vb = $('.verv'), bw3 = B ? Math.min(430, sp - 12) : Math.min(W - 2 * m, 430), rom = (B ? H : over('verv')) - NAV, bs = B ? 1.32 : Math.min(1.3, bw3 / 324); vb.classList.toggle('tett', lav); vb.style.width = bw3 + 'px';
    for (; ; bs -= .02) { vb.style.setProperty('--b', f2(bs)); if (bs <= .6 || vb.offsetHeight <= rom - (B ? 90 : lav ? 18 : 48)) break; }
    var vx = Math.round(B ? W - m - bw3 : (W - bw3) / 2), vy = Math.round(NAV + (rom - vb.offsetHeight) * (B ? .5 : .44)), be = $('.b-emil', vb), bj = $('.b-jonas', vb), valg = $('.v-valg', vb), lenke = $('.lenke', vb), lp = plassI(vb, lenke), jp = plassI(vb, bj), ls = getComputedStyle(lenke), lr = parseFloat(ls.borderTopLeftRadius), lh = parseFloat(ls.borderBottomRightRadius);
    var ml = { x: vx + lp.x, y: vy + lp.y, w: lp.w, h: lp.h, r: lr }, vmid = [vx + bw3 / 2, vy + (plassI(vb, be).y + jp.y + jp.h) / 2], v1 = klokke(4.92, 100, 101.3, 1300, 320), v2 = klokke(PC ? 5.12 : 4.92, PC ? 101.9 : 100, 104, PC ? 2100 : 4000); v2.hopp = true;
    var vJ = PC ? klokke(4.99, 100.46, 101.1, 640, 320) : v1, vV = PC ? klokke(5.055, 100.86, 101.3, 440, 320) : v1;   // på PC kommer Jonas' billett og valget hver for seg mens man scroller
    K(vb, { x: [[4.8, vx], [5.21, vx], [5.33, Math.round(stx + sb / 2 - bw3 / 2), 's']], y: [[4.8, vy], [5.21, vy], [5.33, Math.round(sty2 + hs2 / 2 - jp.y), 's']], s: [[5.21, 1], [5.33, .62, 's']], o: [[4.84, 0], [4.845, 1], [5.21, 1], [5.262, 0]] });
    K($('.v-fra', vb), { o: [[4.86, 0], [4.92, 1], [5.21, 1], [5.225, 0]], y: [[4.86, 10], [4.93, 0, 'ut']] });
    K(be, { o: [[100.1, 0], [100.28, 1]], x: [[100.1, -46], [100.66, 0, 'ut']], y: [[100.1, 54], [100.66, 0, 'ut']], rz: [[100.1, -13], [100.72, 0, 'sprett']] }, { kl: [v1] });
    K(bj, { o: [[100.46, 0], [100.64, 1]], x: [[100.46, 46], [101.02, 0, 'ut']], y: [[100.46, 54], [101.02, 0, 'ut']], rz: [[100.46, 12], [101.08, 0, 'sprett']] }, { kl: [vJ] });
    K($('.v-hvem', vb), { o: [[100.86, 0], [101.12, 1]], y: [[100.86, 16], [101.24, 0, 'ut']] }, { kl: [vV] });
    var pa = plassI(valg, $('.v-begge', valg)), pb2 = plassI(valg, $('.v-ny', valg)), TIL = 101.95, TBK = 103.55, tur = function (a, b) { return [[TIL, a], [TIL + .3, b, 'io'], [TBK, b], [TBK + .3, a, 'io']]; };
    K($('.v-pille', valg), { x: tur(pa.x, pb2.x), y: [[TIL, pa.y], [TIL + .01, pa.y]], w: tur(pa.w, pb2.w), h: [[TIL, pa.h], [TIL + .01, pa.h]], n: tur(0, 1), fn: function (v) { valg.classList.toggle('ny', v.n > .5); } }, { synlig: 1, kl: [v2] });
    K($('.av-b', bj), { o: [[TIL + .08, 0], [TIL + .38, 1], [TBK + .08, 1], [TBK + .38, 0]] }, { kl: [v2] }); K($('.hvit-b', bj), { o: [[TIL + .38, 1], [TIL + .381, 0], [TBK + .079, 0], [TBK + .08, 1]] }, { kl: [v2] });   // den hvite er borte bak den mørke, ellers lyser kanten
    $$('.hvit-b span:last-of-type,.hvit-b i', bj).forEach(function (e) { K(e, { o: [[TIL, 1], [TIL + .13, 0], [TBK + .3, 0], [TBK + .43, 1]] }, { kl: [v2] }); });   // «Neste time» er borte før «Ingen rabatt» kommer, og omvendt
    $$('.av-b span:last-of-type,.av-b i', bj).forEach(function (e) { K(e, { o: [[TIL + .22, 0], [TIL + .38, 1], [TBK, 1], [TBK + .13, 0]] }, { kl: [v2] }); });

    /* Avslutningen ligger i vanlig flyt. Den starter rett under det siste som står i lerretet. */
    var siste = Math.max(sty2 + hs2, B ? under('lojal') : 0), gap = B ? 118 : lav ? 40 : 62; rot.style.setProperty('--inn', Math.round(siste + gap - LH) + 'px');
    $$('.pk', slutten).forEach(function (p) { var d = dok(p), a = ved(d.y, 1.02), b = ved(d.y, B ? .66 : .72), c = { synlig: 1, kl: [klokke(ved(d.y, .92), a, b + .06, 800)] }; K(p, { rx: [[a, 26], [b, 0, 'ut']], y: [[a, 70], [b, 0, 'ut']], s: [[a, .93], [b, 1, 'ut']], o: [[a, 0], [a + (b - a) * .4, 1]] }, c);
      $$('li', p).forEach(function (e, i) { var q = a + (b - a) * .45 + i * .012; K(e, { o: [[q, 0], [q + .07, 1]], y: [[q, 14], [q + .09, 0, 'ut']] }, c); }); malKort(p); var kg = $('.kortglod', p); if (kg) K(kg, { o: [[a + (b - a) * .5, 0], [b + .06, 1]] }, { kl: c.kl }); });
    var txp = dok($('.tx', slutten)); var ti = ved(txp.y, .93); tekst('plan', ti, 0, [klokke(ti, ti, ti + .17, 480)]);
    var c0 = dok($('#cta')); dokk = Math.max(5.86, ved(c0.y + c0.h / 2, B ? .84 : .80)); var ct = { x: c0.x, y: c0.y - SPOR, w: c0.w, h: c0.h, r: c0.h / 2 };
    // Turen til knappen: starter når knappen er synlig nederst på skjermen, så landingen alltid ses. LA0 og LA1 er bare klokka til sporene.
    var LA0 = 5.70, LA1 = 5.985; fly = klokke(Math.max(SLUTT + .005, ved(c0.y + c0.h, 1)), LA0, 6, 800);
    K($('#cta'), { o: [[LA1 + .002, 0], [LA1 + .006, 1]] }, { synlig: 1, kl: [fly] });

    /* Formene til timen, i rekkefølge: [t fra, t til, form] */
    var p0 = prikk(0), p1 = prikk(1), tom = { x: 0, y: 0, w: 0, h: 0 }, ap = [[1.085, kn], [B ? 1.12 : 1.086, kn], [B ? 1.28 : 1.27, va], [1.46, vb0], [1.64, blk], [1.645, blk], [2.955, tom], [3.16, sm], [3.42, sm], [3.60, s1], [3.77, s1], [3.86, p0], [3.861, p0], [4.02, p1], [4.13, s2], [4.29, s2], [4.47, mld], [4.70, mld], [4.89, ml], [5.21, ml], [5.34, t10], [5.70, t10]];
    var T = { x: [], y: [], w: [], h: [], r: [] }; tomK = {}; ap.forEach(function (a) { for (var q in T) { var ny = [a[0], q === 'x' || q === 'y' ? Math.round(a[1][q]) : a[1][q] || 0, a[0] === 1.46 || !B && a[0] < 1.7 ? 'lin' : a[0] === 4.02 ? (PC ? 'lin' : 's') : 'io']; T[q].push(ny); if (a[1] === tom) tomK[q] = ny; } });
    if (B) { for (var im = 0; T.x[im][0] !== 4.89;) im++; T.y[im] = [4.79, Math.round(ml.y), 'io']; T.x.splice(im, 0, [4.765, Math.round(mld.x)]); }   // desktop: SMS-en går opp før den krysser siden, så den aldri ligger over en overskrift
    var D = LA1 - LA0, m1 = LA0 + D * .42, m2 = LA0 + D * .74, dd = t10.w, xr = Math.round(ct.x + ct.w - dd), yr = Math.round(ct.y + (ct.h - dd) / 2);
    T.x.push([m1, xr, 's'], [m2, xr], [LA1, Math.round(ct.x), 's']); T.y.push([m2, yr, 's'], [LA1, Math.round(ct.y), 's']); T.w.push([m2, dd], [LA1, ct.w, 's']); T.h.push([m2, dd], [LA1, ct.h, 's']); T.r.push([m2, dd / 2], [LA1, ct.r]);
    T.ha = [[4.78, 0], [4.89, 1], [5.21, 1], [5.25, 0]]; T.fn = function (v, t, st) { var r = f2(v.r) + 'px'; st.borderRadius = v.ha > 0 ? r + ' ' + r + ' ' + f2(v.r + (lh - v.r) * v.ha) + 'px ' + r : r; };   // hjørnet på meldingen
    T.o = [[1.084, 0], [1.085, 1], [1.640, 1], [1.645, 0], [2.95, 0], [2.96, 1], [LA1 + .006, 1], [LA1 + .012, 0]]; T.rz = [[2.96, 0], [3.16, B ? -5 : -4], [3.40, B ? -3 : -2], [3.58, 0]]; K(timen, T, { kl: [fly] });
    var u = pw / 390, vis = function (n, a, b, c, d, kl) { K(flater[n], { o: [[a, 0], [b, 1], [c, 1], [d, 0]] }, { kl: kl }); };
    flate('knapp', '<span>Velg dato og tid</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>', 'background:#b08c32;color:#1d1d1f;display:flex;align-items:center;justify-content:center;white-space:nowrap;font-weight:600;font-size:' + 15 * u + 'px'); $('svg', flater.knapp).style.cssText = 'position:absolute;right:' + 15 * u + 'px;width:' + 19 * u + 'px;height:' + 19 * u + 'px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round'; K(flater.knapp, { o: [[1.12, 1], [1.22, 0]] }); $$('span,svg', flater.knapp).forEach(function (e) { K(e, { o: [[1.086, 1], [1.115, 0]] }, { synlig: 1 }); });
    flate('varsel', '<div class="varsel" style="width:' + vw + 'px;height:' + vh + 'px;max-width:none;border-radius:0;' + (B ? 'font-size:18px;gap:16px;padding:0 20px' : '') + '"><img src="icons/icon-192.png" alt="" ' + (B ? 'style="width:52px;height:52px;border-radius:13px"' : '') + '><span><b>Ny booking</b>Jonas, fredag 15:00, Skinfade</span></div>', 'background:#1d1d21;box-shadow:inset 0 0 0 1px #33333a'); vis('varsel', 1.09, 1.14, 1.55, 1.60); K($('.varsel', flater.varsel), { o: [[1.12, 0], [1.175, 1], [1.48, 1], [1.53, 0]] }, { synlig: 1 });
    flate('blk', '<div class="blk" style="--b:#4d8bff;left:0;right:auto;top:0;width:' + (KW - 44) + 'px;height:' + jh + 'px;transform:scale(' + ks + ');transform-origin:0 0">' + blkHtml(j) + '</div>', 'background:#17223a'); vis('blk', 1.50, 1.56, 1.8, 1.81); $$('.blk>*', flater.blk).forEach(function (e) { K(e, { o: [[1.535, 0], [1.59, 1]] }, { synlig: 1 }); });
    flate('story', '<img src="funksjoner-film/story.webp" alt="" style="width:100%;height:auto;display:block">', 'background:#dfe8fa;box-shadow:inset 0 0 0 2px #4d8bff'); K(flater.story, { o: [[2.95, 0], [2.951, 1], [3.50, 1], [3.51, 0]] }); K($('img', flater.story), { o: [[2.99, 0], [3.09, 1]] }, { synlig: 1 });
    var bob = 'padding:' + (B ? '20px 26px' : '14px 18px') + ';font-size:' + (B ? 21 : 16.5) + 'px;line-height:1.42;letter-spacing:-.01em;width:' + bw + 'px';
    flate('sms1', '<p style="' + bob + '">Hei Jonas! Minner om timen din hos Grand Barber i morgen kl 15:00.</p>', 'background:#28282e'); vis('sms1', 3.42, 3.49, 3.77, 3.81);
    flate('prikk', '', 'background:#4d8bff'); vis('prikk', 3.77, 3.82, 4.04, 4.09);
    flate('sms2', '<p style="' + bob + '">Hei Jonas! Klar for ny time hos Grand Barber? <u>trybarberhq.com/grand-barber</u></p>', 'background:#1c3f8f'); vis('sms2', 4.04, 4.10, 4.79, 4.791); $('p', flater.sms2).style.transformOrigin = '0 0'; K($('p', flater.sms2), { s: [[4.29, 1], [4.47, bk, 'io']], o: [[4.71, 1], [4.77, 0]] }, { synlig: 1 });
    flate('melding', '<p style="width:' + lp.w + 'px;padding:' + ls.padding + ';font-size:' + ls.fontSize + ';line-height:' + ls.lineHeight + ';letter-spacing:-.01em">' + lenke.innerHTML + '</p>', 'background:#1c3f8f'); vis('melding', 4.789, 4.79, 5.24, 5.31); K($('p', flater.melding), { o: [[4.80, 0], [4.87, 1], [5.21, 1], [5.25, 0]] }, { synlig: 1 });
    flate('tom', '', 'box-shadow:inset 0 0 0 2px #4d8bff;background:#101a30'); vis('tom', 5.23, 5.29, 5.60, 5.62, [land]);
    flate('stempel', HAKE, 'background:#4d8bff;display:grid;place-items:center'); K(flater.stempel, { o: [[5.60, 0], [5.625, 1], [m2 - .01, 1], [m2 + .05, 0]], s: [[5.60, 1.8], [5.655, 1, 'ut']] }, { kl: [land, fly] }); $('svg', flater.stempel).style.cssText = 'width:46%;height:46%;fill:none;stroke:#fff;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round';
    flate('cta', '<span>Kom i gang gratis</span>', 'background:#2563eb;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:15px;white-space:nowrap'); K(flater.cta, { o: [[m2 - .03, 0], [m2 + .01, 1]] }, { kl: [fly] }); K($('span', flater.cta), { o: [[m2 + (LA1 - m2) * .45, 0], [LA1 - .005, 1]] }, { synlig: 1, kl: [fly] });

    /* Den runde gløden følger timen, og i vervingen ligger den bak billettene. I stolpene er den av, der kommer lyset fra det som vises. Høyden holdes under menyen, så gløden aldri kuttes. */
    var mid = function (r) { return [r.x + r.w / 2, r.y + r.h / 2]; }, L = [[0, [sx, B ? H * .55 : H * .62], .95, B ? 1.25 : .95], [.6, [sx, B ? sy : H * .6], .6, 1], [1.10, mid(kn), .55, .8], [1.26, mid(va), 1, B ? 1.1 : .85], [1.46, mid(vb0), .85, .9], [1.66, mid(blk), .8, 1], [2.0, [kcx, ky], .5, 1.1], [2.36, [st0.x + st0.w / 2, st0.y + st0.h / 2], 0, .9], [3.05, mid(sm), 0, .8], [3.22, mid(sm), .95, B ? 1.15 : .95],
      [3.42, mid(sm), .75, 1], [3.60, mid(s1), .6, .85], [3.86, mid(p0), .6, .55], [4.02, mid(p1), .75, .65, PC ? 'lin' : 's'], [4.13, mid(s2), .9, .9], [4.47, mid(mld), .6, .9], [4.70, mid(mld), .6, .9], [4.90, vmid, .95, B ? 1 : .95], [5.21, vmid, .95, B ? 1 : .95], [5.36, mid(t10), 0, .5], [5.60, mid(t10), 0, .45], [5.66, mid(t10), .9, .5], [5.72, mid(t10), 0, .5]];
    var gl = { x: [], y: [], sx: [], sy: [], o: [] }; L.forEach(function (l) { var y = l[1][1], sy = Math.min(l[3], Math.max(.2, (y - NAV) / (GLO / 2 * .9))); gl.x.push([l[0], l[1][0], l[4]]); gl.y.push([l[0], y]); gl.o.push([l[0], l[2]]); gl.sx.push([l[0], l[3]]); gl.sy.push([l[0], sy]); }); K($('.glo'), gl);
    settTom(); rot.classList.add('film-klar');
  }
  function settTom() { if (!tomK) return; var r = boksen(29, 2.955, bruker ? LA[bruker.p] : LA.maaned); r.r = 2; for (var q in tomK) tomK[q][1] = q === 'x' || q === 'y' ? Math.round(r[q]) : r[q]; }
  function ved(y, andel) { return uskru(Math.max(0, y - andel * H) / U); }   // filmtiden når et punkt på siden står så langt ned på skjermen
  // Høyden på en SMS-boble med akkurat denne teksten og bredden
  function maal(html, w, B) { var d = document.createElement('div'); d.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:' + w + 'px;padding:' + (B ? '20px 26px' : '14px 18px') + ';font-size:' + (B ? 21 : 16.5) + 'px;line-height:1.42;letter-spacing:-.01em'; d.innerHTML = html; lerret.appendChild(d); var h = d.offsetHeight; lerret.removeChild(d); return h; }

  /* ---------- Den besøkende trykker selv ---------- */
  function overta() { if (bruker) return; var t = paa ? naa : 0, p = paa && t >= PP[0][0] ? 'maaned' : '2uker', v = paa ? valget(t) : { i: -1, v: 0 }; bruker = { p: p, fra: paa ? bland(LA['2uker'], LA.maaned, verdi(PP, t)) : LA[p], b: 0, dag: v.v > .5 ? v.i : -1, d: v.v, maal: v.v > .5 ? 1 : 0 }; lerret.classList.add('egen'); }
  function velgPeriode(p) { overta(); if (bruker.p !== p) { bruker.fra = bland(bruker.fra, LA[bruker.p], E.io(bruker.b)); bruker.b = 0; bruker.p = p; } bruker.maal = 0; settTom(); liv(); }
  function velgDag(i) { overta(); if (i >= 0 && DAGER[i][0]) { if (bruker.maal && bruker.dag === i) bruker.maal = 0; else { bruker.dag = i; bruker.maal = 1; } } settTom(); liv(); }
  function liv() { if (!paa) { tegnStatisk(); return; } forrigeT = null; vekk(); }
  // Tiden går bare for det den besøkende har trykket på. Alt annet følger scrollen.
  function lev(dt) { if (!bruker || (bruker.b >= 1 && bruker.d === bruker.maal)) return false; bruker.b = Math.min(1, bruker.b + dt / 520); bruker.d = bruker.maal ? Math.min(1, bruker.d + dt / 150) : Math.max(0, bruker.d - dt / 150); return true; }
  segs.forEach(function (b) { b.addEventListener('click', function () { velgPeriode(b.dataset.p); }); });
  treff.addEventListener('click', function (e) { if (!paa) return; var x = e.clientX - lerret.getBoundingClientRect().left, L = stilling(naa), best = -1, bd = 1e9; for (var i = 0; i <= IDAG; i++) if (L.v[i] > .5) { var b = boksen(i, naa, L), d = Math.abs(b.x + b.w / 2 - x); if (d < bd) { bd = d; best = i; } } velgDag(best); });
  // Uten film (redusert bevegelse): de samme tallene som vanlige stolper, med de samme trykkene
  function tegnStatisk() {
    var p = bruker ? bruker.p : '2uker', st = $('#stolper'), v = bruker && bruker.maal ? bruker.dag : -1, h = ''; for (var i = PER[p]; i <= IDAG; i++) h += '<i data-i="' + i + '" style="height:' + Math.max(1.5, DAGER[i][1] / MAKS * 100) + '%"' + (v >= 0 && v !== i ? ' class="dempet"' : '') + '></i>'; st.innerHTML = h; st.className = 'stolper p-' + p; settTall(sum(p, 0), sum(p, 1)); settSeg(p);
    if (v < 0) { hud.style.cssText = ''; return; } fyllHud(v); var e = $('[data-i="' + v + '"]', st), mx = e.offsetLeft + e.offsetWidth / 2, w = hud.offsetWidth; hud.style.cssText = 'visibility:visible;opacity:1;top:0;left:' + Math.max(0, Math.min(mx - w / 2, st.offsetWidth - w)) + 'px';
  }
  $('#stolper').addEventListener('click', function (e) { var i = e.target.getAttribute('data-i'); if (!paa && i != null) velgDag(+i); });

  /* ---------- Kjøringen ---------- */
  var linjal, kalGrad, naa = 0, rulle = 0, sistTid = 0, paa = false, forrigeT = null, ro = true, roTid = 0;
  function maalT() { return uskru(Math.max(0, (window.pageYOffset - film.offsetTop) / U)); }
  function vistT() { var t = maalT(); return ro ? hvil(t) : t; }   // ro: siden har stått stille en liten stund
  function tegn(t) {
    if (klNye) { klNye = false; klGaa(t); }   // nytt oppsett eller et hopp: rett til slutten av bevegelsen
    for (var i = 0; i < spor.length; i++) skriv(spor[i], spor[i].kl ? klTid(spor[i].kl, t) : t); tell();
    var sl = t > 5.722 && fly.p < 1 || fly.p > 0 && fly.p < 1; if (sl !== lerret.classList.contains('slipp')) lerret.classList.toggle('slipp', sl);   // timen får bare gå ut av lerretet til den har landet
    if (t === forrigeT) return; forrigeT = t;
    var g = tegnGraf(t); if (!g) { skjulHud(); lysAv(); } if (g !== G.synlig) { G.synlig = g; cv.style.visibility = g ? 'visible' : 'hidden'; }
  }
  function rett(t) { naa = t; forrigeT = null; klNye = true; tegn(t); }   // uten bevegelse: start, reload, ny skjermstørrelse
  function ramme(tid) {
    rulle = 0; if (!paa) return; var mt = vistT(), d = mt - naa, dt = Math.max(1, Math.min(50, tid - sistTid || 16)), treg = (ro ? 110 : TREG) * (GROV ? Math.max(0, Math.min(1, (Math.max(mt, naa) - START) / .3)) : 1); sistTid = tid;   // mobil: ingen utjevning i starten, så bildet står når fingeren står
    if (Math.abs(d) > 1.2) klNye = true; if (treg < 1 || Math.abs(d) > 1.2 || Math.abs(d) < .0006) naa = mt; else naa += d * (1 - Math.exp(-dt / treg));
    var l = lev(dt), k = !klNye && klGaa(naa, dt); if (l) forrigeT = null; iRo = !l && naa === mt; tegn(naa); iRo = true; if (l || k || naa !== mt) rulle = requestAnimationFrame(ramme);
  }
  var TREG = GROV ? 45 : 95;
  function vekk() { if (!rulle && paa) { sistTid = performance.now(); rulle = requestAnimationFrame(ramme); } }
  function rullet() { ro = false; clearTimeout(roTid); roTid = setTimeout(function () { ro = true; vekk(); }, 140); vekk(); }
  function start() {
    var skal = !redusert.matches && window.innerHeight >= 440 && window.CSS && CSS.supports('position', 'sticky');
    if (!skal) { if (paa || rot.classList.contains('film-paa')) { paa = false; rot.classList.remove('film-paa', 'film-klar'); rydd(); } $$('.pk', slutten).forEach(malKort); tegnStatisk(); return; }
    rot.classList.add('film-paa');
    if (!linjal) { linjal = document.createElement('div'); linjal.className = 'linjal'; linjal.setAttribute('aria-hidden', 'true'); lerret.insertBefore(linjal, timen); $('#storttall').innerHTML = '<b></b><span></span>';
      var ur = document.createElement('div'); ur.className = 'ur'; ur.setAttribute('aria-hidden', 'true'); ur.innerHTML = '<span>Mandag 25. januar</span><b>20:15</b>'; lerret.insertBefore(ur, timen);
      kalGrad = document.createElement('div'); kalGrad.className = 'kal-grad'; kalGrad.style.top = KTOPP + 'px'; kal.appendChild(kalGrad);
      var rom = document.createElement('div'); rom.className = 'kalrom'; kal.parentNode.insertBefore(rom, kal); rom.appendChild(kal); }
    var an = $('#fa-kunder-tilbake'); if (an.parentNode !== film) film.insertBefore(an, film.firstChild);
    paa = true; oppsett(); rett(vistT());
  }
  function rydd() { $$('[style]', film).forEach(function (e) { var kg = e.classList.contains('kortglod'); (kg ? ['opacity', 'visibility'] : ['transform', 'opacity', 'visibility', 'clipPath', 'width', 'height', 'top', 'left', 'right']).forEach(function (p) { if (!e.closest('#kal') || e.id === 'kal') e.style[p] = ''; }); });
    kal.style.height = KH + 'px'; lerret.classList.remove('slipp'); if (G) G.hud = 0; settTekst($('.korttall b'), '10'); $('.korttall').classList.add('fullt'); var an = $('#fa-kunder-tilbake'), s = $('.sc-reb'); if (an && an.parentNode !== s) s.insertBefore(an, s.firstChild); }
  function hopp(t) { window.scrollTo(0, film.offsetTop + skru(t) * U); }

  // For vaktene: er utjevningen framme, hvor på siden ligger filmtiden t, hva vises når siden står stille på y, tegn akkurat t, og tallene bak stolpene
  window.bhqFilm = { framme: function () { return !paa || (ro && naa === vistT() && !rulle); }, y: function (t) { return film.offsetTop + skru(t) * U; }, t: function () { return naa; }, ved: function (y) { return hvil(uskru(Math.max(0, (y - film.offsetTop) / U))); }, vis: function (t) { forrigeT = null; klNye = true; tegn(t); }, dokk: function () { return dokk; }, dager: DAGER, perioder: PER };
  start();
  if (paa && location.hash === '#fa-kunder-tilbake') { hopp(ANKER); rett(maalT()); }
  window.addEventListener('scroll', rullet, { passive: true });
  var sw = window.innerWidth, sh = H, rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { var h = $('[data-sc="hero"]').clientHeight; if (window.innerWidth === sw && h === sh && paa) return;
    var del = paa ? maalT() : 0; sw = window.innerWidth; start(); sh = $('[data-sc="hero"]').clientHeight; if (paa && del > 0 && del < SLUTT) { hopp(del); rett(vistT()); } }, 120); });
  if (redusert.addEventListener) redusert.addEventListener('change', start);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (paa) { oppsett(); rett(vistT()); } else $$('.pk', slutten).forEach(malKort); });
  // Tastatur: får knappen fokus før timen er framme ved den, går siden dit
  $('#cta').addEventListener('focus', function () { if (paa && maalT() < dokk + .02) hopp(dokk + .05); });
})();
